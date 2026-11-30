import * as THREE from 'three';
import { SHIP } from '../../../config.js';
import { aimPose, approach, shipQuaternion } from '../pose.js';

// Eye on the bridge, looking toward the bow with a slight downward tilt. Rigid to the
// hull; mouse drag looks around within limits. Gentle interior-style shake.

const DEG = Math.PI / 180;

const EYE = new THREE.Vector3(...SHIP.bridge); // ship frame
const BASE_TILT = -7 * DEG;
const FOV = 70;
const NEAR = 0.3;
const MAX_LOOK_YAW = 75 * DEG;
const MAX_LOOK_PITCH = 35 * DEG;
const DRAG_RADIANS_PER_PX = 0.004;
const LOOK_TAU = 0.15;

export function createBridgeMode() {
  const goal = { yaw: 0, pitch: 0 };
  const look = { yaw: 0, pitch: 0 };
  const shipQuat = new THREE.Quaternion();
  const _dir = new THREE.Vector3();
  const _target = new THREE.Vector3();
  const _up = new THREE.Vector3();

  const clamp = (v, limit) => Math.min(limit, Math.max(-limit, v));

  return {
    name: 'bridge',
    translateAmp: 0.2,

    reset() {
      look.yaw = goal.yaw;
      look.pitch = goal.pitch;
    },

    drag(dx, dy) {
      goal.yaw = clamp(goal.yaw - dx * DRAG_RADIANS_PER_PX, MAX_LOOK_YAW);
      goal.pitch = clamp(goal.pitch - dy * DRAG_RADIANS_PER_PX, MAX_LOOK_PITCH);
    },

    shakeScale() {
      return 0.6;
    },

    compute(frame, pose, dt) {
      look.yaw += (goal.yaw - look.yaw) * approach(LOOK_TAU, dt);
      look.pitch += (goal.pitch - look.pitch) * approach(LOOK_TAU, dt);
      shipQuaternion(shipQuat, frame.state.heading);

      // Look direction in the ship frame: +X bow, +Y dorsal, yaw toward port is positive.
      const pitch = BASE_TILT + look.pitch;
      _dir.set(Math.cos(pitch) * Math.cos(look.yaw), Math.sin(pitch), -Math.cos(pitch) * Math.sin(look.yaw));
      pose.position.copy(EYE).applyQuaternion(shipQuat);
      _target.copy(_dir).applyQuaternion(shipQuat).add(pose.position);
      _up.set(0, 1, 0).applyQuaternion(shipQuat);
      aimPose(pose, _target, _up);
      pose.fov = FOV;
      pose.near = NEAR;
      return true;
    },
  };
}
