import * as THREE from 'three';
import { ATMOSPHERE } from '../../config.js';

// Full-screen white-out drawn over the scene while the camera is inside the cloud layer:
// streaming vapour that is grey at the base and glows sunlit toward the top of the deck.

const FOG_FULL = 0.45; // fraction of the half-thickness around the layer centre that is fully opaque
const FOG_EDGE = 1.25; // fog reaches zero this many half-thicknesses from the centre
const SCROLL_PER_METRE = 1 / 120;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const fragmentShader = /* glsl */ `
uniform float uFog;
uniform float uLight;
uniform float uScroll;
uniform float uTime;
uniform float uAspect;
varying vec2 vUv;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amp * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 0.7;
    amp *= 0.5;
  }
  return sum;
}

void main() {
  vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y) * 2.5;
  float wisps = fbm(p + vec2(0.13 * uTime, -uScroll));
  float swirl = fbm(p * 0.45 + vec2(-uScroll * 0.4, 0.05 * uTime) + wisps);
  float density = wisps * 0.6 + swirl * 0.6;
  float alpha = clamp(uFog * 1.6 - 0.6 + (density - 0.5) * 1.2 * (1.0 - uFog * 0.6), 0.0, 1.0);
  alpha = smoothstep(0.0, 1.0, alpha);
  vec3 base = vec3(0.30, 0.32, 0.36);
  vec3 top = vec3(1.25, 1.24, 1.2);
  vec3 col = mix(base, top, uLight) * (0.8 + 0.45 * density);
  gl_FragColor = vec4(col, alpha);
}
`;

export function createCloudVeil(scene) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const uniforms = {
    uFog: { value: 0 },
    uLight: { value: 0 },
    uScroll: { value: 0 },
    uTime: { value: 0 },
    uAspect: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    name: 'CloudVeil',
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10000;
  mesh.visible = false;
  scene.add(mesh);

  const halfThickness = ATMOSPHERE.cloudThickness / 2;

  return {
    // Returns how deep the camera is inside the cloud layer, 0..1.
    update({ camAlt, sunUp, time, aspect }) {
      const depth = Math.abs(camAlt - ATMOSPHERE.cloudAltitude) / halfThickness;
      const fog = 1 - THREE.MathUtils.smoothstep(depth, FOG_FULL, FOG_EDGE);
      const through = THREE.MathUtils.clamp((camAlt - ATMOSPHERE.cloudAltitude) / halfThickness * 0.5 + 0.5, 0, 1);
      uniforms.uFog.value = fog;
      uniforms.uLight.value = through * through * THREE.MathUtils.smoothstep(sunUp, -0.1, 0.3);
      uniforms.uScroll.value = camAlt * SCROLL_PER_METRE;
      uniforms.uTime.value = time;
      uniforms.uAspect.value = aspect;
      mesh.visible = fog > 0.001;
      return fog;
    },
  };
}
