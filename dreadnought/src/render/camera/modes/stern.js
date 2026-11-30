import * as THREE from 'three';
import { RENDER, SHIP } from '../../../config.js';
import { createFollowSpring } from '../followSpring.js';
import { aimPose, angleDelta, approach, shipQuaternion } from '../pose.js';

// Close behind the engine block, looking forward along the hull, wide lens: the nozzles
// and their fire fill the lower frame and the hull stretches away to the bow. Fixed to
// the ship frame with a little lag in heading and position.

const STERN_X = -SHIP.length / 2;
const EYE = new THREE.Vector3(STERN_X - 480, 170, 0); // ship frame
const LOOK_AT = new THREE.Vector3(SHIP.length / 2, 40, 0); // ship frame: toward the bow
const FOV = 84;
const HEADING_TAU = 0.35;

const SPRING = { frequency: 0.35, damping: 0.7, gain: 1.2, sustained: 0.2, maxOffset: 60 };

export function createSternMode() {
  const spring = createFollowSpring(SPRING);
  const shipQuat = new THREE.Quaternion();
  const _accel = new THREE.Vector3();
  const _target = new THREE.Vector3();
  const _up = new THREE.Vector3();
  let heading = 0;

  return {
    name: 'stern',
    translateAmp: 2.5,

    reset(frame) {
      spring.reset();
      heading = frame.state.heading;
    },

    shakeScale() {
      return 1;
    },

    compute(frame, pose, dt) {
      const { state } = frame;
      heading += angleDelta(heading, state.heading) * approach(HEADING_TAU, dt);
      shipQuaternion(shipQuat, heading);
      _accel.set(state.accel.x, state.accel.y, 0);
      const lag = spring.update(_accel, dt);

      pose.position.copy(EYE).applyQuaternion(shipQuat).add(lag);
      _target.copy(LOOK_AT).applyQuaternion(shipQuat).addScaledVector(lag, 0.3);
      _up.set(0, 1, 0).applyQuaternion(shipQuat); // ship dorsal: stays defined when pitched vertical
      aimPose(pose, _target, _up);
      pose.fov = FOV;
      pose.near = RENDER.near;
      return true;
    },
  };
}
