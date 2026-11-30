import * as THREE from 'three';
import { FLIGHT, RENDER } from '../../../config.js';
import { createFollowSpring } from '../followSpring.js';
import { aimPose, approach, keepAboveSurface, localVertical } from '../pose.js';

// External chase camera. It orbits the ship in the local-horizon frame (env.up and
// env.prograde), so it stays level as the ship circles the planet. The orbit and zoom
// are smoothed, and the mount lags the ship through a heavy spring under acceleration.

const DEG = Math.PI / 180;

const DEFAULT_YAW = 38 * DEG; // from straight behind, swung toward starboard (the lit side)
const DEFAULT_PITCH = 4 * DEG; // low: the hull looms above the horizon line
const DEFAULT_DISTANCE = 2300;
const MIN_DISTANCE = 500;
const MAX_DISTANCE = 9000;
const MIN_PITCH = -35 * DEG;
const MAX_PITCH = 80 * DEG;

const DRAG_RADIANS_PER_PX = 0.005;
const WHEEL_ZOOM_PER_PX = 0.0012; // exponential zoom per wheel pixel
const ORBIT_TAU = 0.3; // seconds of smoothing on orbit input
const ZOOM_TAU = 0.5;

const LOOK_RISE = 0.04; // aim this fraction of the distance above the ship: hull sits low in frame
const TARGET_LAG = 0.55; // share of the mount lag the aim point also takes (ship drifts ahead)
const MIN_ALTITUDE = 15;

const FOV_PUSH = 7; // degrees of extra FOV at full thrust on every engine
const FOV_TAU = 1.4;

const SPRING = { frequency: 0.09, damping: 0.8, gain: 3.5, sustained: 0.3, maxOffset: 600 };

export function createChaseMode() {
  const spring = createFollowSpring(SPRING);
  const orbit = { yaw: DEFAULT_YAW, pitch: DEFAULT_PITCH, distance: DEFAULT_DISTANCE };
  const goal = { yaw: DEFAULT_YAW, pitch: DEFAULT_PITCH, distance: DEFAULT_DISTANCE };
  let fovPush = 0;

  const _accel = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _target = new THREE.Vector3();
  const _up = new THREE.Vector3();

  return {
    name: 'chase',
    translateAmp: 5,

    reset() {
      spring.reset();
      orbit.yaw = goal.yaw;
      orbit.pitch = goal.pitch;
      orbit.distance = goal.distance;
      fovPush = 0;
    },

    drag(dx, dy) {
      goal.yaw -= dx * DRAG_RADIANS_PER_PX;
      goal.pitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, goal.pitch + dy * DRAG_RADIANS_PER_PX));
    },

    wheel(delta) {
      const d = goal.distance * Math.exp(delta * WHEEL_ZOOM_PER_PX);
      goal.distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, d));
    },

    shakeScale() {
      return 0.8;
    },

    compute(frame, pose, dt) {
      const { state, env } = frame;
      orbit.yaw += (goal.yaw - orbit.yaw) * approach(ORBIT_TAU, dt);
      orbit.pitch += (goal.pitch - orbit.pitch) * approach(ORBIT_TAU, dt);
      orbit.distance += (goal.distance - orbit.distance) * approach(ZOOM_TAU, dt);

      _accel.set(state.accel.x, state.accel.y, 0);
      const lag = spring.update(_accel, dt);

      // Orbit position in the local-horizon frame: behind = -prograde, side = prograde x up.
      _side.crossVectors(env.prograde, env.up);
      const horizontal = Math.cos(orbit.pitch) * orbit.distance;
      pose.position
        .copy(env.prograde).multiplyScalar(-Math.cos(orbit.yaw) * horizontal)
        .addScaledVector(_side, Math.sin(orbit.yaw) * horizontal)
        .addScaledVector(env.up, Math.sin(orbit.pitch) * orbit.distance)
        .add(lag);
      keepAboveSurface(pose.position, env.planetCenter, MIN_ALTITUDE);

      _target.copy(env.up).multiplyScalar(orbit.distance * LOOK_RISE).addScaledVector(lag, TARGET_LAG);
      aimPose(pose, _target, localVertical(_up, pose.position, env.planetCenter));

      const thrust = state.liftThrottle * FLIGHT.liftAccel + state.mainThrottle * FLIGHT.mainAccel;
      const accelLevel = Math.min(1, thrust / (FLIGHT.liftAccel + FLIGHT.mainAccel));
      fovPush += (accelLevel * FOV_PUSH - fovPush) * approach(FOV_TAU, dt);
      pose.fov = RENDER.fov + fovPush;
      pose.near = RENDER.near;
      return true;
    },
  };
}
