import * as THREE from 'three';
import { SHIP } from '../config.js';
import { quality } from '../core/device.js';

const SKY = new THREE.Color(0x9fc4ff);
const GROUND = new THREE.Color(0x6b5a48);
const SHADOW_REACH = 3000;

// Sun, sky fill and ground bounce. The ship sits at the render origin, so the sun's
// shadow camera simply stays centred there and covers the hull plus the pad beneath it.
export function createLighting({ scene }) {
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
  const half = SHIP.length * 0.75;
  Object.assign(sun.shadow.camera, {
    left: -half, right: half, top: half, bottom: -half, near: 100, far: SHADOW_REACH * 2,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 2;
  scene.add(sun, sun.target);

  const fill = new THREE.HemisphereLight(SKY, GROUND, 1);
  scene.add(fill);

  return {
    update({ env }) {
      sun.position.copy(env.sunDir).multiplyScalar(SHADOW_REACH);
      // Sky and ground bounce fade with the air; in vacuum only a faint planetshine remains.
      fill.intensity = 0.12 + 0.9 * env.air;
      fill.position.copy(env.up);
    },
  };
}
