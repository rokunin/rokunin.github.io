import * as THREE from 'three';
import { PLANET, RENDER } from '../../config.js';
import { createBackdrop } from './backdrop.js';
import { createCloudVeil } from './cloudVeil.js';
import { createLaunchComplex } from './launchComplex.js';
import { createPlanetUniforms, updatePlanetUniforms } from './planetUniforms.js';
import { createTerrain, PATCH_RADIUS } from './terrain.js';

// The world outside the ship: analytic sky and planet backdrop, the launch-site terrain
// and complex, and the cloud-layer white-out. Runs after the camera rig each frame.

// Hemisphere fill in lighting.js: intensity = FILL_BASE + FILL_AIR * env.air.
const FILL_BASE = 0.12;
const FILL_AIR = 0.9;
const SITE_CORE_COSINE = Math.cos((PATCH_RADIUS * 0.75) / PLANET.radius); // inside the dissolve ring
const SITE_MARGIN_ANGLE = PATCH_RADIUS / PLANET.radius + 0.02;

export function createPlanet({ scene, renderer }) {
  const uniforms = createPlanetUniforms(new THREE.Vector3(...RENDER.sunDir).normalize());
  uniforms.uPlPatchRadius.value = PATCH_RADIUS;
  const backdrop = createBackdrop(scene, uniforms);

  const site = new THREE.Group();
  site.name = 'LaunchSite';
  site.add(createTerrain(uniforms), createLaunchComplex(renderer, uniforms));
  scene.add(site);

  const veil = createCloudVeil(scene);
  const viewport = new THREE.Vector2();

  // The patch is shown only while some of it can be above the camera's horizon.
  function siteVisible(env, camRadius) {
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
      site.visible = siteVisible(env, camRadius);
      uniforms.uPlSiteCosine.value = site.visible ? SITE_CORE_COSINE : 2;
      const alt = uniforms.uPlCamAlt.value;
      // lighting.js dims its sky fill with the air at the ship; the ground keeps its skylight.
      uniforms.uPlFillLoss.value = Math.max(0, 1 - (FILL_BASE + FILL_AIR * env.air) / (FILL_BASE + FILL_AIR));

      env.cloudFog = veil.update({
        camAlt: alt,
        sunUp: uniforms.uPlCamUp.value.dot(env.sunDir),
        time: frame.time,
        aspect: camera.aspect,
      });
    },
  };
}
