import * as THREE from 'three';
import { ATMOSPHERE, PLANET } from '../../config.js';
import { createBackdrop } from './backdrop.js';
import { createPlanetUniforms, updatePlanetUniforms } from './planetUniforms.js';

// The world outside the ship: analytic sky and planet backdrop, the launch-site terrain
// and complex, and the cloud-layer white-out. Runs after the camera rig each frame.
export function createPlanet({ scene, renderer }) {
  const sunDir = new THREE.Vector3(0.55, 0.45, 0.7).normalize();
  const uniforms = createPlanetUniforms(sunDir);
  const backdrop = createBackdrop(scene, uniforms);
  const viewport = new THREE.Vector2();

  return {
    update(frame) {
      renderer.getDrawingBufferSize(viewport);
      updatePlanetUniforms(uniforms, frame, viewport.y);
      backdrop.update(frame.camera);
      frame.env.cloudFog = 0;
    },
  };
}
