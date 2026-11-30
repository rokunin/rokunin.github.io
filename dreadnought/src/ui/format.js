import { SPECIAL, UNITS } from './strings.js';

// Pure formatting helpers for instrument readouts. Each returns { value, unit } so the HUD
// can right-align the digits in a fixed-width cell (tabular numerals) next to a stable unit.

const MINUS = '\u2212'; // typographic minus, same width as the digits in most monospace fonts
const KM_THRESHOLD = 10_000; // below this a distance is shown in metres

function signed(text, n) {
  return n < 0 ? MINUS + text : text;
}

// Groups thousands with a thin space: 18400 → "18 400".
export function groupDigits(n) {
  return String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
}

export function formatDistance(m) {
  if (!Number.isFinite(m)) return { value: SPECIAL.none, unit: '' };
  const a = Math.abs(m);
  if (a < KM_THRESHOLD) return { value: signed(groupDigits(a), m), unit: UNITS.m };
  const km = a / 1000;
  const text = km < 1000 ? km.toFixed(1) : groupDigits(km);
  return { value: signed(text, m), unit: UNITS.km };
}

export function formatSpeed(mps, { sign = false } = {}) {
  if (!Number.isFinite(mps)) return { value: SPECIAL.none, unit: '' };
  const a = Math.abs(mps);
  const text = a < 10_000 ? groupDigits(a) : (a / 1000).toFixed(2);
  const unit = a < 10_000 ? UNITS.mps : UNITS.kmps;
  const shown = Math.round(a) === 0 ? text : signed(text, mps);
  return { value: sign && mps > 0.5 ? '+' + shown : shown, unit };
}

export function formatApoapsis(m) {
  if (m === Infinity) return { value: SPECIAL.escape, unit: '' };
  if (!Number.isFinite(m)) return { value: SPECIAL.none, unit: '' };
  if (m < 0) return { value: SPECIAL.suborbital, unit: '' };
  return formatDistance(m);
}

export function formatPeriapsis(m) {
  if (m === -Infinity || m < 0) return { value: SPECIAL.suborbital, unit: '' };
  return formatApoapsis(m);
}

export function formatG(g) {
  if (!Number.isFinite(g)) return { value: SPECIAL.none, unit: '' };
  return { value: g.toFixed(2), unit: UNITS.g };
}

export function formatPressure(pa) {
  if (!Number.isFinite(pa)) return { value: SPECIAL.none, unit: '' };
  if (pa < 1000) return { value: groupDigits(pa), unit: UNITS.pa };
  return { value: (pa / 1000).toFixed(pa < 100_000 ? 1 : 0), unit: UNITS.kpa };
}

export function formatDensity(rho) {
  if (!Number.isFinite(rho)) return { value: SPECIAL.none, unit: '' };
  if (rho <= 0) return { value: '0', unit: UNITS.density };
  if (rho < 0.001) return { value: rho.toExponential(1).replace('e-', 'e' + MINUS), unit: UNITS.density };
  return { value: rho.toFixed(rho >= 0.1 ? 3 : 4), unit: UNITS.density };
}

// Mission clock: "01:14" or "1:02:05".
export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const two = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${two(m)}:${two(s % 60)}`;
}

export function formatDegrees(rad) {
  if (!Number.isFinite(rad)) return SPECIAL.none;
  const d = Math.round((rad * 180) / Math.PI);
  return (d < 0 ? MINUS + Math.abs(d) : String(d)) + UNITS.deg;
}

export function joinValue({ value, unit }) {
  return unit ? `${value} ${unit}` : value;
}
