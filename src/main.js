import { createGame } from "./game/simulation.js";
import { createArena } from "./render/arena.js";
import { animatePlayer, animateOpponent } from "./render/fighters.js";
import { createRagdoll } from "./render/ragdoll.js";
import { createAudio } from "./audio.js";
import { createInput } from "./input.js";
import { createUI } from "./ui.js";

function startGame() {
  const arena = createArena();
  const updateRagdoll = createRagdoll(arena);
  const audio = createAudio();
  const game = createGame({ hiss: audio.hiss, thud: audio.thud, burst: arena.burst });
  let playing = false;
  let lastFrame = 0;
  let frameRequest = null;

  const ui = createUI({
    onSpeed: (value) => {
      game.speed = value;
    },
    onForce: (value) => {
      game.force = value;
    },
    onLevel(level) {
      input.clear();
      game.reset(level);
      arena.resetOpponent(level);
      playing = true;
      ui.showMenu(false);
      audio.start();
      if (ui.mouseLook) {
        // Pointer lock is optional, including in embedded browsers.
        try {
          arena.renderer.domElement.requestPointerLock?.()?.catch(() => {});
        } catch {}
      }
      lastFrame = performance.now();
      scheduleFrame();
    },
  });

  const input = createInput({
    isPlaying: () => playing,
    onAction(action) {
      switch (action) {
        case "restart":
          game.reset();
          arena.resetOpponent(game.level);
          break;
        case "menu":
          playing = false;
          input.clear();
          if (frameRequest !== null) cancelAnimationFrame(frameRequest);
          frameRequest = null;
          audio.setCrowdVolume(0);
          if (document.pointerLockElement) document.exitPointerLock();
          ui.showMenu(true);
          break;
        case "prompts":
          game.togglePrompts();
          break;
        default:
          game.press(action, input.held);
      }
    },
    onLook(dx, dy) {
      const state = game.state;
      state.lookYaw = Math.max(-1, Math.min(1, state.lookYaw - dx * 0.003));
      state.lookPitch = Math.max(-0.5, Math.min(0.4, state.lookPitch - dy * 0.002));
    },
  });

  function draw(dt) {
    const frame = game.step(dt, input.held);
    animatePlayer(arena, game.state, frame);
    animateOpponent(arena, game.state, frame, game.prompts, updateRagdoll);
    arena.animateArena(game.state, frame.dt);
    arena.renderer.render(arena.scene, arena.camera);
    ui.update(game.state, game.speed);
    audio.setCrowdVolume(playing ? 0.02 + game.state.crowdSurge / 700 : 0);
  }

  function tick(now) {
    frameRequest = null;
    const elapsed = Math.max(0, (now - lastFrame) / 1000);
    lastFrame = now;
    draw(Math.min(0.05, elapsed) * game.speed);
    scheduleFrame();
  }

  function scheduleFrame() {
    if (playing && frameRequest === null) frameRequest = requestAnimationFrame(tick);
  }

  window.addEventListener("resize", () => {
    arena.resize();
    if (!playing) arena.renderer.render(arena.scene, arena.camera);
  });
  arena.resetOpponent(game.level);
  draw(0);
}

try {
  startGame();
} catch (error) {
  console.error("Unable to start Crowd Fighter", error);
  const status = document.createElement("p");
  status.setAttribute("role", "alert");
  status.textContent =
    "The arena could not start. Check that WebGL is available in your browser, then reload.";
  document.querySelector("#game-title").after(status);
  document.querySelectorAll("[data-l]").forEach((button) => {
    button.disabled = true;
  });
}
