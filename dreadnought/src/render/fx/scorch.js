import * as THREE from 'three';
import { HEAT_RAMP_GLSL, NOISE_GLSL } from './noiseGlsl.js';
import { RENDER_ORDER } from './renderOrder.js';

// Glowing, slowly cooling scorch on the pad surface under each lift thruster, plus the
// permanent char it leaves. One decal plane in the pad frame, one draw call.
const SIZE = 1600; // metres across
const LIFT = 0.6; // metres above the surface, against z-fighting
const HEAT_RATE = 0.45; // per second at full exposure
const COOL_TIME = 22; // seconds
const MAX_SPOTS = 8;

export function createScorch(pad, spotCount) {
  const count = Math.min(spotCount, MAX_SPOTS);
  const spots = Array.from({ length: MAX_SPOTS }, () => new THREE.Vector4(0, 0, 1, 0));
  const char = new Float32Array(MAX_SPOTS);
  const material = new THREE.ShaderMaterial({
    uniforms: { uSpots: { value: spots }, uChar: { value: char }, uTime: { value: 0 } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const geometry = new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'fx-scorch';
  mesh.position.y = LIFT;
  mesh.renderOrder = RENDER_ORDER.scorch;
  pad.root.add(mesh);

  return {
    update(impacts, simDt, fxTime) {
      material.uniforms.uTime.value = fxTime;
      let hot = false;
      for (let i = 0; i < count; i++) {
        const spot = spots[i];
        const impact = impacts[i];
        const exposure = impact.strength * impact.strength;
        if (exposure > 0.02) {
          const k = spot.w < 0.01 ? 1 : 1 - Math.exp(-simDt * 2);
          spot.x += (impact.point.x - spot.x) * k;
          spot.y += (impact.point.z - spot.y) * k;
          spot.z = impact.radius * 2.2 + Math.min(impact.distance, 1500) * 0.06;
        }
        spot.w += (HEAT_RATE * exposure * (1 - spot.w) - spot.w / COOL_TIME) * simDt;
        spot.w = Math.max(0, spot.w);
        char[i] = Math.max(char[i], Math.min(1, spot.w * 2.5));
        hot ||= spot.w > 0.002 || char[i] > 0;
      }
      mesh.visible = hot;
    },
    clear() {
      spots.forEach((s) => s.set(0, 0, 1, 0));
      char.fill(0);
    },
  };
}

const VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vPos;
void main() {
  vPos = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec4 uSpots[${MAX_SPOTS}];
uniform float uChar[${MAX_SPOTS}];
uniform float uTime;
varying vec2 vPos;
${NOISE_GLSL}
${HEAT_RAMP_GLSL}

void main() {
  #include <logdepthbuf_fragment>
  float heat = 0.0;
  float charring = 0.0;
  for (int i = 0; i < ${MAX_SPOTS}; i++) {
    vec4 s = uSpots[i];
    float d = length(vPos - s.xy) / s.z;
    heat += s.w * exp(-d * d * 1.6);
    charring += uChar[i] * exp(-d * d * 0.45);
  }
  float n = fxFbm(vec3(vPos * 0.035, uTime * 0.05));
  float cracks = fxFbm(vec3(vPos * 0.12, 3.0));
  heat *= 0.55 + 0.9 * n * (0.6 + 0.8 * cracks);
  float charA = clamp(charring * (0.6 + 0.6 * n), 0.0, 0.85);
  vec3 glow = fxHeatColor(heat * 1.1) * heat * heat * 5.0;
  if (charA < 0.002 && heat < 0.002) discard;
  gl_FragColor = vec4(vec3(0.025, 0.02, 0.017) * charA + glow, charA);
}
`;
