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
  const wave = new THREE.RingGeometry(0.88, 1, 36);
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
      group.visible = !state.knockout && links > 0 && (family === "impact" || family === "flame");
      if (!group.visible) return;
      const isFlame = family === "flame";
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

  // One short, expanding contact ring. Keep it at the strike site as the fighters move apart.
  const flashMaterial = unlit(GOLD, 0.9);
  const flash = new THREE.Mesh(wave, flashMaterial);
  const floorWaveMaterial = unlit(GOLD, 0.65);
  const floorWave = new THREE.Mesh(wave, floorWaveMaterial);
  floorWave.rotation.x = -Math.PI / 2;
  const sparks = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const spark = new THREE.Mesh(cinder, i % 3 === 0 ? bright : orange);
    sparks.add(spark);
  }
  root.add(flash, floorWave, sparks);
  let burstAge = 1;
  let flameBurst = false;
  let lastCareer = null;
  let lastSignal = 0;

  // A few ascending embers keep the duration visible on the affected fighter.
  function makeScorch() {
    const group = new THREE.Group();
    for (let i = 0; i < 5; i++) group.add(new THREE.Mesh(cinder, i === 0 ? bright : orange));
    root.add(group);
    return group;
  }
  const playerScorch = makeScorch();
  const rivalScorch = makeScorch();

  function animateScorch(group, size, time, remaining) {
    group.visible = remaining > 0;
    if (!group.visible) return;
    group.children.forEach((ember, i) => {
      const progress = (time * 0.9 + i / group.children.length) % 1;
      const angle = i * 2.4 + progress * 0.7;
      ember.position.set(
        Math.cos(angle) * size,
        size * (progress * 2.1 - 0.6),
        Math.sin(angle) * size,
      );
      ember.scale.setScalar(size * 0.11 * Math.sin(progress * Math.PI));
      ember.scale.y *= 2.5;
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
      if (family === "impact" || family === "flame") {
        flameBurst = family === "flame";
        const hand = flameBurst ? 1 : 0;
        if (actor === "player" && state.ragdollJoints) {
          flash.position.copy(state.ragdollJoints[0].position);
        } else {
          arena.limbs[hand].tip.getWorldPosition(flash.position);
          // Place incoming energy along the forearm, clear of the first-person near plane.
          if (state.ragdollJoints) flash.position.lerp(state.ragdollJoints[5 + hand].position, 0.5);
        }
        floorWave.position.copy(actor === "player" ? state.opponentPosition : state.playerPosition);
        floorWave.position.y = 0.016;
        flash.quaternion.copy(arena.camera.quaternion);
        sparks.position.copy(flash.position);
        sparks.quaternion.copy(flash.quaternion);
        flashMaterial.color.setHex(flameBurst ? FLARE : GOLD);
        burstAge = 0;
      }
    }
    burstAge += dt;
    const progress = Math.min(1, burstAge / 0.4);
    flash.visible = progress < 1;
    floorWave.visible = !flameBurst && flash.visible;
    sparks.visible = flameBurst && flash.visible;
    if (flash.visible) {
      flash.scale.setScalar(0.16 + 0.55 * progress);
      flashMaterial.opacity = (1 - progress) * 0.8;
    }
    if (floorWave.visible) {
      floorWave.scale.setScalar(0.24 + progress * 1.15);
      floorWaveMaterial.opacity = (1 - progress) * 0.65;
    }
    if (sparks.visible) {
      sparks.children.forEach((spark, i) => {
        const angle = (i / sparks.children.length) * Math.PI * 2;
        const radius = 0.09 + progress * (i % 2 ? 0.43 : 0.27);
        spark.position.set(
          Math.cos(angle) * radius,
          Math.sin(angle) * radius + 0.16 * progress,
          0.02,
        );
        spark.scale.set(0.017, 0.068, 0.017).multiplyScalar(1 - progress);
        spark.rotation.z = angle - Math.PI / 2;
      });
    }
    if (career.playerScorch > 0) arena.gloves[0].g.getWorldPosition(playerScorch.position);
    if (career.opponentScorch > 0) {
      rivalScorch.position.copy(state.opponentPosition);
      rivalScorch.position.y += 1.17;
    }
    animateScorch(playerScorch, 0.13, state.time, career.playerScorch);
    animateScorch(rivalScorch, 0.32, state.time, career.opponentScorch);
  }

  function clear() {
    root.visible = false;
    burstAge = 1;
    lastCareer = null;
    lastSignal = 0;
  }
  return { update, clear };
}
