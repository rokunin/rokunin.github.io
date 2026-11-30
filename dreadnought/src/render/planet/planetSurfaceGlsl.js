import { SUN_IRRADIANCE } from './atmosphereGlsl.js';

// Procedural planet surface: continents, oceans, biomes, mountains, ice, and how the
// ground is lit (sun through the atmosphere, sky ambient, ocean glint, night-side cities).
// Shared by the backdrop and by the terrain mesh, so the mesh fades into identical colours.
// Requires noiseGlsl and atmosphereGlsl.
export const planetSurfaceGlsl = /* glsl */ `
const vec3 PL_PAD_DIR = vec3(0.0, 1.0, 0.0);
const float PL_SEA_LEVEL = 0.03;

struct PlSurface { vec3 albedo; float water; float mountain; float range; float ridge; float land; float cold; };

// 1 around the launch site (~40 km), fading out by ~120 km: guarantees steppe there.
float plPadMask(vec3 n) { return smoothstep(0.955, 0.995, dot(n, PL_PAD_DIR)); }

// Octaves that still resolve features no smaller than two pixels.
float plOctaves(float cellSize, float footprint, float maxOct) {
  return clamp(log2(cellSize / (2.0 * footprint)), 1.0, maxOct);
}

float plElevation(vec3 n, float footprint, float pad) {
  float e = plFbm(n * 1.6 + vec3(3.1, 7.7, 1.3), plOctaves(250000.0, footprint, 7.0));
  return e + 0.3 * pad - PL_SEA_LEVEL;
}

float plMountain(vec3 n, float footprint) {
  return plRidged(n * 14.0 + vec3(5.3, 2.2, 9.1), plOctaves(28000.0, footprint, 6.0));
}

PlSurface plSurface(vec3 n, float footprint) {
  PlSurface s;
  float pad = plPadMask(n);
  float e = plElevation(n, footprint, pad);
  float detail = plFbm(n * 100.0 + vec3(7.1, 3.3, 5.9), plOctaves(4000.0, footprint, 6.0));
  float lat = abs(n.z);
  float moist = plFbm(n * 2.6 + vec3(1.9, 4.4, 8.8), 6.0) + 0.16;
  moist -= 0.3 * smoothstep(0.2, 0.45, lat) * (1.0 - smoothstep(0.55, 0.75, lat)); // dry belts
  moist = mix(moist, -0.06, pad) + 0.12 * detail;

  s.range = smoothstep(0.03, 0.28, e) * (1.0 - pad);
  s.ridge = plMountain(n, footprint);
  s.mountain = s.ridge * s.range;
  s.cold = smoothstep(0.74, 0.84, lat + 0.06 * detail);
  s.land = step(0.0, e);
  s.water = 1.0 - s.land;

  vec3 desert = vec3(0.34, 0.24, 0.14);
  vec3 steppe = vec3(0.20, 0.165, 0.095);
  vec3 grass = vec3(0.075, 0.10, 0.04);
  vec3 forest = vec3(0.03, 0.055, 0.025);
  vec3 rock = vec3(0.15, 0.13, 0.11);
  vec3 snow = vec3(0.75, 0.78, 0.82);
  vec3 land = mix(desert, steppe, smoothstep(-0.3, -0.14, moist));
  land = mix(land, grass, smoothstep(-0.02, 0.12, moist));
  land = mix(land, forest, smoothstep(0.12, 0.28, moist));
  float hue = plFbm(n * 37.0 + vec3(2.3, 8.1, 0.7), plOctaves(10800.0, footprint, 4.0));
  land = mix(land, land * vec3(0.62, 0.78, 0.55), smoothstep(0.0, 0.35, hue)); // scrub and fields
  land *= 1.0 + 0.3 * detail;
  land = mix(land, rock, smoothstep(0.22, 0.5, s.mountain));
  land = mix(land, vec3(0.45, 0.38, 0.27), (1.0 - smoothstep(0.0, 0.004, e))); // beaches
  float snowLine = smoothstep(0.55, 0.72, s.mountain + 0.1 * detail);
  land = mix(land, snow, max(snowLine, s.cold));

  vec3 sea = mix(vec3(0.012, 0.05, 0.06), vec3(0.004, 0.012, 0.03), smoothstep(0.0, 0.09, -e));
  sea = mix(sea, vec3(0.6, 0.65, 0.72), s.cold * (1.0 - smoothstep(0.0, 0.06, -e + 0.05 * detail)));
  s.albedo = mix(sea, land, s.land);
  return s;
}

// Sun irradiance on the ground, normalised so it equals the DirectionalLight at the pad.
vec3 plSunOnGround(float h, float muS) {
  return PL_SUN_COLOR * (${SUN_IRRADIANCE.toFixed(2)} / PL_PI) * plSunTransmittance(h, muS) * uPlSunTPadInv;
}

vec3 plSkyAmbient(float muS) { return PL_SKY_AMBIENT * smoothstep(-0.15, 0.35, muS); }

// Radiance leaving the analytic ground toward the camera (before aerial perspective).
vec3 plShadeSurface(vec3 n, vec3 viewDir, float footprint) {
  PlSurface s = plSurface(n, footprint);
  float muS = dot(n, uPlSunDir);
  vec3 sun = plSunOnGround(0.0, muS);

  // Relief: crests facing the sun brighten, lee slopes darken.
  float relief = 1.0;
  if (s.mountain > 0.02) {
    vec3 tangent = normalize(uPlSunDir - n * muS + 1e-5);
    float ahead = plMountain(normalize(n + tangent * 0.0015), footprint);
    relief = clamp(1.0 + (ahead - s.ridge) * s.range * 14.0, 0.35, 1.8);
  }
  vec3 col = s.albedo * (sun * max(muS, 0.0) * relief + plSkyAmbient(muS));

  // Ocean glint (normalised Blinn-Phong with Schlick Fresnel).
  if (s.water > 0.5 && muS > 0.0) {
    vec3 hv = normalize(uPlSunDir - viewDir);
    float spec = pow(max(dot(n, hv), 0.0), 220.0) * 9.1;
    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(-viewDir, hv), 0.0), 5.0);
    col += sun * spec * fres * (1.0 - s.cold);
  }

  // City lights on the night side: sparse towns in habitable regions. Below a pixel the
  // points blend into their average glow, so distant views do not shimmer.
  float night = 1.0 - smoothstep(-0.12, 0.02, muS);
  if (night > 0.0 && s.land > 0.5) {
    float region = smoothstep(0.15, 0.5, plFbm(n * 9.0 + 2.7, 3.0));
    float towns = smoothstep(0.1, 0.4, plFbm(n * 120.0 + 1.3, 2.0));
    float points = smoothstep(0.72, 0.9, plNoise(n * 1400.0));
    float sharp = 1.0 - smoothstep(150.0, 600.0, footprint);
    float lit = mix(0.05, points, sharp) * towns * region;
    float habitable = (1.0 - smoothstep(0.1, 0.3, s.mountain)) * (1.0 - s.cold);
    col += vec3(1.0, 0.58, 0.25) * 0.9 * night * lit * habitable;
  }
  return col;
}
`;
