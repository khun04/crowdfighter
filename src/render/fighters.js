import { ATTACKS, isLeftMove, isKick } from "../game/moves.js";
import { vec } from "./arena.js";
const { min, max } = Math;
// guard poses: left hand, right hand, left foot
const POSE = {
  rest: [
    [0.17, 0.62, 0.34],
    [-0.17, 0.62, 0.28],
  ],
  c: [
    [0.07, 0.8, 0.34],
    [-0.07, 0.8, 0.32],
  ],
  s: [
    [0.27, 0.82, 0.14],
    [-0.27, 0.82, 0.14],
  ],
  m: [
    [0.2, 0.27, 0.3],
    [-0.2, 0.27, 0.3],
  ],
  l: [
    [0.17, 0.55, 0.34],
    [-0.17, 0.55, 0.26],
    [0.15, 0.55, 0.36],
  ],
};

// Wind up, extend, hold contact briefly, then recover.
function strikeExtension(progress) {
  if (progress <= 0) return 0;
  if (progress < 0.35) return -0.4 * Math.sin(((progress / 0.35) * Math.PI) / 2);
  if (progress < 0.6) return -0.4 + 1.4 * ((progress - 0.35) / 0.25) ** 2;
  if (progress < 0.72) return 1;
  return Math.cos((((progress - 0.72) / 0.28) * Math.PI) / 2);
}

export function animatePlayer(arena, state, { dt, forward, right, guard, strafe }) {
  const { camera, gloves, boots, forearms, shins } = arena;
  const move = state.activeMove;
  const progress =
    move && state.moveRemaining > 0 ? 1 - state.moveRemaining / state.moveDuration : 0;
  const extension = strikeExtension(progress);

  for (const glove of gloves) {
    const side = glove.s;
    const left = side < 0;
    const hook = move === (left ? "lhook" : "rhook");
    const reach = hook || move === (left ? "jab" : "cross") ? extension : 0;
    const position = glove.g.position;
    position.set(
      side * (hook ? 0.3 + 0.35 * reach - 0.55 * reach * reach : 0.3 - 0.26 * reach),
      -0.3 + 0.22 * reach + Math.sin(state.time * 4 + side) * 0.01,
      -0.55 - (hook ? 0.55 : 0.75) * reach,
    );
    if (guard === "H") position.set(side * 0.17, -0.1, -0.45);
    if (guard === (left ? "L" : "R")) position.set(side * 0.34, -0.3, -0.45);
  }
  for (const boot of boots) {
    const side = boot.s;
    const left = side < 0;
    const bodyKick = move === (left ? "lbody" : "rbody");
    const lowKick = move === (left ? "llow" : "rlow");
    const reach = bodyKick || lowKick ? extension : 0;
    const position = boot.g.position;
    position.set(
      side * (0.35 + 0.35 * reach - 0.65 * reach * reach),
      -1.5 + reach * (bodyKick ? 1.2 : 0.9),
      -0.4 - 0.75 * reach,
    );
    if (guard === (left ? "LL" : "LR")) position.set(side * 0.3, -0.45, -0.75);
    boot.g.rotation.set(0.3, reach * side * 1.1, 0);
  }
  // camera
  const lean =
      state.dodgeRemaining > 0
        ? min(1, min((0.4 - state.dodgeRemaining) / 0.09, state.dodgeRemaining / 0.09))
        : 0,
    side = state.dodgeDirection === "r" ? 1 : state.dodgeDirection === "l" ? -1 : 0;
  const strikeSide = move && (move[0] === "l" || move === "jab") ? -1 : 1,
    shakeOffset = () => (Math.random() - 0.5) * state.cameraShake;
  camera.position
    .copy(state.playerPosition)
    .addScaledVector(right, side * 0.42 * lean + shakeOffset())
    .addScaledVector(forward, extension * 0.2);
  camera.position.y =
    state.knockout === 2
      ? 0.35
      : 1.65 +
        Math.sin(state.time * 10) * 0.015 * state.playerVelocity.length() -
        (state.dodgeDirection === "d" ? 0.55 * lean : 0.08 * Math.abs(side) * lean) +
        shakeOffset();
  camera.rotation.set(
    (state.knockout === 2 ? 0.5 : -0.2) + state.lookPitch,
    Math.atan2(-forward.x, -forward.z) + state.lookYaw,
    -side * 0.2 * lean -
      strikeSide * extension * 0.1 -
      strafe * 0.02 +
      (state.knockout === 2 ? 0.6 : 0),
  );
  state.playerDownRemaining = max(0, state.playerDownRemaining - dt);
  state.playerInstability = max(0, state.playerInstability - 40 * dt);
  state.headRecoilVelocity += (-90 * state.headRecoil - 10 * state.headRecoilVelocity) * dt;
  state.headRecoil += state.headRecoilVelocity * dt;
  const fallDepth = state.knockout ? 0 : min(1, state.playerDownRemaining / 0.6);
  camera.position.y -= 1.1 * fallDepth;
  camera.rotation.z += state.headRecoil * 0.25;
  camera.rotation.x += Math.abs(state.headRecoil) * 0.12 + fallDepth * 0.35;
  camera.fov = 75 + state.cameraShake * 90;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  if (state.activeMove && state.moveRemaining > 0 && !state.strikeResolved) {
    const limb = (isKick(state.activeMove) ? boots : gloves)[isLeftMove(state.activeMove) ? 0 : 1];
    arena.emit(camera.localToWorld(limb.g.position.clone()), 0.12);
  }
  [
    [forearms, gloves],
    [shins, boots],
  ].forEach(([set, ends]) =>
    set.forEach((st, i) => {
      const p = ends[i].g.position;
      st.m.position.copy(st.r).add(p).multiplyScalar(0.5);
      st.m.scale.z = st.r.distanceTo(p);
      st.m.lookAt(camera.localToWorld(p.clone()));
    }),
  );
}

export function animateOpponent(arena, state, { dt, forward }, prompts, updateRagdoll) {
  const { opponent, torso, limbs, prompt, promptTextures } = arena;
  if (!state.knockout) {
    const pose = POSE[state.opponentGuard];
    for (let i = 0; i < 3; i++)
      limbs[i].guard.lerp(vec(...(pose[i] || [0.15, 0.1, 0.2])), 1 - Math.exp(-22 * dt));
  }
  if (state.knockout === 1) {
    state.fallVelocity -= 8 * dt;
    state.fallHeight += state.fallVelocity * dt;
    if (state.fallHeight < 0) {
      state.fallHeight = 0;
      state.fallVelocity *= -0.4;
    }
    state.fallAngle = min(1.5, state.fallAngle + 3 * dt);
  } else state.fallAngle = 0;
  opponent.position.copy(state.opponentPosition);
  opponent.position.y =
    state.knockout === 1
      ? state.fallHeight + state.fallAngle * 0.1
      : state.phase === "idle"
        ? Math.abs(Math.sin(state.time * 6)) * 0.04
        : 0;
  opponent.rotation.y = Math.atan2(-forward.x, -forward.z);
  opponent.rotation.x = -state.fallAngle;
  const attack = ATTACKS[state.attackIndex],
    progress = 1 - max(0, state.phaseRemaining) / state.phaseDuration,
    eased = progress * progress * (3 - 2 * progress),
    distance = state.playerPosition.distanceTo(state.opponentPosition);
  let twist = 0,
    roll = 0;
  limbs.forEach((limb, index) => {
    const position = limb.tip.position,
      attacking = !state.knockout && index === attack.limb,
      target = vec(attack.tx, attack.ty, min(distance - (index < 2 ? 0.1 : 0.2), 1.35));
    position.copy(limb.guard);
    if (index < 2) position.y += Math.sin(state.time * 5 + index) * 0.03;
    limb.highlight.setHex(0);
    if (attacking && state.phase === "wind") {
      position.lerp(attack.w, min(1, progress * 2));
      twist = attack.twist * eased;
      roll = attack.roll * eased;
      limb.highlight.setRGB(progress * 0.9, progress * 0.5, 0);
    }
    if (attacking && state.phase === "strike") {
      position.copy(attack.w).lerp(target, progress * progress);
      position.x += Math.sin(progress * Math.PI) * attack.arc;
      twist = attack.twist * (1 - 2 * progress);
      roll = attack.roll;
    }
    if (attacking && !state.attackInterrupted && (state.phase === "back" || state.phase === "open"))
      position.copy(target).lerp(limb.guard, min(1, progress * (state.phase === "back" ? 1 : 4)));

    if (state.knockout === 1)
      position.set(
        (index % 2 ? -1 : 1) * 0.6,
        (index < 2 ? 0.4 : 0.3) + Math.sin(state.time * 11 + index * 2) * 0.3,
        Math.cos(state.time * 9 + index) * 0.3,
      );
  });
  torso.rotation.set(0, twist, roll);
  opponent.updateMatrixWorld(true);

  updateRagdoll(state, dt);
  // In ranked bouts the shoulder and hand move before the optional defense prompt appears.
  const ranked = state.career && state.career.rival !== "bag";
  const windCue = state.phase === "wind" && (!ranked || progress >= 0.55);
  prompt.visible = prompts && !state.knockout && (windCue || state.phase === "strike");
  if (prompt.visible) {
    prompt.material.map = promptTextures[attack.num];
    limbs[attack.limb].tip.getWorldPosition(prompt.position);
    prompt.position.y += 0.24;
  }
}
