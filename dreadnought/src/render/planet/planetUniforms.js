import * as THREE from 'three';
import { ATMOSPHERE, PLANET } from '../../config.js';
import { MIE_BETA, MIE_SCALE_HEIGHT, RAYLEIGH_GAIN } from './atmosphereGlsl.js';

// Uniforms shared by every planet shader (backdrop, terrain, launch complex). One object
// per uniform, so a single per-frame update reaches all materials.

const BETA_R = [5.8e-6, 13.5e-6, 33.1e-6].map((b) => b * RAYLEIGH_GAIN);
const BETA_O = [0.65e-6, 1.88e-6, 0.085e-6];
const BETA_M_EXT = MIE_BETA * 1.11;

// JS twin of plChapman, so ground lighting can be normalised to the pad.
function chapman(X, h, cosChi) {
  const c = Math.sqrt(X + h);
  if (cosChi >= 0) return (c / (c * cosChi + 1)) * 2 ** -h;
  const x0 = Math.sqrt(1 - cosChi * cosChi) * (X + h);
  return 2 * Math.sqrt(x0) * 2 ** Math.min(X - x0, 100) - (c / (1 - c * cosChi)) * 2 ** -h;
}

// Inverse sun transmittance at sea level for the pad's sun elevation.
function padTransmittanceInverse(sunDir) {
  const muS = sunDir.dot(new THREE.Vector3(0, 1, 0));
  const hr = ATMOSPHERE.scaleHeight * Math.LN2;
  const hm = MIE_SCALE_HEIGHT * Math.LN2;
  const colR = chapman(PLANET.radius / hr, 0, muS) * ATMOSPHERE.scaleHeight;
  const colM = chapman(PLANET.radius / hm, 0, muS) * MIE_SCALE_HEIGHT;
  const t = BETA_R.map((b, i) => Math.exp(-((b + BETA_O[i]) * colR + BETA_M_EXT * colM)));
  return new THREE.Vector3(1 / t[0], 1 / t[1], 1 / t[2]);
}

export function createPlanetUniforms(sunDir) {
  return {
    uPlSunDir: { value: sunDir.clone() },
    uPlCamAlt: { value: 0 },
    uPlCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uPlPixelAngle: { value: 0.001 },
    uPlSunTPadInv: { value: padTransmittanceInverse(sunDir) },
    uPlPatchRadius: { value: 40000 }, // rim of the terrain patch, metres from the pad
    uPlSiteCosine: { value: 2 }, // cosine of the patch's opaque core around the pad, 2 = hidden
    uPlFillLoss: { value: 0 }, // share of the sky fill light lighting.js has dimmed away
    uPlTime: { value: 0 },
  };
}

const camOffset = new THREE.Vector3();

// Camera altitude and local up, computed in double precision on the CPU.
// Returns the camera's distance from the planet centre.
export function updatePlanetUniforms(uniforms, { camera, env, time }, viewportHeight) {
  camOffset.copy(camera.position).sub(env.planetCenter);
  const radius = camOffset.length();
  uniforms.uPlCamAlt.value = radius - PLANET.radius;
  uniforms.uPlCamUp.value.copy(camOffset).divideScalar(radius);
  uniforms.uPlSunDir.value.copy(env.sunDir);
  uniforms.uPlPixelAngle.value = THREE.MathUtils.degToRad(camera.fov) / camera.zoom / viewportHeight;
  uniforms.uPlTime.value = time;
  return radius;
}
