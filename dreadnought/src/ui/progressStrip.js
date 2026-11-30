import { ATMOSPHERE, ORBIT } from '../config.js';
import { el, setClass } from './dom.js';
import { STRIP } from './strings.js';

// Ascent progress strip on the right edge: ground → cloud deck → edge of atmosphere →
// safe orbit, with the ship marker and apoapsis / periapsis ticks. The altitude scale is
// piecewise linear so the low, eventful part of the climb gets room.

const TOP_ALTITUDE = ORBIT.safePeriapsis * 1.5;
// [altitude, position 0..1 along the strip]
const SCALE = [
  [0, 0],
  [ATMOSPHERE.cloudAltitude, 0.2],
  [ATMOSPHERE.height, 0.68],
  [ORBIT.safePeriapsis, 0.82],
  [TOP_ALTITUDE, 1],
];
const OFF_SCALE_TOP = 1.02; // markers above the scale sit just past its end
const OFF_SCALE_BOTTOM = -0.02;

export function altitudeToStrip(alt) {
  if (alt === Infinity || alt > TOP_ALTITUDE) return OFF_SCALE_TOP;
  if (!Number.isFinite(alt) || alt < 0) return OFF_SCALE_BOTTOM;
  for (let i = 1; i < SCALE.length; i++) {
    const [a1, p1] = SCALE[i];
    if (alt <= a1) {
      const [a0, p0] = SCALE[i - 1];
      return p0 + ((alt - a0) / (a1 - a0)) * (p1 - p0);
    }
  }
  return 1;
}

const LANDMARKS = [
  { alt: 0, label: STRIP.ground, cls: 'lm-ground' },
  { alt: ATMOSPHERE.cloudAltitude, label: STRIP.cloud, cls: 'lm-cloud' },
  { alt: ATMOSPHERE.height, label: STRIP.edge, cls: 'lm-edge' },
  { alt: ORBIT.safePeriapsis, label: STRIP.orbit, cls: 'lm-orbit' },
];

// A rider spans the full strip height; translateY in % of itself moves its top edge.
function rider(parent, cls, label) {
  const node = el('div', `strip-rider ${cls}`, parent);
  const mark = el('i', '', node);
  if (label) el('b', '', mark, label);
  return node;
}

function place(node, frac) {
  const y = (1 - frac) * 100;
  if (node.__y === undefined || Math.abs(node.__y - y) > 0.01) {
    node.__y = y;
    node.style.transform = `translateY(${y.toFixed(3)}%)`;
  }
}

export function createProgressStrip(parent) {
  const root = el('div', 'strip', parent);
  const track = el('div', 'strip-track', root);
  const band = el('div', 'strip-band', track); // atmosphere zone, fades upward
  band.style.height = `${altitudeToStrip(ATMOSPHERE.height) * 100}%`;
  const safeZone = el('div', 'strip-safe', track);
  safeZone.style.bottom = `${altitudeToStrip(ORBIT.safePeriapsis) * 100}%`;

  for (const { alt, label, cls } of LANDMARKS) {
    const mark = el('div', `strip-landmark ${cls}`, track);
    mark.style.bottom = `${altitudeToStrip(alt) * 100}%`;
    el('span', 'strip-landmark-label', mark, label);
  }
  const climb = el('div', 'strip-climb', track); // filled line from ground to the ship
  const peri = rider(track, 'strip-peri', STRIP.peri);
  const apo = rider(track, 'strip-apo', STRIP.apo);
  const ship = rider(track, 'strip-ship');

  return {
    // Called every frame; only transforms change.
    update(state) {
      const shipFrac = altitudeToStrip(state.altitude);
      place(ship, shipFrac);
      climb.style.transform = `scaleY(${Math.max(0, Math.min(1, shipFrac)).toFixed(4)})`;
      place(apo, altitudeToStrip(state.apoapsis));
      place(peri, altitudeToStrip(state.periapsis));
      setClass(apo, 'is-hidden', !(state.apoapsis > 0));
      setClass(peri, 'is-hidden', !(state.periapsis > 0));
    },
  };
}
