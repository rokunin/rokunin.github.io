// Hash and value-noise helpers shared by every planet shader. All names carry a `pl`
// prefix so they never collide with three.js shader chunks.
export const noiseGlsl = /* glsl */ `
float plHash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float plHash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Smooth value noise in [0, 1].
float plNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = plHash13(i);
  float n100 = plHash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = plHash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = plHash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = plHash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = plHash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = plHash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = plHash13(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
    mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
    u.z);
}

// Rotation between octaves hides the lattice.
const mat3 PL_OCTAVE_ROT = mat3(0.00, 1.60, 1.20, -1.60, 0.72, -0.96, -1.20, -0.96, 1.28);

// Fractal noise in roughly [-1, 1]. A fractional octave count fades the last octave in,
// so level-of-detail changes with distance never pop.
float plFbm(vec3 p, float octaves) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 10; i++) {
    float w = clamp(octaves - float(i), 0.0, 1.0);
    if (w <= 0.0) break;
    sum += amp * w * (plNoise(p) * 2.0 - 1.0);
    p = PL_OCTAVE_ROT * p + 0.37;
    amp *= 0.5;
  }
  return sum;
}

// Ridged fractal in [0, 1]: sharp crests for mountain ranges.
float plRidged(vec3 p, float octaves) {
  float sum = 0.0;
  float amp = 0.5;
  float prev = 1.0;
  for (int i = 0; i < 8; i++) {
    float w = clamp(octaves - float(i), 0.0, 1.0);
    if (w <= 0.0) break;
    float n = 1.0 - abs(plNoise(p) * 2.0 - 1.0);
    n *= n;
    sum += amp * w * n * prev;
    prev = n;
    p = PL_OCTAVE_ROT * p + 0.91;
    amp *= 0.5;
  }
  return sum;
}

// Per-pixel dither in [0, 1) that hides banding from coarse ray-march steps.
float plDither(vec2 fragCoord) {
  return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
}
`;
