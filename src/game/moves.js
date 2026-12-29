import { Vector3 } from "three";

function attack(limb, windup, tx, ty, def, impulse, twist, roll, arc, num) {
  return { limb, w: new Vector3(...windup), tx, ty, def, impulse, twist, roll, arc, num };
}

// Indices are shared by the combo sequences, animated limbs and numbered prompts.
export const ATTACKS = [
  attack(0, [0.3, 0.6, 0.05], 0, 0.69, "r", 15, 0.25, 0, 0, 0),
  attack(1, [-0.45, 0.58, -0.08], 0, 0.69, "l", 28, -0.55, 0, 0, 1),
  attack(0, [0.8, 0.65, 0.1], -0.15, 0.69, "d", 36, 0.6, -0.2, 0.45, 2),
  attack(1, [-0.8, 0.65, 0.1], 0.15, 0.69, "d", 36, -0.6, 0.2, -0.45, 2),
  attack(3, [-0.75, 0.85, 0], 0.1, 1.15, "L", 65, -0.5, -0.25, -0.35, 3),
  attack(2, [0.75, 0.85, 0], -0.1, 1.15, "R", 65, 0.5, 0.25, 0.35, 4),
  attack(3, [-0.7, 0.25, -0.1], 0.1, 0.45, "LL", 45, -0.3, -0.1, -0.25, 5),
  attack(2, [0.7, 0.25, -0.1], -0.1, 0.45, "LR", 45, 0.3, 0.1, 0.25, 6),
];

export const COMBOS = {
  1: [[0], [0], [1], [0, 1], [2], [0, 0], [3], [0, 1, 2], [1, 2], [0, 0, 1], [0, 1, 0, 3]],
  2: [
    [6],
    [7],
    [4],
    [5],
    [0, 6],
    [1, 5],
    [3],
    [0, 1, 7],
    [2, 4],
    [0, 1, 2, 6],
    [5, 1, 3],
    [7, 0, 4],
  ],
};

// Impulse is measured in newton-seconds. Duration and daze are seconds.
export const MOVES = {
  jab: { duration: 0.38, impulse: 15, daze: 0.15, zone: "c" },
  cross: { duration: 0.5, impulse: 28, daze: 0.19, zone: "c" },
  lhook: { duration: 0.7, impulse: 34, daze: 0.23, zone: "s" },
  rhook: { duration: 0.74, impulse: 38, daze: 0.23, zone: "s" },
  llow: { duration: 0.72, impulse: 45, daze: 0.17, zone: "l" },
  rlow: { duration: 0.74, impulse: 50, daze: 0.17, zone: "l" },
  lbody: { duration: 0.95, impulse: 65, daze: 0.2, zone: "m" },
  rbody: { duration: 1, impulse: 75, daze: 0.2, zone: "m" },
};

export const isLeftMove = (move) => move === "jab" || move.startsWith("l");
export const isKick = (move) => /low|body/.test(move);
export const crowdGain = (speed) => speed ** (speed < 1 ? 3 : 2);

export function comboDurationFactor(previous, next) {
  const sameSide = isLeftMove(previous) === isLeftMove(next);
  if (isKick(previous)) {
    if (isKick(next)) return sameSide ? 1.5 : 1.3;
    return sameSide ? 0.9 : 1.05;
  }
  if (previous === "jab" && next === "jab") return 0.85;
  return sameSide ? 1.2 : 0.78;
}
