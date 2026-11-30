import * as THREE from 'three';
import { SHIP } from '../../config.js';
import { NOISE_GLSL } from './noiseGlsl.js';
import { RENDER_ORDER } from './renderOrder.js';

// Max-Q: a thin sheath hugging the hull that shows vapour/compression streaks flowing past
// and a faint glow on the faces that meet the oncoming air. It fades in with dynamic
// pressure and out as the air thins. One additive draw call, attached to the ship group.
const Q_START = 8_000; // Pa: first wisps
const Q_FULL = 40_000; // Pa: full effect
const SHEATH_GROW = 1.14; // sheath size relative to the hull envelope
const MID_Y = (SHIP.deckY + SHIP.keelY) / 2;
const HALF_HEIGHT = ((SHIP.deckY - SHIP.keelY) / 2) * 1.5;

export function createAeroFx(shipGroup) {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 48, 64, true).rotateZ(-Math.PI / 2); // axis along +X
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLevel: { value: 0 },
      uWind: { value: new THREE.Vector3(1, 0, 0) }, // ship frame: direction the air comes from
      uHalfLen: { value: SHIP.length / 2 },
      uBeam: { value: new THREE.Vector2(SHIP.halfBeamStern, SHIP.halfBeamBow).multiplyScalar(SHEATH_GROW) },
      uMid: { value: new THREE.Vector2(MID_Y, HALF_HEIGHT * SHEATH_GROW) },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = RENDER_ORDER.aero;
  shipGroup.add(mesh);
  const vel = new THREE.Vector3();

  return {
    update(fxTime, state, env) {
      const qLevel = THREE.MathUtils.smoothstep(state.q, Q_START, Q_FULL);
      const level = qLevel * THREE.MathUtils.smoothstep(env.air, 0.02, 0.35);
      material.uniforms.uLevel.value = level;
      material.uniforms.uTime.value = fxTime;
      mesh.visible = level > 0.003;
      if (!mesh.visible || state.speed < 1) return;
      // Velocity in the ship frame: rotate the sim vector by -heading.
      const c = Math.cos(-state.heading);
      const s = Math.sin(-state.heading);
      vel.set(state.vel.x * c - state.vel.y * s, state.vel.x * s + state.vel.y * c, 0).normalize();
      material.uniforms.uWind.value.copy(vel);
    },
  };
}

const VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uHalfLen;
uniform vec2 uBeam, uMid;
varying vec3 vShip;
varying vec3 vNormalShip;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  float s = position.x + 0.5; // 0 stern .. 1 bow
  float halfWidth = mix(uBeam.x, uBeam.y, s);
  float tip = sqrt(clamp((1.0 - s) / 0.07, 0.0, 1.0)); // close the sheath to a point at the bow
  vec3 p = vec3(position.x * 2.0 * uHalfLen * 1.04, uMid.x + position.y * uMid.y * tip, position.z * halfWidth * tip);
  vec3 n = normalize(vec3(0.15, position.y / uMid.y, position.z / max(halfWidth, 1.0)));
  vShip = p;
  vNormalShip = n;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vViewPos = mv.xyz;
  vNormalV = normalize(normalMatrix * n);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uTime, uLevel, uHalfLen;
uniform vec3 uWind;
varying vec3 vShip;
varying vec3 vNormalShip;
varying vec3 vNormalV;
varying vec3 vViewPos;
${NOISE_GLSL}
void main() {
  #include <logdepthbuf_fragment>
  float facing = max(0.0, dot(normalize(vNormalShip), uWind));
  float ndv = abs(dot(normalize(vNormalV), normalize(-vViewPos)));
  float rim = pow(1.0 - ndv, 2.0);

  // Streaks: noise stretched along the airflow and swept downstream.
  float along = dot(vShip, uWind);
  vec3 across = vShip - along * uWind;
  float streak = fxFbm(across * 0.035 + uWind * ((along + uTime * 420.0) * 0.0025));
  streak = pow(clamp(streak * 1.8 - 0.5, 0.0, 1.0), 3.0);

  float bow = smoothstep(-0.2, 1.0, along / uHalfLen); // strongest at the leading end
  vec3 vapour = vec3(0.85, 0.92, 1.0) * streak * (0.1 + 1.4 * rim) * (0.2 + bow) * 0.8;
  vec3 compression = vec3(1.0, 0.5, 0.3) * pow(facing, 4.0) * (0.3 + bow) * (0.3 + rim) * 0.35;
  gl_FragColor = vec4((vapour + compression) * uLevel, 1.0);
}
`;
