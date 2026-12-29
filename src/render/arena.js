import * as THREE from "three";
export const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const material = (color) => new THREE.MeshLambertMaterial({ color });
export function mesh(geometry, color, parent, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material(color));
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}
export const box = (width, height, depth) => new THREE.BoxGeometry(width, height, depth);
export const ball = (radius) => new THREE.SphereGeometry(radius, 16, 12);

export function createArena() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120f1f);
  const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 60);
  camera.rotation.order = "YXZ";
  scene.add(camera);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  renderer.domElement.setAttribute("aria-hidden", "true");
  scene.add(new THREE.HemisphereLight(0xfff2dd, 0x302848, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 0.6);
  sun.position.set(2, 6, 3);
  scene.add(sun);
  mesh(box(7, 0.2, 7), 0x6d7fa8, scene, 0, -0.1, 0);
  for (const h of [0.5, 0.9, 1.3])
    for (const s of [-1, 1]) {
      mesh(box(7, 0.04, 0.04), 0xe5484d, scene, 0, h, s * 3.4);
      mesh(box(0.04, 0.04, 7), 0xe5484d, scene, s * 3.4, h, 0);
    }
  const fans = new THREE.InstancedMesh(ball(0.22), material(0xffffff), 500),
    seats = [],
    fanTransform = new THREE.Object3D();
  for (let i = 0; i < 500; i++) {
    const a = i * 2.39996,
      r = 5 + (i % 5) * 0.8;
    seats.push([Math.cos(a) * r, 0.4 + (i % 5) * 0.45, Math.sin(a) * r, a * 7]);
    fans.setColorAt(i, new THREE.Color().setHSL((i % 17) / 17, 0.35, 0.45));
  }
  scene.add(fans);

  const opponent = new THREE.Group();
  opponent.rotation.order = "YXZ";
  scene.add(opponent);
  const torso = new THREE.Group();
  torso.position.y = 0.95;
  opponent.add(torso);
  // The ragdoll draws the opponent. These anchors only describe its target pose.
  const uniformColor = new THREE.Color();
  const head = new THREE.Object3D();
  head.position.y = 0.82;
  torso.add(head);
  // Left hand, right hand, left foot, right foot.
  const limbs = [
    [torso, 0.17, 0.55, 0.34],
    [torso, -0.17, 0.55, 0.26],
    [opponent, 0.17, 0.1, 0.2],
    [opponent, -0.17, 0.1, -0.15],
  ].map(([parent, x, y, z]) => {
    const tip = new THREE.Object3D();
    parent.add(tip);
    return { tip, guard: vec(x, y, z), highlight: new THREE.Color(0) };
  });

  const gloves = [-1, 1].map((s) => ({ g: mesh(ball(0.1), 0x3fb8af, camera), s }));
  const boots = [-1, 1].map((s) => ({ g: mesh(box(0.14, 0.14, 0.5), 0x3fb8af, camera), s }));
  const promptTextures = [1, 2, 3, 4, 5, 6, 7].map((n) => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    x.fillStyle = "#ffc23c";
    x.beginPath();
    x.arc(32, 32, 30, 0, 7);
    x.fill();
    x.fillStyle = "#000";
    x.font = "bold 44px sans-serif";
    x.textAlign = "center";
    x.fillText(n, 32, 48);
    return new THREE.CanvasTexture(c);
  });
  const prompt = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: promptTextures[0], depthTest: false }),
  );
  prompt.scale.set(0.2, 0.2, 1);
  scene.add(prompt);
  const stick = (r, w, c) => ({ r, m: mesh(box(w, w, 1), c, camera) });
  const forearms = [-1, 1].map((k) => stick(vec(k * 0.45, -0.65, -0.15), 0.09, 0xd9a57e)),
    shins = [-1, 1].map((k) => stick(vec(k * 0.3, -1.45, -0.1), 0.14, 0xd9a57e));
  boots.forEach((l) => l.g.scale.set(1.2, 1, 0.55));

  const particleGeometry = box(0.035, 0.035, 0.035);
  const particles = Array.from({ length: 60 }, () => ({
    mesh: mesh(particleGeometry, 0xffe9b0, scene),
    velocity: vec(0, 0, 0),
    lifetime: 0,
  }));
  let nextParticle = 0;
  function emit(position, lifetime) {
    const particle = particles[nextParticle];
    nextParticle = (nextParticle + 1) % particles.length;
    particle.mesh.position.copy(position);
    particle.lifetime = lifetime;
    return particle.velocity.set(0, 0, 0);
  }
  function burst(position, count) {
    for (let i = 0; i < count; i++) {
      emit(position, 0.5)
        .set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5)
        .multiplyScalar(3.5);
    }
  }
  function animateArena(state, dt) {
    for (const particle of particles) {
      particle.lifetime -= dt;
      particle.mesh.visible = particle.lifetime > 0;
      if (!particle.mesh.visible) continue;
      particle.velocity.y -= 9 * dt;
      particle.mesh.position.addScaledVector(particle.velocity, dt);
    }
    for (const [index, [x, y, z, phase]] of seats.entries()) {
      const jump = Math.max(0, Math.sin(state.time * (4 + state.crowdSurge / 12) + phase));
      fanTransform.position.set(x, y + jump * (0.03 + state.crowdSurge / 220), z);
      fanTransform.updateMatrix();
      fans.setMatrixAt(index, fanTransform.matrix);
    }
    fans.instanceMatrix.needsUpdate = true;
  }
  function resetOpponent(level) {
    torso.rotation.set(0, 0, 0);
    uniformColor.setHex(level === 2 ? 0x8a4fd0 : 0xc02b36);
    for (const particle of particles) particle.lifetime = 0;
  }
  return {
    renderer,
    scene,
    camera,
    opponent,
    torso,
    head,
    uniformColor,
    limbs,
    gloves,
    boots,
    forearms,
    shins,
    prompt,
    promptTextures,
    resize,
    resetOpponent,
    animateArena,
    burst,
    emit,
  };
}
