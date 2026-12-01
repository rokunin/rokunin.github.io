import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RENDER } from '../config.js';
import { quality } from '../core/device.js';
import { createFeedPass } from './feedPass.js';

// Owns the WebGL renderer, the one scene camera and the post chain:
// HDR scene → bloom → tone map → camera-feed artefacts.
export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.maxPixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = RENDER.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(RENDER.fov, 1, RENDER.near, RENDER.far);

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality.msaa });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const { strength, radius, threshold } = RENDER.bloom;
  const bloom = quality.bloom ? new UnrealBloomPass(new THREE.Vector2(1, 1), strength, radius, threshold) : null;
  if (bloom) composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const feed = createFeedPass();
  composer.addPass(feed.pass);

  const size = { width: 1, height: 1 };
  function resize() {
    size.width = window.innerWidth;
    size.height = window.innerHeight;
    renderer.setSize(size.width, size.height, false);
    composer.setSize(size.width, size.height);
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer,
    scene,
    camera,
    feed: feed.state,
    size,
    render(time) {
      const pr = renderer.getPixelRatio();
      feed.update(time, size.width * pr, size.height * pr);
      composer.render();
    },
  };
}
