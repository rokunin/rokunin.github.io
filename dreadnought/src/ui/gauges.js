import { FLIGHT } from '../config.js';
import { clamp01, el, setText, svg } from './dom.js';
import { formatDegrees } from './format.js';

// Gauges that show COMMANDED vs ACTUAL as two separate marks. The gap between them is the
// spool lag of a 1.6 km hull, so the marks move every frame (transforms only) while the
// numeric readouts are refreshed at text rate.

const TICKS = [0.25, 0.5, 0.75];
const FIGURE_SPACE = '\u2007'; // a space as wide as a digit

// Readout under a gauge: actual value bright, commanded value dim with the command glyph.
function createValuePair(parent) {
  const root = el('div', 'gauge-value', parent);
  const actual = el('span', 'gauge-act', root);
  const cmd = el('span', 'gauge-cmdval', root);
  return {
    set(actualText, cmdText) {
      setText(actual, actualText);
      setText(cmd, cmdText);
    },
  };
}

// Vertical throttle gauge, 0..1. A "rider" is a full-height box whose top edge carries
// the mark, so translateY in % of its own height maps directly onto the track.
export function createThrottleGauge(parent, label) {
  const root = el('div', 'gauge', parent);
  const track = el('div', 'gauge-track', root);
  for (const t of TICKS) el('div', 'gauge-tick', track).style.bottom = `${t * 100}%`;
  const fill = el('div', 'gauge-fill', track);
  const actual = el('div', 'gauge-rider gauge-actual', track);
  el('i', '', actual);
  const cmd = el('div', 'gauge-rider gauge-cmd', track);
  el('i', '', cmd);
  el('div', 'gauge-label', root, label);
  const value = createValuePair(root);

  return {
    // Called every frame.
    moveMarks(cmdValue, actualValue) {
      const a = clamp01(actualValue);
      fill.style.transform = `scaleY(${a.toFixed(4)})`;
      actual.style.transform = `translateY(${((1 - a) * 100).toFixed(3)}%)`;
      cmd.style.transform = `translateY(${((1 - clamp01(cmdValue)) * 100).toFixed(3)}%)`;
    },
    // Called at text rate.
    refreshText(cmdValue, actualValue) {
      const pct = (v) => String(Math.round(clamp01(v) * 100)).padStart(3, FIGURE_SPACE);
      value.set(pct(actualValue), pct(cmdValue));
    },
  };
}

// Pitch dial: a quarter-plus arc from pitchMin to pitchMax, horizon drawn as a line.
// The solid needle is the hull's actual pitch; the open bracket on the rim is the command.
const DIAL = { cx: 14, cy: 72, r: 66 };
const DIAL_TICKS_DEG = [0, 30, 60, 90];

function dialPoint(deg, radius) {
  const a = (deg * Math.PI) / 180;
  return [DIAL.cx + radius * Math.cos(a), DIAL.cy - radius * Math.sin(a)];
}

function buildDialFace(face) {
  const minDeg = (FLIGHT.pitchMin * 180) / Math.PI;
  const maxDeg = (FLIGHT.pitchMax * 180) / Math.PI;
  const [x0, y0] = dialPoint(minDeg, DIAL.r);
  const [x1, y1] = dialPoint(maxDeg, DIAL.r);
  const large = maxDeg - minDeg > 180 ? 1 : 0;
  svg('path', { d: `M${x0} ${y0} A${DIAL.r} ${DIAL.r} 0 ${large} 0 ${x1} ${y1}`, class: 'dial-arc' }, face);
  const [hx, hy] = dialPoint(0, DIAL.r + 6);
  svg('line', { x1: DIAL.cx, y1: DIAL.cy, x2: hx, y2: hy, class: 'dial-horizon' }, face);
  for (const deg of DIAL_TICKS_DEG) {
    const [ax, ay] = dialPoint(deg, DIAL.r - 5);
    const [bx, by] = dialPoint(deg, DIAL.r);
    svg('line', { x1: ax, y1: ay, x2: bx, y2: by, class: 'dial-tick' }, face);
    const [tx, ty] = dialPoint(deg, DIAL.r - 13);
    svg('text', { x: tx, y: ty + 3, class: 'dial-num' }, face).textContent = String(deg);
  }
}

export function createPitchGauge(parent, label) {
  const root = el('div', 'gauge gauge-pitch', parent);
  const face = svg('svg', { viewBox: '0 0 100 100', class: 'dial' }, root);
  buildDialFace(face);
  const pivot = svg('g', { transform: `translate(${DIAL.cx} ${DIAL.cy})` }, face);
  const needle = svg('line', { x1: 0, y1: 0, x2: DIAL.r - 2, y2: 0, class: 'dial-needle' }, pivot);
  const cmd = svg('path', {
    d: `M${DIAL.r - 6} -3 L${DIAL.r + 2} 0 L${DIAL.r - 6} 3`,
    class: 'dial-cmd',
  }, pivot);
  svg('circle', { cx: 0, cy: 0, r: 2, class: 'dial-hub' }, pivot);
  el('div', 'gauge-label', root, label);
  const value = createValuePair(root);

  const rotation = (rad) => `rotate(${(-(Number.isFinite(rad) ? rad : 0) * 180) / Math.PI}deg)`;

  return {
    moveMarks(cmdRad, actualRad) {
      needle.style.transform = rotation(actualRad);
      cmd.style.transform = rotation(cmdRad);
    },
    refreshText(cmdRad, actualRad) {
      const pad = (s) => s.padStart(4, FIGURE_SPACE);
      value.set(pad(formatDegrees(actualRad)), pad(formatDegrees(cmdRad)));
    },
  };
}
