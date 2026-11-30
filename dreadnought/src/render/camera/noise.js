// Smooth, deterministic 1D value noise for camera shake. Allocation free.

function hash(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

// Noise in -1..1 with a continuous first derivative; seed selects an independent channel.
export function noise1(t, seed) {
  const s = t + seed * 1013.37;
  const i = Math.floor(s);
  const f = s - i;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  const a = hash(i);
  return a + (hash(i + 1) - a) * u;
}

// Two octaves layered, normalised to roughly -1..1: less regular than a single octave.
export function noise2(t, seed) {
  return (noise1(t, seed) * 0.7 + noise1(t * 2.13, seed + 0.5) * 0.3);
}
