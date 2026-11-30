import * as THREE from 'three';
import { approach } from './pose.js';

// Inertial lag of a camera carried along with the ship. The camera mount is a damped
// spring driven by the ship's felt acceleration: a change in thrust pushes the camera
// backward (the ship pulls ahead in frame) and it catches up slowly. Only a fraction of a
// sustained acceleration stays as a permanent offset, so the 1 g on the pad is harmless.

const MAX_STEP = 1 / 120; // integration substep, keeps the spring stable at any frame time
const BASELINE_TAU = 6; // seconds for the "sustained" acceleration estimate to settle

export function createFollowSpring({ frequency, damping, gain, sustained, maxOffset }) {
  const omega = 2 * Math.PI * frequency;
  const stiffness = omega * omega;
  const friction = 2 * damping * omega;

  const offset = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const baseline = new THREE.Vector3();
  const drive = new THREE.Vector3();
  const _force = new THREE.Vector3();
  let primed = false;

  function step(h) {
    _force.copy(drive).multiplyScalar(-gain);
    _force.addScaledVector(offset, -stiffness).addScaledVector(velocity, -friction);
    velocity.addScaledVector(_force, h);
    offset.addScaledVector(velocity, h);
  }

  return {
    offset,
    reset() {
      offset.set(0, 0, 0);
      velocity.set(0, 0, 0);
      primed = false;
    },
    // accel: felt acceleration in render space (m/s^2); dt: real seconds.
    update(accel, dt) {
      if (!primed) {
        baseline.copy(accel);
        primed = true;
      }
      baseline.lerp(accel, approach(BASELINE_TAU, dt));
      // Transient part (change from the settled level) plus a small sustained share.
      drive.subVectors(accel, baseline).addScaledVector(accel, sustained);
      for (let left = dt; left > 1e-6; left -= MAX_STEP) step(Math.min(left, MAX_STEP));
      const length = offset.length();
      if (length > maxOffset) {
        offset.multiplyScalar(maxOffset / length);
        velocity.multiplyScalar(0.5);
      }
      return offset;
    },
  };
}
