import * as THREE from "three";

const GOLD = 0xffc342;
const FLARE = 0xff592f;
const HOT = 0xffeab0;

function unlit(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function polygon(points) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  for (const point of points.slice(1)) shape.lineTo(...point);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

export function createPowerEffects(arena) {
  const root = new THREE.Group();
  root.visible = false;
  arena.scene.add(root);

  const chevron = polygon([
    [-0.08, -0.03],
    [0, 0.02],
    [0.08, -0.03],
    [0.08, 0.005],
    [0, 0.055],
    [-0.08, 0.005],
  ]);
  const flame = polygon([
    [-0.09, 0],
    [-0.12, 0.1],
    [-0.07, 0.08],
    [-0.055, 0.2],
    [-0.015, 0.14],
    [0.035, 0.31],
    [0.055, 0.1],
    [0.105, 0.17],
    [0.09, 0.045],
    [0.055, -0.015],
    [-0.035, -0.035],
  ]);
  const cuff = new THREE.RingGeometry(0.118, 0.13, 24, 1, 0.28, Math.PI * 1.82);
  const wave = new THREE.RingGeometry(0.94, 1, 48);
  const cinder = new THREE.OctahedronGeometry(1);
  const gold = unlit(GOLD);
  const orange = unlit(FLARE);
  const bright = unlit(HOT);

  function makeTell(player) {
    const group = new THREE.Group();
    const outline = new THREE.Mesh(cuff, gold);
    const arrows = new THREE.Group();
    const blaze = new THREE.Group();

    for (let i = 0; i < 2; i++) {
      const mark = new THREE.Mesh(chevron, i === 0 ? gold : bright);
      mark.position.y = 0.135 + i * 0.06;
      arrows.add(mark);
    }
    const outer = new THREE.Mesh(flame, orange);
    const core = new THREE.Mesh(flame, bright);
    outer.position.y = 0.105;
    core.scale.set(0.48, 0.63, 1);
    core.position.set(-0.008, 0.1, 0.002);
    blaze.add(outer, core);
    group.add(outline, arrows, blaze);
    root.add(group);
    group.visible = false;
    group.scale.setScalar(player ? 0.76 : 1.1);

    return function pose(state, family, links, armed) {
      const isFlame = family === "flame";
      const committedHook =
        armed &&
        state.attackIndex === (isFlame ? 3 : 2) &&
        (state.phase === "wind" || state.phase === "strike");
      group.visible = !state.knockout && (player ? links > 0 : committedHook);
      if (!group.visible) return;
      const hand = isFlame ? 1 : 0;
      if (player) {
        arena.gloves[hand].g.getWorldPosition(group.position);
      } else if (state.ragdollJoints) {
        group.position.copy(state.ragdollJoints[7 + hand].position);
      } else {
        arena.limbs[hand].tip.getWorldPosition(group.position);
      }
      group.quaternion.copy(arena.camera.quaternion);
      outline.material = isFlame ? orange : gold;
      outline.rotation.z = (isFlame ? -1 : 1) * state.time * 1.5;
      arrows.visible = armed && !isFlame;
      arrows.position.y = Math.sin(state.time * 9) * 0.012;
      blaze.visible = armed && isFlame;
      blaze.scale.y = 1 + Math.sin(state.time * 14) * 0.1;
    };
  }

  const playerTell = makeTell(true);
  const rivalTell = makeTell(false);

  // Snapshot the contact in world space. Positive local Z points from the hit toward the viewer.
  const contact = new THREE.Group();
  root.add(contact);
  const waves = [new THREE.Mesh(wave, unlit(GOLD, 0.85)), new THREE.Mesh(wave, unlit(HOT, 0.65))];
  contact.add(...waves);
  const floorWaveMaterial = unlit(GOLD, 0.65);
  const floorWave = new THREE.Mesh(wave, floorWaveMaterial);
  floorWave.rotation.x = -Math.PI / 2;
  root.add(floorWave);

  // A solid fork of fire with a hot inner core stays recognizable at glove distance.
  const plume = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const outer = new THREE.Mesh(flame, orange);
    const core = new THREE.Mesh(flame, bright);
    core.position.set(0, 0.008, 0.006);
    core.scale.set(0.42, 0.66, 1);
    outer.add(core);
    outer.rotation.z = (i - 1) * -0.58;
    outer.scale.setScalar(i === 1 ? 1.25 : 0.87);
    plume.add(outer);
  }
  contact.add(plume);
  const fragments = new THREE.Group();
  for (let i = 0; i < 12; i++) fragments.add(new THREE.Mesh(cinder, gold));
  contact.add(fragments);
  let burstAge = 1;
  let flameBurst = false;
  let incoming = false;
  let lastCareer = null;
  let lastSignal = 0;

  // Flames start on the surface of the affected fighter and lift away as they gutter out.
  function makeScorch() {
    const group = new THREE.Group();
    for (let i = 0; i < 5; i++) group.add(new THREE.Mesh(flame, i === 1 ? bright : orange));
    root.add(group);
    return group;
  }
  const gloveScorch = arena.gloves.map(makeScorch);
  const rivalScorch = makeScorch();

  function animateScorch(group, size, time, remaining) {
    group.visible = remaining > 0;
    if (!group.visible) return;
    group.quaternion.copy(arena.camera.quaternion);
    const intensity = Math.min(1, remaining * 4);
    group.children.forEach((ember, i) => {
      const progress = (time * 1.35 + i / group.children.length) % 1;
      const angle = i * 2.4 + progress * 0.32;
      ember.position.set(
        Math.cos(angle) * size * 0.74,
        size * (progress * 1.65 - 0.2),
        size * (0.64 + Math.sin(angle) * 0.22),
      );
      ember.scale.setScalar(size * 3.3 * intensity * Math.sin(progress * Math.PI));
      ember.rotation.z = Math.sin(angle) * 0.28;
    });
  }

  function release(state, actor, family) {
    flameBurst = family === "flame";
    incoming = actor === "opponent";
    const hand = flameBurst ? 1 : 0;
    if (state.ragdollJoints) {
      // On an incoming hit the bent forearm remains visible even with the fist through the near plane.
      const anchor = incoming ? 7 + hand : 0;
      contact.position.copy(state.ragdollJoints[anchor].position);
      if (incoming) contact.position.lerp(state.ragdollJoints[5 + hand].position, 0.55);
    } else {
      arena.limbs[hand].tip.getWorldPosition(contact.position);
    }
    if (incoming) {
      arena.camera.worldToLocal(contact.position);
      contact.position.z = Math.min(-0.72, contact.position.z);
      arena.camera.localToWorld(contact.position);
    }
    contact.quaternion.copy(arena.camera.quaternion);
    floorWave.position.copy(contact.position);
    floorWave.position.y = 0.018;
    fragments.children.forEach((fragment, i) => {
      fragment.material = i % 3 === 0 ? bright : flameBurst ? orange : gold;
    });
    burstAge = 0;
  }

  function animateRelease(dt) {
    burstAge += dt;
    const progress = Math.min(1, burstAge / (flameBurst ? 0.62 : 0.55));
    contact.visible = progress < 1;
    floorWave.visible = contact.visible && !flameBurst;
    if (!contact.visible) return;
    const direction = incoming ? 1 : -1;
    waves.forEach((ring, i) => {
      const age = Math.max(0, (progress - i * 0.15) / (1 - i * 0.15));
      ring.visible = !flameBurst && age > 0;
      ring.position.z = direction * (0.02 + 0.38 * age);
      ring.scale.setScalar(0.1 + 0.74 * Math.sqrt(age));
      ring.material.opacity = (i ? 0.46 : 0.84) * (1 - age);
    });
    if (floorWave.visible) {
      floorWave.scale.setScalar(0.2 + 2.1 * progress);
      floorWaveMaterial.opacity = (1 - progress) * 0.68;
    }
    plume.visible = flameBurst;
    if (flameBurst) {
      plume.position.set(0, -0.11 + 0.36 * progress, direction * 0.22 * progress);
      plume.scale.setScalar(1.9 * Math.sqrt(1 - progress));
      plume.scale.x *= 0.65 + 0.76 * progress;
    }
    fragments.children.forEach((fragment, i) => {
      const angle = (i / fragments.children.length) * Math.PI * 2;
      const radius = (0.09 + progress * (i % 2 ? 0.49 : 0.76)) * (flameBurst ? 0.75 : 1);
      fragment.position.set(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius + (flameBurst ? 0.48 * progress : 0),
        direction * progress * (0.12 + 0.16 * (i % 3)),
      );
      fragment.scale.set(0.016, flameBurst ? 0.054 : 0.15, 0.016).multiplyScalar(1 - progress);
      fragment.rotation.z = angle - Math.PI / 2;
    });
  }

  function update(state, dt) {
    const career = state.career;
    if (!career) {
      clear();
      return;
    }
    if (career !== lastCareer) {
      clear();
      lastCareer = career;
    }
    root.visible = true;
    playerTell(state, career.family, career.playerLinks, career.playerArmed);
    rivalTell(state, career.opponentFamily, career.opponentLinks, career.opponentArmed);
    if (career.signal && career.signalId !== lastSignal) {
      lastSignal = career.signalId;
      const [actor, family] = career.signal.split(":");
      if (family === "impact" || family === "flame") release(state, actor, family);
    }
    animateRelease(dt);
    gloveScorch.forEach((burn, hand) => {
      if (career.playerScorch > 0) arena.gloves[hand].g.getWorldPosition(burn.position);
      animateScorch(burn, 0.117, state.time + hand * 0.25, career.playerScorch);
    });
    if (career.opponentScorch > 0) {
      rivalScorch.position.copy(state.opponentPosition);
      rivalScorch.position.y += 1.17;
    }
    animateScorch(rivalScorch, 0.36, state.time, career.opponentScorch);
  }

  function clear() {
    root.visible = false;
    burstAge = 1;
    lastCareer = null;
    lastSignal = 0;
  }
  return { update, clear };
}
