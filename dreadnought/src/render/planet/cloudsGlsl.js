// Thin cloud layer at ATMOSPHERE.cloudAltitude: coverage from noise (broken cumulus fields
// inside larger weather systems) and lighting from above or below with a self-shadow hint.
// Requires noiseGlsl, atmosphereGlsl and planetSurfaceGlsl (for plSunOnGround/plSkyAmbient).
export const cloudsGlsl = /* glsl */ `
const float PL_CLOUD_CLEAR = 0.16; // higher = clearer skies
const vec3 PL_CLOUD_ALBEDO = vec3(0.92, 0.93, 0.95);

// Domain warp for the weather systems (fronts, swirls, clear zones). It varies slowly, so
// one evaluation serves both the coverage and its self-shadow sample.
vec3 plCloudWarp(vec3 n) {
  vec3 q = n * 2.2;
  return vec3(plFbm(q + 1.7, 3.0), plFbm(q + 9.2, 3.0), plFbm(q + 4.4, 3.0));
}

float plCloudCoverage(vec3 n, vec3 warp, float footprint) {
  float weather = plFbm(n * 2.8 + warp * 0.9, 4.0);
  // Cumulus fields inside them, down to the pixel footprint.
  float cells = plFbm(n * 30.0 + warp * 2.0, clamp(log2(13300.0 / (1.2 * footprint)), 1.0, 7.0));
  // Broken cumulus over the launch site, so the ascent always punches through a deck.
  float site = smoothstep(0.97, 0.995, dot(n, PL_PAD_DIR)) * 0.3;
  float cov = 1.4 * weather + 0.75 * cells + site - PL_CLOUD_CLEAR;
  return smoothstep(0.0, 0.2, cov);
}

// Opacity along a view ray: a grazing ray crosses more of the deck, so it reads thicker.
float plCloudAlpha(vec3 n, vec3 warp, float footprint, vec3 viewDir) {
  float cover = plCloudCoverage(n, warp, footprint);
  float path = clamp(0.3 / max(abs(dot(viewDir, n)), 1e-3), 1.0, 5.0);
  return 1.0 - pow(1.0 - cover * 0.995, path);
}

// Radiance of the cloud layer at unit position n, seen along viewDir with opacity alpha.
vec3 plCloudRadiance(vec3 n, vec3 warp, float alpha, float footprint, bool fromAbove, vec3 viewDir) {
  float muS = dot(n, uPlSunDir);
  vec3 sun = plSunOnGround(PL_CLOUD_ALT, muS);
  vec3 toSun = normalize(uPlSunDir - n * muS + 1e-5);
  float shadow = plCloudCoverage(normalize(n + toSun * 0.004), warp, footprint * 3.0);
  float forward = pow(max(dot(viewDir, uPlSunDir), 0.0), 8.0);
  float light;
  if (fromAbove) {
    light = (0.2 + 0.6 * max(muS, 0.0)) * (1.0 - 0.45 * shadow) + 0.25 * forward;
  } else {
    // Bases are dark where thick, with silver edges when looking toward the sun.
    light = max(muS, 0.0) * (0.12 + 0.55 * (1.0 - alpha)) * (1.0 - 0.3 * shadow)
          + forward * (1.0 - alpha) * 1.2;
  }
  vec3 ambient = plSkyAmbient(muS) * (fromAbove ? 1.5 : 0.9);
  return PL_CLOUD_ALBEDO * (sun * light + ambient);
}
`;
