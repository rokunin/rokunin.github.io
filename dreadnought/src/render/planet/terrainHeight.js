// Height and colour of the launch-site terrain, in pad-local metres (x downrange, z
// starboard). Flat at altitude 0 inside FLAT_RADIUS, rolling hills beyond, a ring of
// mountains further out, and everything back to 0 before the patch dissolves.

export const FLAT_RADIUS = 2500;
const HILLS_FULL = 5000;
export const RELIEF_END = 30000; // heights and colour overrides are gone by here
const RELIEF_FADE = 7000;
const HILL_HEIGHT = 75;
const HILL_SCALE = 2200;
const MOUNTAIN_HEIGHT = 1700;
const MOUNTAIN_SCALE = 7000;
const MOUNTAIN_INNER = [7000, 13000]; // band where the range rises
const SNOW_LINE = 1050;

function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

// Fractal noise in roughly [-1, 1].
function fbm(x, z, octaves) {
  let sum = 0;
  let amp = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += amp * (valueNoise(x, z) * 2 - 1);
    [x, z] = [x * 1.62 - z * 1.18 + 3.1, x * 1.18 + z * 1.62 - 1.7];
    amp *= 0.5;
  }
  return sum;
}

function ridged(x, z, octaves) {
  let sum = 0;
  let amp = 0.5;
  let prev = 1;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(valueNoise(x, z) * 2 - 1);
    n *= n;
    sum += amp * n * prev;
    prev = n;
    [x, z] = [x * 1.62 - z * 1.18 + 5.3, x * 1.18 + z * 1.62 + 2.9];
    amp *= 0.5;
  }
  return sum;
}

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Weight of local relief at distance rho from the pad (0 on the pad and at the patch edge).
function reliefWeight(rho) {
  return smoothstep(FLAT_RADIUS, HILLS_FULL, rho) * (1 - smoothstep(RELIEF_END - RELIEF_FADE, RELIEF_END, rho));
}

// The range is strongest behind the pad and to the north, leaving the downrange sky open.
function mountainMask(x, z, rho) {
  const band = smoothstep(MOUNTAIN_INNER[0], MOUNTAIN_INNER[1], rho);
  const azimuth = Math.atan2(z, x);
  const side = 0.55 + 0.3 * Math.cos(azimuth - 2.2) + 0.5 * fbm(x / 9000 + 7, z / 9000, 2);
  return band * Math.max(0, Math.min(1, side));
}

export function terrainHeight(x, z) {
  const rho = Math.hypot(x, z);
  const w = reliefWeight(rho);
  if (w <= 0) return 0;
  const hills = fbm(x / HILL_SCALE, z / HILL_SCALE, 4) * HILL_HEIGHT;
  const peaks = ridged(x / MOUNTAIN_SCALE + 11, z / MOUNTAIN_SCALE - 4, 5) * mountainMask(x, z, rho);
  return w * (hills + MOUNTAIN_HEIGHT * peaks * peaks * 2.2);
}

// Linear-space override colour for a terrain vertex and how strongly it replaces the
// planet's own albedo there (0 = pure planet colour, so the patch edge matches the backdrop).
export function terrainColour(x, z, height, slope, out) {
  const rho = Math.hypot(x, z);
  const grain = fbm(x / 380, z / 380, 3);
  const rock = smoothstep(0.35, 0.75, slope) + smoothstep(250, 700, height) * 0.8;
  const snow = smoothstep(SNOW_LINE - 120, SNOW_LINE + 150, height + grain * 120) * (1 - smoothstep(0.9, 1.3, slope));
  // Patchwork of dry grass, olive scrub and bare soil.
  const patch = fbm(x / 650 + 3, z / 650 - 8, 3);
  const scrub = smoothstep(0.05, 0.3, patch);
  const soil = smoothstep(-0.1, -0.35, patch);
  let r = 0.2 + 0.05 * grain - 0.1 * scrub + 0.04 * soil;
  let g = 0.165 + 0.035 * grain - 0.055 * scrub + 0.005 * soil;
  let b = 0.095 + 0.02 * grain - 0.045 * scrub + 0.0 * soil;
  const scorched = 1 - smoothstep(1800, 3200, rho);
  r += 0.05 * scorched; g += 0.035 * scorched; b += 0.025 * scorched;
  const rk = Math.min(1, rock);
  r += (0.15 - r) * rk; g += (0.13 - g) * rk; b += (0.115 - b) * rk;
  r += (0.78 - r) * snow; g += (0.8 - g) * snow; b += (0.84 - b) * snow;
  const local = 0.8 * (1 - smoothstep(5000, 24000, rho)) * (0.7 + 0.3 * grain);
  out.r = r; out.g = g; out.b = b;
  out.weight = Math.min(1, Math.max(local, Math.max(rk, snow) * reliefWeight(rho) * 1.3));
  return out;
}
