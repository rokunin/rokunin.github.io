import * as THREE from 'three';
import { NOISE_GLSL } from './noiseGlsl.js';

// Shared exhaust-plume shader. A plume is an open shell around the exhaust axis (+Y of the
// geometry, in nozzle-radius units; the instance matrix scales by the nozzle radius and
// points +Y along the exhaust). The fragment estimates how far the eye ray runs through
// the volume from the view/normal angle, which gives a soft volumetric look from one shell.
// Each instance carries `aGround`: distance to the ground along the axis, in nozzle radii.
// Past that point the shell is folded flat onto the ground as a splash.

const SHOCK_SPACING = 2.6; // nozzle radii between Mach diamonds at sea level
const SPLASH_REACH = 16; // how far the splash fans out over the ground, nozzle radii

export function createPlumeGeometry() {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 40, 120, true);
  geometry.translate(0, 0.5, 0); // axis runs 0..1 from the nozzle exit
  return geometry;
}

// layer: { lengthScale, radiusScale, brightness, core (0 envelope | 1 core) }
export function createPlumeMaterial(layer) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 0 },
      uAir: { value: 1 },
      uLength: { value: 30 }, // full-throttle plume length in sea-level air, nozzle radii
      uLengthScale: { value: layer.lengthScale },
      uRadiusScale: { value: layer.radiusScale },
      uBrightness: { value: layer.brightness },
      uCore: { value: layer.core },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

const SHARED = /* glsl */ `
uniform float uTime, uThrottle, uAir, uLength, uLengthScale, uRadiusScale, uBrightness, uCore;
varying float vAxial;   // distance from the nozzle along the axis, nozzle radii
varying float vSplash;  // distance travelled across the ground after impact
varying float vLen;
varying float vSeed;
varying vec3 vLocal;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vAxisV;    // exhaust axis in view space
const float SHOCK_SPACING = ${SHOCK_SPACING.toFixed(2)};
`;

const VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aGround;
${SHARED}

float plumeLength() {
  float stretch = mix(1.8, 1.0, uAir); // thin air: longer, fainter
  return uLength * uLengthScale * stretch * (0.3 + 0.7 * uThrottle);
}

// Radius of the shell at axial distance y. Dense air keeps the jet nearly collimated
// with pinches at each shock cell; vacuum lets it fan out wide.
float plumeRadius(float y, float len) {
  float spread = mix(0.6, 0.045, uAir);
  float r = 1.0 + spread * y;
  float cell = fract(y / SHOCK_SPACING);
  r *= 1.0 - 0.14 * uAir * uCore * (1.0 - abs(cell * 2.0 - 1.0));
  float taper = mix(1.0 - pow(clamp(y / len, 0.0, 1.0), 1.4), 1.0, 1.0 - uCore);
  return r * uRadiusScale * max(taper, 0.06);
}

void main() {
  float len = plumeLength();
  float y = position.y * len;
  float splash = max(0.0, y - aGround);
  y = min(y, aGround);
  float r = plumeRadius(y, len);
  float dr = (plumeRadius(y + 0.05, len) - r) / 0.05;
  vec2 dir = normalize(position.xz);
  vec3 local = vec3(dir.x * r, y, dir.y * r);
  vec3 normal = normalize(vec3(dir.x, -dr, dir.y));
  if (splash > 0.0) {
    local.xz += dir * SPLASH_REACH_C * (1.0 - exp(-splash / 9.0));
    local.y -= 0.03 * splash; // hug the ground just past the impact plane
    normal = vec3(0.0, -1.0, 0.0);
  }
  vAxial = y;
  vSplash = splash;
  vLen = len;
  vSeed = float(gl_InstanceID) * 7.31;
  vLocal = local;
  mat4 model = modelMatrix * instanceMatrix;
  vec4 mv = viewMatrix * model * vec4(local, 1.0);
  vViewPos = mv.xyz;
  vNormalV = normalize(mat3(viewMatrix) * mat3(model) * normal);
  vAxisV = normalize(mat3(viewMatrix) * mat3(model) * vec3(0.0, 1.0, 0.0));
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`.replace('SPLASH_REACH_C', SPLASH_REACH.toFixed(1));

const FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${SHARED}
${NOISE_GLSL}

vec3 plumeColor(float s, float rFrac) {
  vec3 hot = vec3(1.0, 0.93, 0.82);
  vec3 orange = vec3(1.0, 0.42, 0.1);
  vec3 red = vec3(0.7, 0.13, 0.03);
  vec3 airCol = mix(hot, orange, smoothstep(0.0, 0.35 + 0.5 * uCore, s + rFrac * (1.0 - uCore) * 0.6));
  airCol = mix(airCol, red, smoothstep(0.45, 1.0, s) * (1.0 - uCore));
  vec3 vacCol = mix(vec3(0.85, 0.9, 1.0), vec3(0.35, 0.5, 1.0), smoothstep(0.0, 0.4, s));
  return mix(vacCol, airCol, smoothstep(0.0, 0.6, uAir));
}

void main() {
  #include <logdepthbuf_fragment>
  float s = clamp(vAxial / vLen, 0.0, 1.0);
  float ndv = abs(dot(normalize(vNormalV), normalize(-vViewPos)));
  float rFrac = sqrt(1.0 - ndv * ndv); // projected distance from the axis, 0..1

  // Turbulence advected downstream; it grows with distance from the nozzle.
  vec3 np = vec3(vLocal.x * 0.45, vLocal.y * 0.16 - uTime * 7.0, vLocal.z * 0.45) + vSeed;
  float turb = fxFbm(np);
  float turbAmt = mix(0.25, 0.85, s) * (1.0 - 0.6 * uCore);

  float radial = exp(-rFrac * rFrac * mix(2.2, 4.0, uCore)) * smoothstep(0.0, 0.35, ndv);
  float axial = pow(1.0 - s, mix(1.6, 2.6, uCore)) * smoothstep(0.0, 0.6, vAxial);
  float density = radial * axial * mix(1.0, turb * 2.0, turbAmt);

  // Mach diamonds: bright knots on the axis at each shock cell, sea level only.
  float cell = fract(vAxial / SHOCK_SPACING + 0.5) - 0.5;
  float knot = exp(-pow(cell * SHOCK_SPACING / 0.45, 2.0)) * exp(-rFrac * rFrac * 9.0);
  knot *= exp(-vAxial / (SHOCK_SPACING * 4.5)) * step(SHOCK_SPACING * 0.5, vAxial);
  density += knot * 1.6 * uAir * uCore;

  // Splash over the ground: a flat burning skirt that fades as it spreads.
  if (vSplash > 0.0) {
    float sp = exp(-vSplash / 7.0) * (0.6 + 0.8 * fxFbm(vLocal * 0.35 + vec3(0.0, uTime * 3.0, 0.0)));
    density = sp * (1.0 - s * 0.5) * mix(1.0, 0.25, uCore);
  }

  float flicker = 0.9 + 0.1 * sin(uTime * 53.0 + vSeed) + 0.08 * sin(uTime * 31.0 + vSeed * 1.7);
  float vacuumFade = mix(0.22, 1.0, uAir);
  // Seen straight down the axis every shell stacks up; hold it back so the stern view stays readable.
  float endOn = abs(dot(vAxisV, normalize(vViewPos)));
  density *= mix(1.0, 0.35, endOn * endOn);
  vec3 col = plumeColor(s, rFrac) * density * uBrightness * uThrottle * flicker * vacuumFade;
  gl_FragColor = vec4(col, 1.0);
}
`;
