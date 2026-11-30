// Thin cloud layer at ATMOSPHERE.cloudAltitude: coverage from noise (broken cumulus fields
// inside larger weather systems) and lighting from above or below with a self-shadow hint.
// Requires noiseGlsl, atmosphereGlsl and planetSurfaceGlsl (for plSunOnGround/plSkyAmbient).
export const cloudsGlsl = /* glsl */ `
const float PL_CLOUD_CLEAR = 0.12; // higher = clearer skies
const vec3 PL_CLOUD_ALBEDO = vec3(0.92, 0.93, 0.95);

float plCloudCoverage(vec3 n, float footprint) {
  float weather = plFbm(n * 3.2 + vec3(4.1, 1.7, 8.3), 3.0);
  float cells = plFbm(n * 48.0 + vec3(1.3, 6.1, 2.9), plOctaves(8300.0, footprint, 5.0));
  float cov = cells + 0.75 * weather - PL_CLOUD_CLEAR;
  return smoothstep(0.0, 0.14, cov);
}

// Radiance of the cloud layer at unit position n, seen along viewDir with opacity alpha.
vec3 plCloudRadiance(vec3 n, float alpha, float footprint, bool fromAbove, vec3 viewDir) {
  float muS = dot(n, uPlSunDir);
  vec3 sun = plSunOnGround(PL_CLOUD_ALT, muS);
  vec3 toSun = normalize(uPlSunDir - n * muS + 1e-5);
  float shadow = plCloudCoverage(normalize(n + toSun * 0.004), footprint * 2.0);
  float forward = pow(max(dot(viewDir, uPlSunDir), 0.0), 8.0);
  float light;
  if (fromAbove) {
    light = (0.25 + 0.75 * max(muS, 0.0)) * (1.0 - 0.4 * shadow) + 0.3 * forward;
  } else {
    // Bases are dark where thick, with silver edges when looking toward the sun.
    light = max(muS, 0.0) * (0.12 + 0.55 * (1.0 - alpha)) * (1.0 - 0.3 * shadow)
          + forward * (1.0 - alpha) * 1.2;
  }
  vec3 ambient = plSkyAmbient(muS) * (fromAbove ? 1.5 : 0.9);
  return PL_CLOUD_ALBEDO * (sun * light + ambient);
}
`;
