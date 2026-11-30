import * as THREE from 'three';
import { ATMOSPHERE, PLANET, RENDER } from '../config.js';

// Per-frame environment shared by every render system. Render space uses the same axes
// as the simulation but its origin rides with the ship (floating origin), so a sim
// point p appears at (p.x - ship.x, p.y - ship.y, p.z).
export function createEnv() {
  return {
    up: new THREE.Vector3(0, 1, 0), // local vertical at the ship
    prograde: new THREE.Vector3(1, 0, 0), // local horizontal, direction of travel
    sunDir: new THREE.Vector3(...RENDER.sunDir).normalize(),
    planetCenter: new THREE.Vector3(), // render-space position of the planet centre
    padPos: new THREE.Vector3(), // render-space position of the launch pad surface point
    padUp: new THREE.Vector3(0, 1, 0), // surface normal at the pad (constant)
    air: 1, // air density at the ship relative to sea level, 0..1
    shake: 0, // written by the camera rig, 0..1
    cloudFog: 0, // written by the planet system, 0..1 while the camera is inside cloud
  };
}

export function updateEnv(env, state) {
  const { x, y } = state.pos;
  const r = Math.hypot(x, y);
  env.up.set(x / r, y / r, 0);
  env.prograde.set(y / r, -x / r, 0);
  env.planetCenter.set(-x, -y, 0);
  env.padPos.set(-x, PLANET.radius - y, 0);
  env.air = Math.min(1, state.density / ATMOSPHERE.seaLevelDensity);
  return env;
}
