import { ATMOSPHERE } from '../config.js';

// Thickness of the band below ATMOSPHERE.height over which the air fades to exactly zero,
// so density has no visible step where the atmosphere ends.
const FADE_BAND = 6_000;

function smoothstep(edge0, edge1, x) {
  const s = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return s * s * (3 - 2 * s);
}

// Air density in kg/m^3 at an altitude above the surface: exponential with the scale
// height, tapered smoothly to 0 at ATMOSPHERE.height and exactly 0 above it.
export function density(altitude) {
  if (altitude >= ATMOSPHERE.height) return 0;
  const h = Math.max(0, altitude);
  const base = ATMOSPHERE.seaLevelDensity * Math.exp(-h / ATMOSPHERE.scaleHeight);
  const fade = 1 - smoothstep(ATMOSPHERE.height - FADE_BAND, ATMOSPHERE.height, h);
  return base * fade;
}
