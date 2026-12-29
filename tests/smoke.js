// Serve the repository root over HTTP and open /tests/smoke.html.
const frame = document.querySelector("#game");
const status = document.querySelector("#status");
const results = document.querySelector("#results");
let runtimeError;

function passed(message) {
  const item = document.createElement("li");
  item.textContent = message;
  results.append(item);
}

async function waitFor(description, condition) {
  const deadline = performance.now() + 15000;
  do {
    if (runtimeError) throw runtimeError;
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 30));
  } while (performance.now() < deadline);
  throw new Error(`Timed out waiting for ${description}`);
}

function press(code) {
  const game = frame.contentWindow;
  for (const type of ["keydown", "keyup"]) {
    game.dispatchEvent(new game.KeyboardEvent(type, { code, bubbles: true }));
  }
}

function pressBinding(doc, action) {
  const label = doc.querySelector(`button[data-a="${action}"]`).textContent.split(": ").pop();
  if (/^Mouse\d+$/.test(label)) {
    const game = doc.defaultView;
    const button = Number(label.slice(5));
    for (const type of ["mousedown", "mouseup"]) {
      doc
        .querySelector("canvas")
        .dispatchEvent(new game.MouseEvent(type, { button, bubbles: true }));
    }
    return;
  }
  const code = /^[A-Z]$/.test(label) ? "Key" + label : label;
  press(code === "Shift" || code === "Alt" ? code + "Left" : code);
}

function watchTransformUploads(gl) {
  // Three.js can send NaNs to the GPU without throwing a JavaScript or WebGL error.
  let count = 0;
  for (const method of ["uniformMatrix3fv", "uniformMatrix4fv"]) {
    const upload = gl[method];
    gl[method] = function (location, transpose, matrix, ...range) {
      if (!matrix.every(Number.isFinite))
        runtimeError = new Error(`Non-finite transform in ${method}`);
      count++;
      return upload.call(this, location, transpose, matrix, ...range);
    };
  }
  return () => count;
}

async function run() {
  let loaded = false;
  frame.addEventListener(
    "load",
    () => {
      loaded = true;
    },
    { once: true },
  );
  frame.src = "../";
  await waitFor(
    "the gym to open",
    () => loaded && frame.contentDocument.body.dataset.mode === "gym",
  );
  const game = frame.contentWindow;
  const doc = frame.contentDocument;
  game.addEventListener("error", (event) => {
    runtimeError = new Error(event.message);
  });
  game.addEventListener("unhandledrejection", (event) => {
    runtimeError = new Error(String(event.reason));
  });

  const canvas = doc.querySelector("canvas");
  const gl = canvas?.getContext("webgl2") || canvas?.getContext("webgl");
  if (!gl || gl.isContextLost() || !gl.drawingBufferWidth)
    throw new Error("WebGL initialization failed");
  const transformUploads = watchTransformUploads(gl);
  passed("The game initialized a WebGL canvas.");

  const menu = doc.querySelector("#menu");
  const menuVisible = () => menu.getClientRects().length > 0;
  const health = (id) => parseFloat(doc.getElementById(id).style.width);
  press("KeyM");
  await waitFor("the level menu to open", menuVisible);
  for (const level of [1, 2]) {
    const button = menu.querySelector(`button[data-l="${level}"]`);
    if (!button) throw new Error(`Missing level ${level} in the menu`);
    const name = button.textContent.trim();
    const before = transformUploads();
    button.click();
    await waitFor(`${name} to start`, () => doc.body.dataset.mode === "classic" && !menuVisible());
    press("KeyH");
    await waitFor("the prompt toggle", () =>
      /prompts (on|off)/i.test(doc.querySelector("#msg").textContent),
    );
    pressBinding(doc, "kl2");
    if (level === 1) {
      await waitFor(
        "the locked kick message",
        () => doc.querySelector("#msg").textContent === "Kicks unlock in level 2",
      );
      pressBinding(doc, "pl");
    }
    const strike = level === 1 ? "punch" : "kick";
    await waitFor(`the ${strike} to damage the opponent`, () => health("him") < 100);
    await waitFor("the opponent to deal damage", () => health("me") < 100);
    press("KeyR");
    await waitFor(
      "restart to restore both health bars",
      () => health("me") === 100 && health("him") === 100,
    );
    press("KeyM");
    await waitFor("the level menu to reopen", menuVisible);
    if (transformUploads() === before || gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
      throw new Error(`${name} failed its WebGL render check`);
    passed(
      `${name} accepted a ${strike}, took and dealt damage, restarted, and returned to the menu.`,
    );
  }
  status.textContent = "Passed";
}

run().catch((error) => {
  status.textContent = `Failed — ${error.message}`;
});
