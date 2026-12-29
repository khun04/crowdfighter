import { Group, Matrix4, Vector3 } from "three";
import { ATTACKS } from "../game/moves.js";
import { mesh, box, ball } from "./arena.js";
import { createTrainingBag } from "./training-bag.js";

// Ordered from head to feet. Combat applies impulses to the same joint indices.
const MASSES = [5, 9, 9, 9, 9, 2.5, 2.5, 2, 2, 7, 7, 4, 4];
const RADII = [0.17, 0.11, 0.11, 0.11, 0.11, 0.065, 0.065, 0.13, 0.13, 0.09, 0.09, 0.11, 0.11];
const LIMB_JOINTS = [
  [5, 7],
  [6, 8],
  [9, 11],
  [10, 12],
];
const BONES = [
  [0, 1],
  [0, 2],
  [1, 2],
  [3, 4],
  [1, 3],
  [2, 4],
  [1, 4],
  [2, 3],
  [1, 5],
  [5, 7],
  [2, 6],
  [6, 8],
  [3, 9],
  [9, 11],
  [4, 10],
  [10, 12],
];
const SUBSTEPS = 4;

function confineJoint({ position, velocity }, radius) {
  if (position.y < radius) {
    position.y = radius;
    velocity.x *= 0.9;
    velocity.z *= 0.9;
    if (velocity.y < 0) velocity.y *= -0.2;
  }
  for (const axis of ["x", "z"]) {
    if (Math.abs(position[axis]) > 3.3) {
      position[axis] = Math.sign(position[axis]) * 3.3;
      velocity[axis] *= -0.4;
    }
  }
}

export function createRagdoll({ scene, torso, head, uniformColor, limbs }) {
  const fighter = new Group();
  scene.add(fighter);
  let practiceBag;
  const spheres = RADII.map((radius, index) =>
    mesh(ball(radius), index === 3 || index === 4 ? 0x333348 : 0xc98f6b, fighter),
  );
  for (const x of [-0.06, 0.06]) mesh(ball(0.028), 0x111111, spheres[0], x, 0.02, 0.16);
  const rods = BONES.map((_, index) => {
    if (index < 8) return null;
    const width = index < 12 ? 0.09 : 0.14;
    return mesh(box(width, width, 1), 0xc98f6b, fighter);
  });
  const chest = mesh(box(0.46, 0.62, 0.27), 0xc98f6b, fighter);
  const trunks = mesh(box(0.48, 0.2, 0.29), 0xe5484d, chest, 0, -0.24, 0);
  const targets = MASSES.map(() => new Vector3());
  const targetVelocities = MASSES.map(() => new Vector3());
  const acceleration = new Vector3();
  const delta = new Vector3();
  const across = new Vector3(),
    up = new Vector3(),
    forward = new Vector3();
  const rotation = new Matrix4();

  function updateTargets() {
    head.getWorldPosition(targets[0]);
    for (let side = 0; side < 2; side++) {
      const sign = side === 0 ? 1 : -1;
      const shoulder = torso.localToWorld(targets[1 + side].set(sign * 0.25, 0.55, 0));
      const hip = torso.localToWorld(targets[3 + side].set(sign * 0.15, 0, 0));
      const hand = limbs[side].tip.getWorldPosition(targets[7 + side]);
      const foot = limbs[2 + side].tip.getWorldPosition(targets[11 + side]);
      const elbow = targets[5 + side].addVectors(shoulder, hand).multiplyScalar(0.5);
      const knee = targets[9 + side].addVectors(hip, foot).multiplyScalar(0.5);
      elbow.y -= 0.14;
      knee.y += 0.03;
    }
  }

  function enforceBones(joints, lengths, substep) {
    for (let index = 0; index < BONES.length; index++) {
      const [from, to] = BONES[index];
      const a = joints[from],
        b = joints[to];
      delta.subVectors(b.position, a.position);
      const length = delta.length() || 1;
      const error = (length - lengths[index]) / length;
      const weightA = b.mass / (a.mass + b.mass);
      const correctionA = error * weightA,
        correctionB = -error * (1 - weightA);
      a.position.addScaledVector(delta, correctionA);
      b.position.addScaledVector(delta, correctionB);
      a.velocity.addScaledVector(delta, (correctionA / substep) * 0.5);
      b.velocity.addScaledVector(delta, (correctionB / substep) * 0.5);
    }
  }

  const poseLengths = new Array(BONES.length);
  function integrate(state, dt, strength, activeLimb) {
    const joints = state.ragdollJoints;
    const substep = dt / SUBSTEPS;
    const lengths = strength > 0.5 ? poseLengths : state.boneRestLengths;
    if (strength > 0.5) {
      BONES.forEach(([a, b], i) => {
        poseLengths[i] = targets[a].distanceTo(targets[b]);
      });
    }
    joints.forEach((joint, i) => {
      targetVelocities[i]
        .subVectors(targets[i], joint.lastTarget)
        .divideScalar(dt)
        .clampLength(0, 8);
    });
    for (let step = 0; step < SUBSTEPS; step++) {
      joints.forEach((joint, i) => {
        const striking = LIMB_JOINTS[activeLimb]?.includes(i);
        const stiffness = striking ? 900 : 260,
          damping = striking ? 55 : 24;
        const control = strength * (1 - joint.slack * 0.92);
        acceleration.subVectors(targets[i], joint.position).multiplyScalar(stiffness);
        delta.subVectors(targetVelocities[i], joint.velocity);
        acceleration.addScaledVector(delta, damping).multiplyScalar(control);
        acceleration.y -= 9.8 * (1 - control);
        joint.velocity.addScaledVector(acceleration, substep);
        joint.position.addScaledVector(joint.velocity, substep);
        confineJoint(joint, RADII[i]);
      });
      for (let iteration = 0; iteration < 2; iteration++) enforceBones(joints, lengths, substep);
    }
    joints.forEach((joint, i) => {
      joint.lastTarget.copy(targets[i]);
      joint.slack = Math.max(0, joint.slack - 2.2 * dt);
    });
  }

  function poseMeshes(joints) {
    across.subVectors(joints[1].position, joints[2].position).normalize();
    up.addVectors(joints[1].position, joints[2].position)
      .sub(joints[3].position)
      .sub(joints[4].position)
      .normalize();
    forward.crossVectors(across, up).normalize();
    across.crossVectors(up, forward);
    chest.quaternion.setFromRotationMatrix(rotation.makeBasis(across, up, forward));
    chest.position.set(0, 0, 0);
    for (let i = 1; i <= 4; i++) chest.position.addScaledVector(joints[i].position, 0.25);
    spheres.forEach((sphere, i) => sphere.position.copy(joints[i].position));
    spheres[0].quaternion.copy(chest.quaternion);
    LIMB_JOINTS.forEach(([, tip], limb) => {
      spheres[tip].material.color.copy(uniformColor);
      spheres[tip].material.emissive.copy(limbs[limb].highlight);
    });
    trunks.material.color.copy(uniformColor);
    BONES.forEach(([a, b], i) => {
      const rod = rods[i];
      if (!rod) return;
      const start = joints[a].position,
        end = joints[b].position;
      rod.position.addVectors(start, end).multiplyScalar(0.5);
      rod.scale.z = start.distanceTo(end);
      rod.lookAt(end);
    });
  }

  return function updateRagdoll(state, dt) {
    updateTargets();
    if (!state.ragdollJoints) {
      state.ragdollJoints = targets.map((target, i) => ({
        position: target.clone(),
        velocity: new Vector3(),
        lastTarget: target.clone(),
        mass: MASSES[i],
        slack: 0,
      }));
      state.boneRestLengths = BONES.map(([a, b]) => targets[a].distanceTo(targets[b]));
    }
    const strength =
      state.knockout === 1
        ? 0
        : Math.max(0, 1 - state.opponentDownRemaining / 1.2) * (1 - state.opponentStun);
    const activeLimb =
      state.phase === "wind" || state.phase === "strike" ? ATTACKS[state.attackIndex].limb : -1;
    state.opponentDownRemaining = Math.max(0, state.opponentDownRemaining - dt);
    state.opponentStun = Math.max(0, state.opponentStun - 1.5 * dt);
    state.opponentInstability = Math.max(0, state.opponentInstability - 45 * dt);
    if (dt > 0) integrate(state, dt, strength, activeLimb);
    if (state.opponentDownRemaining > 1.2) {
      const leftHip = state.ragdollJoints[3].position,
        rightHip = state.ragdollJoints[4].position;
      state.opponentPosition.addVectors(leftHip, rightHip).multiplyScalar(0.5).setY(0);
    }
    const practice = state.career?.rival === "bag";
    if (practice && !practiceBag) practiceBag = createTrainingBag(scene);
    fighter.visible = !practice;
    if (practiceBag) practiceBag.rig.visible = practice;
    if (practice) practiceBag.update(state);
    else poseMeshes(state.ragdollJoints);
  };
}
