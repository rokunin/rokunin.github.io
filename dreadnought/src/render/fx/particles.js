import * as THREE from 'three';
import { HEAT_RAMP_GLSL, NOISE_GLSL } from './noiseGlsl.js';

// A GPU particle pool drawn as instanced camera-facing quads in one draw call. The CPU
// only writes a particle once, when it is spawned (ring buffer, oldest overwritten); the
// vertex shader integrates its motion from the spawn time, so there is no per-frame
// per-particle work. Each particle cools from fire (added light) into smoke (lit, alpha
// blended); both go through one premultiplied-alpha blend so a single draw serves both.
//
// spec fields read by spawn(): life, size0, size1, tau (drag time constant), rise
// (buoyant acceleration), heat (0..1 start temperature), cool (heat time constant), opacity.

const FLOATS = 4;

export function createParticlePool({ name, capacity, parent, renderOrder = 1 }) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const names = ['aStart', 'aVel', 'aShape', 'aLook'];
  const attributes = names.map((name) => {
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * FLOATS), FLOATS);
    attr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attr);
    return attr;
  });
  const [start, vel, shape, look] = attributes.map((a) => a.array);
  for (let i = 0; i < capacity; i++) start[i * FLOATS + 3] = -1e6; // born long ago: dead
  geometry.instanceCount = capacity;

  const material = createParticleMaterial();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;
  parent.add(mesh);

  let head = 0;
  let written = 0; // particles written since the last upload

  function spawn(x, y, z, vx, vy, vz, spec, time) {
    const o = head * FLOATS;
    start[o] = x; start[o + 1] = y; start[o + 2] = z; start[o + 3] = time;
    vel[o] = vx; vel[o + 1] = vy; vel[o + 2] = vz; vel[o + 3] = spec.life;
    shape[o] = spec.size0; shape[o + 1] = spec.size1; shape[o + 2] = spec.tau; shape[o + 3] = spec.rise;
    look[o] = spec.heat; look[o + 1] = spec.cool; look[o + 2] = spec.opacity; look[o + 3] = Math.random() * 100;
    head = (head + 1) % capacity;
    written++;
  }

  // Uploads only the slice of the ring written this frame (two ranges when it wrapped).
  function upload() {
    if (written === 0) return;
    const count = Math.min(written, capacity);
    const first = (head - count + capacity) % capacity;
    for (const attr of attributes) {
      attr.clearUpdateRanges();
      if (first + count <= capacity) attr.addUpdateRange(first * FLOATS, count * FLOATS);
      else {
        attr.addUpdateRange(first * FLOATS, (capacity - first) * FLOATS);
        attr.addUpdateRange(0, (first + count - capacity) * FLOATS);
      }
      attr.needsUpdate = true;
    }
    written = 0;
  }

  function clear() {
    for (let i = 0; i < capacity; i++) start[i * FLOATS + 3] = -1e6;
    head = 0;
    written = capacity;
  }

  return { mesh, uniforms: material.uniforms, spawn, upload, clear, capacity };
}

function createParticleMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunView: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(1.5, 1.4, 1.25) },
      uAmbient: { value: new THREE.Color(0.35, 0.4, 0.5) },
      uGlowPos: { value: new THREE.Vector3() }, // pool-local centre of the fire light
      uGlow: { value: 0 },
      uGlowRadius: { value: 600 },
      uAlbedo: { value: new THREE.Color(0.3, 0.27, 0.24) },
      uFade: { value: 1 }, // global opacity multiplier
      uGround: { value: 0 }, // 1: the pool's local y = 0 is the ground; puffs sit on it softly
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
}

const VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aStart, aVel, aShape, aLook;
uniform float uTime, uGlowRadius, uGlow, uGround;
uniform vec3 uGlowPos;
varying vec2 vUv;
varying float vHeat, vAlpha, vSeed, vAge, vGlow, vHeight, vSize;

void main() {
  float age = uTime - aStart.w;
  float life = aVel.w;
  if (age < 0.0 || age > life) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float u = age / life;
  float tau = aShape.z;
  vec3 p = aStart.xyz + aVel.xyz * tau * (1.0 - exp(-age / tau));
  p.y += aShape.w * age * age / (age + 10.0);
  float size = mix(aShape.x, aShape.y, sqrt(u));
  p.y = mix(p.y, max(p.y, size * 0.35), uGround); // keep ground puffs mostly above the surface

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float spin = aLook.w + age * 0.04 * (fract(aLook.w) - 0.5);
  mat2 rot = mat2(cos(spin), sin(spin), -sin(spin), cos(spin));
  vec2 corner = rot * position.xy * size;
  mv.xy += corner;
  // Height of this corner above the pool's ground plane (view → local is the transpose).
  vHeight = p.y + (transpose(mat3(modelViewMatrix)) * vec3(corner, 0.0)).y;
  vSize = size;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>

  vUv = rot * position.xy; // view-aligned, so +y is screen up
  vSeed = aLook.w;
  vAge = age;
  vHeat = aLook.x * exp(-age / max(aLook.y, 0.01));
  float fadeIn = smoothstep(0.0, 0.04, u);
  float fadeOut = pow(1.0 - u, 1.3);
  float nearFade = smoothstep(0.15, 0.9, -mv.z / size);
  vAlpha = aLook.z * fadeIn * fadeOut * nearFade;
  float d = length(p - uGlowPos) / uGlowRadius;
  vGlow = uGlow * exp(-d * d) / (1.0 + p.y / 250.0);
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uSunView, uSunColor, uAmbient, uAlbedo;
uniform float uFade, uGround;
varying vec2 vUv;
varying float vHeat, vAlpha, vSeed, vAge, vGlow, vHeight, vSize;
${NOISE_GLSL}
${HEAT_RAMP_GLSL}

void main() {
  #include <logdepthbuf_fragment>
  float r = length(vUv);
  if (r > 1.0) discard;
  float n = fxFbm(vec3(vUv * 2.2, vSeed + vAge * 0.06));
  float mask = smoothstep(1.0, 0.5, r + (n - 0.5) * 0.9);
  if (mask <= 0.001) discard;

  // Puff shading: treat the sprite as a lumpy sphere lit by the sun, warm from the fire.
  vec3 nrm = normalize(vec3(vUv + (n - 0.5) * 0.8, sqrt(max(0.0, 1.0 - r * r)) + 0.2));
  float selfShadow = 0.35 + 0.65 * smoothstep(-1.0, 0.8, vUv.y + (n - 0.5) * 1.2);
  float sun = clamp(dot(nrm, uSunView) * 0.7 + 0.3, 0.0, 1.0) * (0.55 + 0.9 * n) * selfShadow;
  vec3 lit = uAlbedo * (uAmbient * (0.5 + 0.5 * selfShadow) + uSunColor * sun);
  lit += vec3(1.0, 0.36, 0.09) * vGlow * (0.4 + n) * (1.1 - 0.5 * vUv.y); // fire light from below
  float groundFade = mix(1.0, smoothstep(0.0, max(15.0, vSize * 0.35), vHeight), uGround);
  float smokeA = mask * vAlpha * uFade * groundFade;

  float fire = smoothstep(0.08, 0.7, vHeat);
  vec3 fireCol = fxHeatColor(vHeat + (n - 0.5) * 0.3) * (1.0 + 2.0 * vHeat * vHeat);
  float fireA = mask * mask * fire * vAlpha * uFade * groundFade;
  smokeA *= 1.0 - 0.85 * fire;
  gl_FragColor = vec4(lit * smokeA + fireCol * fireA, smokeA);
}
`;
