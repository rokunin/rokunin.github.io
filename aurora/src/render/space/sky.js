import * as THREE from 'three';
import { createRandom } from '../../core/math.js';

// Stars and the sun disc. Both ride with the camera so they sit at infinity.
const STAR_COUNT = 2600;
const STAR_RADIUS = 300;
const SUN_DISTANCE = 260;

function createStars() {
  const rand = createRandom(77);
  const pos = new Float32Array(STAR_COUNT * 3);
  const mag = new Float32Array(STAR_COUNT);
  const tint = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const u = rand() * 2 - 1;
    const a = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(a) * s * STAR_RADIUS, u * STAR_RADIUS, Math.sin(a) * s * STAR_RADIUS], i * 3);
    mag[i] = rand() ** 5;
    const warm = rand();
    tint.set([0.8 + warm * 0.2, 0.85 + 0.1 * rand(), 1.0 - warm * 0.25], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('mag', new THREE.BufferAttribute(mag, 1));
  geo.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float mag;
      attribute vec3 tint;
      uniform float uScale;
      varying vec3 vCol;
      void main() {
        vCol = tint * (0.05 + mag * 0.75);
        gl_PointSize = (1.2 + mag * 2.4) * uScale;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCol;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vCol * smoothstep(0.5, 0.0, d), 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    transparent: false, // opaque list: drawn first by renderOrder, never over the station
  });
  const stars = new THREE.Points(geo, mat);
  stars.renderOrder = -30;
  stars.frustumCulled = false;
  return stars;
}

function createSun() {
  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv - 0.5;
        vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mv.xy += position.xy;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        float r = length(vUv) * 2.0;
        float disc = smoothstep(0.075, 0.06, r) * 40.0;
        float glow = exp(-r * 7.0) * 4.0 + exp(-r * 2.2) * 0.35;
        float rays = pow(max(0.0, 1.0 - abs(vUv.y) * 60.0), 2.0) * exp(-r * 2.5) * 0.8;
        vec3 col = vec3(1.0, 0.95, 0.86) * (disc + glow + rays);
        gl_FragColor = vec4(col, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    transparent: false, // opaque list: drawn first by renderOrder, never over the station
  });
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), mat);
  sun.renderOrder = -25;
  sun.frustumCulled = false;
  return sun;
}

export function createSky({ scene }, sunDir) {
  const stars = createStars();
  const sun = createSun();
  scene.add(stars, sun);
  return {
    update({ camera, size }) {
      stars.position.copy(camera.position);
      sun.position.copy(camera.position).addScaledVector(sunDir, SUN_DISTANCE);
      stars.material.uniforms.uScale.value = Math.min(2, Math.max(1, size.height / 700));
    },
  };
}
