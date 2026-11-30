// Shared GLSL noise: cheap hashed value noise in 3D plus a few-octave fbm. Used by the
// plume volumes, the particle sprites, the scorch decal and the aero sheath.
export const NOISE_GLSL = /* glsl */ `
float fxHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float fxNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(fxHash(i), fxHash(i + vec3(1, 0, 0)), f.x),
        mix(fxHash(i + vec3(0, 1, 0)), fxHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(fxHash(i + vec3(0, 0, 1)), fxHash(i + vec3(1, 0, 1)), f.x),
        mix(fxHash(i + vec3(0, 1, 1)), fxHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float fxFbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * fxNoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    amp *= 0.5;
  }
  return sum;
}
`;

// Blackbody-ish ramp for glowing material: t in 0..1 goes dull red → orange → yellow-white.
export const HEAT_RAMP_GLSL = /* glsl */ `
vec3 fxHeatColor(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(vec3(0.5, 0.04, 0.0), vec3(1.0, 0.32, 0.04), smoothstep(0.0, 0.45, t));
  c = mix(c, vec3(1.0, 0.72, 0.35), smoothstep(0.45, 0.8, t));
  return mix(c, vec3(1.0, 0.95, 0.88), smoothstep(0.8, 1.0, t));
}
`;
