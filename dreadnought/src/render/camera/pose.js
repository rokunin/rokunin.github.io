import * as THREE from 'three';
import { PLANET, RENDER } from '../../config.js';

// Camera pose helpers shared by the rig and the modes. A pose is a render-space
// position and orientation plus the lens (fov in degrees, near plane in metres).

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const _matrix = new THREE.Matrix4();
const _radial = new THREE.Vector3();

export function createPose() {
  return { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: RENDER.fov, near: RENDER.near };
}

// Writes the blend of poses a (w = 0) and b (w = 1) into out.
export function blendPose(out, a, b, w) {
  out.position.lerpVectors(a.position, b.position, w);
  out.quaternion.slerpQuaternions(a.quaternion, b.quaternion, w);
  out.fov = a.fov + (b.fov - a.fov) * w;
  out.near = Math.min(a.near, b.near);
  return out;
}

// Orients the pose so it looks from its position at target with the given up hint.
export function aimPose(pose, target, upHint) {
  _matrix.lookAt(pose.position, target, upHint);
  pose.quaternion.setFromRotationMatrix(_matrix);
  return pose;
}

// Local vertical (unit) at render-space point p.
export function localVertical(out, p, planetCenter) {
  return out.subVectors(p, planetCenter).normalize();
}

// Altitude of render-space point p above the planet sphere.
export function altitudeOf(p, planetCenter) {
  return _radial.subVectors(p, planetCenter).length() - PLANET.radius;
}

// Pushes p radially outward so it stays at least minAltitude above the sphere.
export function keepAboveSurface(p, planetCenter, minAltitude) {
  _radial.subVectors(p, planetCenter);
  const r = _radial.length();
  const rMin = PLANET.radius + minAltitude;
  if (r >= rMin) return false;
  p.copy(planetCenter).addScaledVector(_radial, rMin / r);
  return true;
}

// Orientation of the ship group (rotation about Z by heading).
export function shipQuaternion(out, heading) {
  return out.setFromAxisAngle(Z_AXIS, heading);
}

// Frame-rate independent exponential approach: the fraction of the gap to close this frame.
export function approach(tau, dt) {
  return tau <= 0 ? 1 : 1 - Math.exp(-dt / tau);
}

// Shortest signed difference b - a between two angles.
export function angleDelta(a, b) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

export function smoothstep(x) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}
