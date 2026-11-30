import * as THREE from 'three';
import { PLANET, SHIP } from '../../../config.js';
import { aimPose, approach, localVertical } from '../pose.js';

// A spectator standing on the ground beside the pad, like a long-lens launch photographer:
// slow, slightly lagging pan/tilt that tracks the ship, zooming in as it climbs away.
// The pad frame is world-fixed: up +Y, downrange +X, side +Z.

const DEG = Math.PI / 180;

const SIDE_OFFSET = 1400; // metres to the side of the pad (+Z, sun behind the spectator)
const AHEAD_OFFSET = 300; // metres downrange
const EYE_HEIGHT = 3;

const PAN_TAU = 0.45; // seconds of lag on the pan/tilt
const ZOOM_TAU = 1.6; // the zoom follows more lazily than the pan
const FRAME_FILL = 0.6; // share of the vertical FOV the ship's length should span
const MIN_FOV = 3.5;
const MAX_FOV = 52;

const LOST_DISTANCE = 40_000; // beyond this the shot hands over to the chase camera
const HORIZON_ELEVATION = -0.25 * DEG; // ship centre below this elevation counts as set

const DOWNRANGE = new THREE.Vector3(1, 0, 0);
const SIDE = new THREE.Vector3(0, 0, 1);

export function createGroundMode() {
  const aimDir = new THREE.Vector3();
  const _toShip = new THREE.Vector3();
  const _target = new THREE.Vector3();
  const _up = new THREE.Vector3();
  let fov = MAX_FOV;
  let distance = SIDE_OFFSET;

  // Spectator eye: the surface point beside the pad, lifted EYE_HEIGHT along its own vertical.
  function placeEye(env, out) {
    out.copy(env.padUp).multiplyScalar(PLANET.radius)
      .addScaledVector(SIDE, SIDE_OFFSET)
      .addScaledVector(DOWNRANGE, AHEAD_OFFSET)
      .setLength(PLANET.radius + EYE_HEIGHT)
      .add(env.planetCenter);
    return out;
  }

  function idealFov(d) {
    const span = 2 * Math.atan((SHIP.length * 0.5) / Math.max(d, 1)) / DEG;
    return Math.min(MAX_FOV, Math.max(MIN_FOV, span / FRAME_FILL));
  }

  return {
    name: 'ground',
    translateAmp: 0.2,

    reset(frame, pose) {
      placeEye(frame.env, pose.position);
      aimDir.copy(pose.position).negate().normalize();
      distance = pose.position.length();
      fov = idealFov(distance);
    },

    // Strongest shake right beside the blast, falling off with distance.
    shakeScale() {
      return 1.3 / (1 + (distance / 6000) ** 2);
    },

    // Returns false once the ship is too far away or below the spectator's horizon.
    compute(frame, pose, dt) {
      const { env } = frame;
      placeEye(env, pose.position);
      _toShip.copy(pose.position).negate(); // the ship sits at the render origin
      distance = _toShip.length();
      _toShip.divideScalar(distance);
      localVertical(_up, pose.position, env.planetCenter);
      const elevation = Math.asin(Math.min(1, Math.max(-1, _toShip.dot(_up))));
      if (distance > LOST_DISTANCE || elevation < HORIZON_ELEVATION) return false;

      aimDir.lerp(_toShip, approach(PAN_TAU, dt)).normalize();
      _target.copy(pose.position).add(aimDir);
      aimPose(pose, _target, _up);

      fov += (idealFov(distance) - fov) * approach(ZOOM_TAU, dt);
      pose.fov = fov;
      pose.near = 1;
      return true;
    },
  };
}
