import { PLANET } from '../config.js';

// Apoapsis and periapsis altitudes (above the surface) of the Kepler orbit through the
// given position and velocity. Apoapsis is Infinity on an escape trajectory; periapsis
// may be negative when the orbit intersects the planet.
export function orbitExtremes(pos, vel, mu = PLANET.mu, radius = PLANET.radius) {
  const r = Math.hypot(pos.x, pos.y);
  const v2 = vel.x * vel.x + vel.y * vel.y;
  const energy = v2 / 2 - mu / r;
  const h = pos.x * vel.y - pos.y * vel.x; // specific angular momentum (z component)
  const p = (h * h) / mu; // semi-latus rectum
  const ecc = Math.sqrt(Math.max(0, 1 + (2 * energy * h * h) / (mu * mu)));

  const rPeri = p / (1 + ecc);
  // r_apo + r_peri = 2a; this stays accurate for near-radial (ecc ~ 1) trajectories.
  const rApo = energy < 0 ? -mu / energy - rPeri : Infinity;
  return { apoapsis: rApo - radius, periapsis: rPeri - radius };
}

// Specific orbital energy, used to check that coasting conserves energy.
export function specificEnergy(pos, vel, mu = PLANET.mu) {
  return (vel.x * vel.x + vel.y * vel.y) / 2 - mu / Math.hypot(pos.x, pos.y);
}
