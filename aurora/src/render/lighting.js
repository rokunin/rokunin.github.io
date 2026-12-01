import * as THREE from 'three';
import { quality } from '../core/device.js';

const SHADOW_REACH = 60;

// Hard sunlight with a shadow box that follows whatever the camera is watching, plus an
// image-based fill: black sky above, bright blue Earth below. That earthshine is what
// lights the undersides of the modules.
export function createLighting({ scene, renderer }, sunDir) {
  const sun = new THREE.DirectionalLight(0xfff3e2, 3.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.012;
  scene.add(sun, sun.target);

  scene.environment = createEarthshine(renderer, sunDir);
  scene.environmentIntensity = 1.0;

  let half = 0;
  function setShadowBox(h) {
    if (h === half) return;
    half = h;
    Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 1, far: SHADOW_REACH * 2 });
    sun.shadow.camera.updateProjectionMatrix();
  }
  setShadowBox(9);

  const focus = new THREE.Vector3();
  return {
    sun,
    // The director points this at the robot; the finale widens it to the whole station.
    focus,
    setShadowBox,
    update() {
      // Snap the shadow camera to texels so the shadows do not crawl as it follows.
      const texel = (half * 2) / quality.shadowMapSize;
      const fx = Math.round(focus.x / texel) * texel;
      const fy = Math.round(focus.y / texel) * texel;
      const fz = Math.round(focus.z / texel) * texel;
      sun.target.position.set(fx, fy, fz);
      sun.position.set(fx, fy, fz).addScaledVector(sunDir, SHADOW_REACH);
    },
  };
}

// A tiny scene rendered into a prefiltered environment map: the lit Earth fills the lower
// hemisphere, space above is black. No sun here, the directional light covers it.
function createEarthshine(renderer, sunDir) {
  const envScene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uSun: { value: sunDir } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun;
      varying vec3 vDir;
      void main() {
        float horizon = -0.33;
        float below = smoothstep(horizon + 0.02, horizon - 0.06, vDir.y);
        float depth = clamp((horizon - vDir.y) / (1.0 + horizon), 0.0, 1.0);
        vec3 earth = mix(vec3(0.5, 0.62, 0.85), vec3(0.2, 0.32, 0.55), depth) * 0.55;
        float limb = exp(-abs(vDir.y - horizon) * 30.0) * 0.6;
        vec3 sky = vec3(0.004, 0.005, 0.008);
        vec3 col = mix(sky, earth, below) + vec3(0.35, 0.55, 1.0) * limb * 0.4;
        float lit = 0.35 + 0.65 * smoothstep(-0.6, 0.6, dot(normalize(vec3(vDir.x, 0.0, vDir.z) + 0.001), normalize(vec3(uSun.x, 0.0, uSun.z))));
        gl_FragColor = vec4(col * mix(1.0, lit, below), 1.0);
      }`,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(envScene, 0.02).texture;
  pmrem.dispose();
  return env;
}
