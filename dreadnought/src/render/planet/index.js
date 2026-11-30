import * as THREE from 'three';
import { ATMOSPHERE, PLANET, RENDER } from '../../config.js';
import { createBackdrop } from './backdrop.js';
import { createPlanetUniforms, updatePlanetUniforms } from './planetUniforms.js';
import { createTerrain, PATCH_RADIUS } from './terrain.js';

// The world outside the ship: analytic sky and planet backdrop, the launch-site terrain
// and complex, and the cloud-layer white-out. Runs after the camera rig each frame.

const SITE_FADE_ALTITUDE = [40000, 90000]; // the terrain patch shrinks to the pad over this band
const SITE_MAX_DISTANCE = 900000;
const SITE_MARGIN_ANGLE = PATCH_RADIUS / PLANET.radius + 0.02;

export function createPlanet({ scene, renderer }) {
  const uniforms = createPlanetUniforms(new THREE.Vector3(...RENDER.sunDir).normalize());
  uniforms.uPlPatchRadius.value = PATCH_RADIUS;
  const backdrop = createBackdrop(scene, uniforms);

  const site = new THREE.Group();
  site.name = 'LaunchSite';
  site.add(createTerrain(uniforms));
  scene.add(site);

  const viewport = new THREE.Vector2();
  const toPad = new THREE.Vector3();

  // The patch is shown only while some of it can be above the camera's horizon.
  function siteVisible(camera, env, camRadius) {
    toPad.copy(env.padPos).sub(camera.position);
    if (toPad.length() > SITE_MAX_DISTANCE) return false;
    const camUp = uniforms.uPlCamUp.value;
    const angleFromPad = Math.acos(Math.min(1, Math.max(-1, camUp.dot(env.padUp))));
    const horizon = Math.acos(Math.min(1, PLANET.radius / camRadius));
    return angleFromPad < horizon + SITE_MARGIN_ANGLE;
  }

  return {
    update(frame) {
      const { camera, env } = frame;
      renderer.getDrawingBufferSize(viewport);
      const camRadius = updatePlanetUniforms(uniforms, frame, viewport.y);
      backdrop.update(camera);

      site.position.copy(env.padPos);
      site.visible = siteVisible(camera, env, camRadius);
      const alt = uniforms.uPlCamAlt.value;
      const t = THREE.MathUtils.smoothstep(alt, SITE_FADE_ALTITUDE[0], SITE_FADE_ALTITUDE[1]);
      uniforms.uPlPatchFade.value = 1 - 0.9 * t;

      env.cloudFog = 0;
    },
  };
}
