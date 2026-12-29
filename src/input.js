const controls = {
  fwd: ["Forward", "KeyW"],
  back: ["Back", "KeyS"],
  left: ["Left", "KeyA"],
  right: ["Right", "KeyD"],
  sl: ["Slip left", "KeyQ"],
  sr: ["Slip right", "KeyE"],
  duck: ["Duck", "Space"],
  dash: ["Dash", "KeyF"],
  guard: ["Guard", "KeyC"],
  heavy: ["Hook/body", "ShiftLeft"],
  pl: ["Left punch", "Mouse0"],
  pr: ["Right punch", "Mouse2"],
  kl: ["Left kick", "Mouse4"],
  kr: ["Right kick", "Mouse3"],
  kl2: ["Left kick 2", "KeyZ"],
  kr2: ["Right kick 2", "KeyX"],
};

const shortcuts = new Map([
  ["KeyR", "restart"],
  ["KeyM", "menu"],
  ["KeyH", "prompts"],
]);
const storageKey = "cfb";
const normalize = (code) => (code === "ShiftRight" ? "ShiftLeft" : code);

function canBind(code) {
  return (
    typeof code === "string" &&
    /^[A-Z][a-zA-Z0-9]{0,31}$/.test(code) &&
    !/^(Control|Meta|OS|Unidentified|Escape$)/.test(code) &&
    !shortcuts.has(code)
  );
}

function assign(bindings, action, code) {
  const previous = Object.keys(bindings).find((key) => bindings[key] === code);
  if (previous) bindings[previous] = bindings[action];
  bindings[action] = code;
}

function loadBindings() {
  const bindings = Object.fromEntries(
    Object.entries(controls).map(([action, [, code]]) => [action, code]),
  );
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      for (const action of Object.keys(controls)) {
        const code = normalize(saved[action]);
        if (canBind(code)) assign(bindings, action, code);
      }
    }
  } catch {
    // Unavailable storage and malformed saves both fall back to the defaults.
  }
  return bindings;
}

export function createInput({ onAction, onLook, isPlaying }) {
  const bindings = loadBindings();
  const pressed = new Set();
  const buttons = new Map();
  const bindList = document.getElementById("binds");
  const mouseLook = document.getElementById("mouse-look");
  let capturing = null;
  let capturedMouse = null;

  function labelButtons() {
    for (const [action, button] of buttons) {
      const selected = action === capturing;
      const code = bindings[action].replace(/^Key/, "").replace(/^(Shift|Alt)Left$/, "$1");
      button.textContent = controls[action][0] + ": " + (selected ? "press…" : code);
      button.setAttribute("aria-pressed", String(selected));
    }
  }

  for (const action of Object.keys(controls)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "k";
    button.dataset.a = action;
    button.addEventListener("click", () => {
      capturing = action;
      labelButtons();
    });
    buttons.set(action, button);
    bindList.append(button);
  }
  labelButtons();

  function finishBinding(code) {
    if (canBind(code)) {
      assign(bindings, capturing, code);
      try {
        localStorage.setItem(storageKey, JSON.stringify(bindings));
      } catch {
        // The new bindings still work for this session.
      }
    }
    capturing = null;
    labelButtons();
  }

  function clear() {
    pressed.clear();
    capturedMouse = null;
    if (capturing) {
      capturing = null;
      labelButtons();
    }
  }

  function down(event, rawCode) {
    const code = normalize(rawCode);
    if (capturing) {
      event.preventDefault();
      if (!event.repeat) finishBinding(code);
      return;
    }
    if (!isPlaying() || event.ctrlKey || event.metaKey) return;
    const action =
      shortcuts.get(code) || Object.keys(bindings).find((key) => bindings[key] === code);
    if (!action) return;
    event.preventDefault();
    if (event.repeat || pressed.has(rawCode)) return;
    pressed.add(rawCode);
    onAction(action);
  }

  window.addEventListener("keydown", (event) => {
    capturedMouse = null;
    down(event, event.code);
  });
  window.addEventListener("keyup", (event) => pressed.delete(event.code));
  window.addEventListener("mousedown", (event) => {
    capturedMouse = capturing ? event.button : null;
    down(event, "Mouse" + event.button);
  });
  window.addEventListener("mouseup", (event) => {
    pressed.delete("Mouse" + event.button);
  });
  // A mouse button used to rebind must not also activate the control beneath it.
  for (const type of ["click", "auxclick", "contextmenu"]) {
    window.addEventListener(
      type,
      (event) => {
        if (capturedMouse === event.button || (isPlaying() && type !== "click")) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
      true,
    );
  }
  window.addEventListener("mousemove", (event) => {
    if (isPlaying() && (mouseLook.checked || event.buttons & 2)) {
      onLook(event.movementX, event.movementY, event);
    }
  });
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clear();
  });

  return {
    label(action) {
      const code = bindings[action];
      const mouse = {
        Mouse0: "Left click",
        Mouse1: "Middle click",
        Mouse2: "Right click",
        Mouse3: "Mouse 4",
        Mouse4: "Mouse 5",
      };
      return mouse[code] ?? code?.replace(/^Key/, "").replace(/^(Shift|Alt)Left$/, "$1") ?? action;
    },
    held(action) {
      const code = bindings[action];
      return pressed.has(code) || (code === "ShiftLeft" && pressed.has("ShiftRight"));
    },
    clear,
  };
}
