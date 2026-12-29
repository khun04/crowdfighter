import { CylinderGeometry, Group, TorusGeometry, Vector3 } from "three";
import { ball, box, mesh } from "./arena.js";

// The leather, dark leather bindings and three-point suspension match the bag in the gym.
export function createTrainingBag(scene) {
  const rig = new Group();
  const bag = new Group();
  rig.add(bag);
  scene.add(rig);
  const anchorHeight = 3.05;
  const crossbar = mesh(box(6.9, 0.1, 0.12), 0x383c42, rig, 0, anchorHeight + 0.14);
  for (const x of [-3.36, 3.36]) {
    mesh(box(0.12, 0.12, 6.85), 0x44444a, rig, x, anchorHeight + 0.08);
    for (const z of [-3.36, 3.36]) {
      mesh(box(0.1, anchorHeight + 0.1, 0.12), 0x383c42, rig, x, anchorHeight / 2, z);
    }
  }
  mesh(new TorusGeometry(0.072, 0.014, 6, 20), 0xaaa58b, bag, 0, 0.02);
  const top = new Vector3(0, -0.045, 0);
  const vertical = new Vector3(0, 1, 0);
  for (const angle of [0.1, 2.2, 4.3]) {
    const bottom = new Vector3(0.29 * Math.cos(angle), -0.99, 0.29 * Math.sin(angle));
    const strap = mesh(
      new CylinderGeometry(0.014, 0.019, top.distanceTo(bottom), 6),
      0x948f81,
      bag,
    );
    strap.position.addVectors(top, bottom).multiplyScalar(0.5);
    strap.quaternion.setFromUnitVectors(vertical, bottom.sub(top).normalize());
  }
  const radius = 0.35;
  mesh(new CylinderGeometry(radius, radius, 1.48, 28), 0x9c4937, bag, 0, -1.79);
  for (const y of [-1.05, -2.53]) {
    const cap = mesh(ball(radius), 0x73372c, bag, 0, y);
    cap.scale.y = 0.31;
  }
  for (const y of [-1.13, -1.24, -2.43]) {
    mesh(new CylinderGeometry(radius + 0.006, radius + 0.006, 0.049, 28), 0x513937, bag, 0, y);
  }
  // Raised double stitching marks the front seam at glove height.
  for (const x of [-0.04, 0.04]) {
    mesh(box(0.009, 1.13, 0.007), 0xb97958, bag, x, -1.82, radius - 0.001);
  }
  function update(state) {
    bag.position.copy(state.opponentPosition);
    bag.position.y += anchorHeight;
    crossbar.position.z = bag.position.z;
    // Combat impulses also drive the leather's short swing around the shackle.
    const limit = (value) => Math.max(-0.14, Math.min(0.14, value * 0.075));
    bag.rotation.x = -limit(state.opponentVelocity.z);
    bag.rotation.z = limit(state.opponentVelocity.x);
  }
  return { rig, update };
}
