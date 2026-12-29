import { crowdGain } from "./game/moves.js";

function updateMeter(fill, value) {
  const percent = Math.min(100, Math.max(0, value));
  const width = Number(percent.toFixed(2)) + "%";
  if (fill.style.width !== width) fill.style.width = width;
  const meter = fill.parentElement;
  const rounded = String(Math.round(percent));
  if (meter.getAttribute("aria-valuenow") !== rounded) meter.setAttribute("aria-valuenow", rounded);
}

function setText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

export function createUI({ onLevel, onSpeed, onForce }) {
  const byId = (id) => document.getElementById(id);
  const menu = byId("menu");
  const speedInput = byId("fight-speed");
  const forceInput = byId("strike-force");
  const speedOutput = byId("spv");
  const forceOutput = byId("frc");
  const mouseLook = byId("mouse-look");
  const health = byId("me");
  const opponentHealth = byId("him");
  const guard = byId("gm");
  const posture = byId("stm");
  const surge = byId("surge");
  const beat = byId("beat");
  const crowd = byId("mult");
  const message = byId("msg");
  const flash = byId("flash");
  let lastLevelButton = menu.querySelector("button[data-l]");

  for (const button of menu.querySelectorAll("button[data-l]")) {
    button.addEventListener("click", () => {
      lastLevelButton = button;
      onLevel(Number(button.dataset.l));
    });
  }
  speedInput.addEventListener("input", () => {
    const speed = speedInput.valueAsNumber;
    speedOutput.value = `${speed.toFixed(1)}×, crowd gain ${crowdGain(speed).toFixed(2)}×`;
    onSpeed(speed);
  });
  forceInput.addEventListener("input", () => {
    const force = forceInput.valueAsNumber;
    forceOutput.value = `${force.toFixed(1)}×`;
    onForce(force);
  });

  return {
    get mouseLook() {
      return mouseLook.checked;
    },

    showMenu(visible) {
      menu.hidden = !visible;
      if (visible) lastLevelButton.focus({ preventScroll: true });
    },

    update(state, speed) {
      updateMeter(health, state.playerHealth);
      updateMeter(opponentHealth, (state.opponentHealth / state.opponentMaxHealth) * 100);
      updateMeter(guard, state.guardStamina);
      updateMeter(posture, state.opponentPosture);
      updateMeter(surge, state.crowdSurge);
      beat.style.opacity = state.canChain && state.time - state.lastContactAt < 0.22 ? "1" : "0";
      const power = (1 + state.crowdSurge / 50).toFixed(1);
      const chain = state.chainLength ? ", chain " + state.chainLength : "";
      setText(
        crowd,
        `Crowd surge: ${power}× power, speed ${speed.toFixed(1)}×, his reactions +${state.reactionDelay.toFixed(2)}s${chain}`,
      );
      setText(message, state.messageRemaining > 0 ? state.message : "");
      flash.style.backgroundColor = state.flashColor;
      flash.style.opacity = state.flashOpacity;
    },
  };
}
