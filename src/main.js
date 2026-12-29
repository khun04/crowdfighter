import { createGame } from "./game/simulation.js";
import { openCareer } from "./game/career.js";
import { createArena } from "./render/arena.js";
import { animatePlayer, animateOpponent } from "./render/fighters.js";
import { createRagdoll } from "./render/ragdoll.js";
import { createGym } from "./render/gym.js";
import { createPowerEffects } from "./render/power-effects.js";
import { createAudio } from "./audio.js";
import { createInput } from "./input.js";
import { createUI } from "./ui.js";
import { createCornerUI } from "./corner-ui.js";

async function startGame() {
  const arena = createArena();
  const gym = createGym(arena.renderer);
  const effects = createPowerEffects(arena);
  const updateRagdoll = createRagdoll(arena);
  const audio = createAudio();
  const game = createGame({
    hiss: audio.hiss,
    thud: audio.thud,
    burst: arena.burst,
    powerRelease: audio.powerRelease,
  });
  const store = await openCareer();
  let profile = await store.read();
  let mode = "loading";
  let bout = null;
  let busy = false;
  let notice = "",
    noticeUntil = 0;
  let promptKey;
  let lastFrame = performance.now();
  const ui = createUI({
    onSpeed: (value) => {
      game.speed = value;
    },
    onForce: (value) => {
      game.force = value;
    },
    onLevel(level) {
      game.reset(level);
      bout = null;
      launchRing("classic", level);
    },
  });
  const input = createInput({
    isPlaying: () => mode !== "menu" && mode !== "loading",
    onAction(action) {
      if (mode === "gym") {
        if (action === "menu") openOptions();
        return;
      }
      if (mode !== "career" && mode !== "classic") return;
      if (mode === "career" && game.state.knockout) return;
      if (action === "menu") {
        if (mode === "career")
          enterGym(bout.rival === "bag" ? "Practice complete." : "You left the bout.");
        else openOptions();
      } else if (action === "restart") {
        if (mode === "career") startBout(bout.rival);
        else {
          game.reset();
          arena.resetOpponent(game.level);
        }
      } else if (action === "prompts") game.togglePrompts();
      else game.press(action, input.held);
    },
    onLook(dx, dy, event) {
      if (mode === "gym") {
        if (event.buttons & 2) gym.look(dx, dy);
      } else if (ui.mouseLook) {
        const state = game.state;
        state.lookYaw = Math.max(-1, Math.min(1, state.lookYaw - dx * 0.003));
        state.lookPitch = Math.max(-0.5, Math.min(0.4, state.lookPitch - dy * 0.002));
      }
    },
  });
  const corner = createCornerUI(input);
  const canvas = arena.renderer.domElement;
  const useButton = document.getElementById("use-station");

  function setMode(next) {
    mode = next;
    corner.mode(mode);
    input.clear();
    ui.showMenu(mode === "menu");
    if (mode !== "classic" && mode !== "career" && document.pointerLockElement)
      document.exitPointerLock();
    lastFrame = performance.now();
  }
  function openOptions() {
    effects.clear();
    audio.setCrowdVolume(0);
    setMode("menu");
  }
  function inform(message, seconds = 5) {
    notice = message;
    noticeUntil = performance.now() + seconds * 1000;
    promptKey = null;
  }
  function enterGym(message = "") {
    bout = null;
    setMode("gym");
    effects.clear();
    gym.enter(profile, profile.receipt);
    audio.setCrowdVolume(0);
    inform(message || (!store.persistent ? "Career progress will last for this session." : ""), 8);
    gym.render();
  }
  function launchRing(next, level) {
    setMode(next);
    arena.resetOpponent(level);
    effects.clear();
    if (next === "career") {
      arena.uniformColor.setHex(
        bout.rival === "kiln" ? 0xe95c38 : bout.rival === "bag" ? 0x78635d : 0xcf9637,
      );
    }
    audio.start();
    if (ui.mouseLook) {
      try {
        canvas.requestPointerLock?.()?.catch(() => {});
      } catch {
        /* optional in embedded browsers */
      }
    }
  }
  function startBout(rival) {
    if (rival === "kiln" && !profile.rookWon) {
      inform("Beat Rook to earn a bout with Kiln.");
      return;
    }
    game.startCareer({ rival, family: profile.family, longPush: profile.longPush });
    bout = { id: crypto.randomUUID(), rival, finished: false, returnAt: Infinity, summary: "" };
    launchRing("career", game.level);
  }
  async function use(station) {
    if (mode !== "gym" || busy || !station) return;
    if (station === "rook" || station === "kiln" || station === "bag") {
      startBout(station);
      return;
    }
    busy = true;
    try {
      if (station === "family") {
        profile = await store.switchFamily();
        inform(
          profile.family === "impact"
            ? "Impact equipped. Jab, cross, lead hook."
            : "Flame equipped. Cross, jab, rear hook.",
        );
      } else if (station === "wraps") {
        const already = profile.longPush;
        profile = await store.buyWraps();
        inform(
          already
            ? "Long Push is already fitted."
            : profile.longPush
              ? "Wraps fitted. Your Impact finisher pushes farther."
              : "Long Push costs 5 credits. Your first win pays 6.",
        );
      }
      gym.setProfile(profile, profile.receipt);
    } catch {
      inform("Couldn’t save that change. Try the station again.");
    } finally {
      busy = false;
    }
  }
  async function endBout(finished, won, applause) {
    finished.finished = true;
    try {
      profile = await store.settle({ id: finished.id, rival: finished.rival, won, applause });
      const r = profile.receipt;
      const result = won ? "Victory" : "Defeat";
      finished.summary =
        result +
        " · " +
        r.applause +
        " applause · +" +
        r.earned +
        " credits" +
        (r.firstWinCredits && r.rival === "rook" ? " · Kiln is ready." : "");
    } catch {
      finished.summary = "Purse could not be saved. Press Enter to retry.";
      finished.saveFailed = true;
    }
    if (bout === finished) finished.returnAt = performance.now() + 2100;
  }
  function gymFrame(dt, now) {
    gym.update(dt, input.held);
    const station = gym.station;
    const message = now < noticeUntil ? notice : "";
    const key = (station ?? "") + "|" + message;
    if (key !== promptKey) {
      promptKey = key;
      corner.gym(station, profile, message);
    }
    gym.render();
  }
  function ringFrame(dt, now) {
    const frame = game.step(dt * game.speed, input.held);
    const state = game.state;
    animatePlayer(arena, state, frame);
    animateOpponent(arena, state, frame, game.prompts, updateRagdoll);
    arena.animateArena(state, frame.dt);
    effects.update(state, frame.dt);
    arena.renderer.render(arena.scene, arena.camera);
    ui.update(state, game.speed);
    audio.setCrowdVolume(0.02 + state.crowdSurge / 700);
    if (mode !== "career") return;
    corner.fight(state, game.prompts);
    if (!state.knockout || bout.rival === "bag") return;
    if (!bout.finished) void endBout(bout, state.knockout === 1, state.career.applause);
    const label = bout.summary || (state.knockout === 1 ? "Victory" : "Defeat");
    const msg = document.getElementById("msg");
    if (msg.textContent !== label) msg.textContent = label;
    if (now >= bout.returnAt && !bout.saveFailed) enterGym(bout.summary);
  }
  function tick(now) {
    const dt = Math.max(0, Math.min(0.05, (now - lastFrame) / 1000));
    lastFrame = now;
    if (mode === "gym") gymFrame(dt, now);
    else if (mode === "career" || mode === "classic") ringFrame(dt, now);
    requestAnimationFrame(tick);
  }
  canvas.addEventListener("click", (event) => {
    if (mode === "gym") void use(gym.pick(event.clientX, event.clientY));
  });
  useButton.addEventListener("click", () => void use(gym.station));
  document.getElementById("return-gym").addEventListener("click", () => enterGym());
  window.addEventListener("keydown", (event) => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (mode === "career" && bout?.saveFailed && event.code === "Enter") {
      bout.saveFailed = false;
      bout.returnAt = Infinity;
      void endBout(bout, game.state.knockout === 1, game.state.career.applause);
      return;
    }
    if (mode !== "gym") return;
    const stations = {
      Digit1: "rook",
      Digit2: "kiln",
      Digit3: "bag",
      Digit4: "wraps",
      Digit5: "family",
    };
    const station = event.code === "Enter" ? gym.station : stations[event.code];
    if (station) {
      event.preventDefault();
      void use(station);
    }
  });
  window.addEventListener("resize", () => {
    arena.resize();
    gym.resize();
  });
  enterGym();
  requestAnimationFrame(tick);
}

startGame().catch((error) => {
  console.error("Unable to start Crowd Fighter", error);
  document.body.dataset.mode = "menu";
  document.getElementById("menu").hidden = false;
  const status = document.createElement("p");
  status.setAttribute("role", "alert");
  status.textContent = "The arena could not start. Check that WebGL is available, then reload.";
  document.getElementById("game-title").after(status);
  document.querySelectorAll("[data-l],#return-gym").forEach((button) => {
    button.disabled = true;
  });
});
