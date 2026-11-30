import { ATMOSPHERE, PHASE } from '../config.js';
import { el, setClass, setText } from './dom.js';
import {
  formatApoapsis, formatClock, formatDensity, formatDistance, formatG, formatPeriapsis,
  formatPressure, formatSpeed,
} from './format.js';
import { periapsisSafe } from './hints.js';
import { CAMERA_NAMES, LABELS, SPECIAL } from './strings.js';

// Numeric readouts: flight panel (left), orbit panel (right) and the status line (top).
// Built once; refresh() runs at text rate and writes only changed strings.

const G_WARN = 3; // felt acceleration above this is shown in amber
const Q_WARN = 25_000; // Pa; dynamic pressure above this is shown in amber
const DEFAULT_CAMERA = 'chase';

function createRow(panel, label) {
  const row = el('div', 'row', panel);
  el('span', 'row-label', row, label);
  const value = el('span', 'row-value', row);
  const unit = el('span', 'row-unit', row);
  return {
    row,
    set({ value: v, unit: u }) {
      setText(value, v);
      setText(unit, u);
    },
  };
}

function createPanel(parent, className, title) {
  const panel = el('div', `panel ${className}`, parent);
  el('div', 'panel-title', panel, title);
  return panel;
}

function flyingPhase(phase) {
  return phase === PHASE.LIFTOFF || phase === PHASE.ASCENT || phase === PHASE.SPACE;
}

export function createInstruments(parent) {
  const flight = createPanel(parent, 'panel-flight', LABELS.flightGroup);
  const rows = {
    altitude: createRow(flight, LABELS.altitude),
    speed: createRow(flight, LABELS.speed),
    vSpeed: createRow(flight, LABELS.vSpeed),
    hSpeed: createRow(flight, LABELS.hSpeed),
    gLoad: createRow(flight, LABELS.gLoad),
  };
  el('div', 'panel-title panel-subtitle', flight, LABELS.airGroup);
  rows.q = createRow(flight, LABELS.q);
  rows.density = createRow(flight, LABELS.density);

  const orbit = createPanel(parent, 'panel-orbit', LABELS.orbitGroup);
  rows.apoapsis = createRow(orbit, LABELS.apoapsis);
  rows.periapsis = createRow(orbit, LABELS.periapsis);
  const safeBadge = el('span', 'safe-badge', rows.periapsis.row, SPECIAL.safeMark);

  const status = el('div', 'status', parent);
  const clock = el('span', 'status-clock', status);
  const warp = el('span', 'status-chip', status);
  const camera = el('span', 'status-chip', status);

  return {
    refresh(state, frame) {
      rows.altitude.set(formatDistance(state.altitude));
      rows.speed.set(formatSpeed(state.speed));
      rows.vSpeed.set(formatSpeed(state.vSpeed, { sign: true }));
      rows.hSpeed.set(formatSpeed(state.hSpeed));
      rows.gLoad.set(formatG(state.gLoad));
      rows.q.set(formatPressure(state.q));
      rows.density.set(formatDensity(state.density));
      rows.apoapsis.set(formatApoapsis(state.apoapsis));
      rows.periapsis.set(formatPeriapsis(state.periapsis));

      const safe = periapsisSafe(state);
      setClass(rows.periapsis.row, 'is-safe', safe);
      setClass(safeBadge, 'is-on', safe);
      const apoLow = flyingPhase(state.phase) && state.vSpeed < 0 && state.apoapsis < ATMOSPHERE.height;
      setClass(rows.apoapsis.row, 'is-warn', apoLow);
      setClass(rows.gLoad.row, 'is-warn', state.gLoad > G_WARN);
      setClass(rows.q.row, 'is-warn', state.q > Q_WARN);

      setText(clock, `${LABELS.time}${formatClock(state.t)}`);
      const warpOn = frame.timeWarp > 1;
      setText(warp, warpOn ? `${LABELS.warp} ×${frame.timeWarp}` : '');
      setClass(warp, 'is-on', warpOn);
      const camOn = frame.cameraMode && frame.cameraMode !== DEFAULT_CAMERA;
      setText(camera, camOn ? `${LABELS.camera} ${CAMERA_NAMES[frame.cameraMode] ?? frame.cameraMode}` : '');
      setClass(camera, 'is-on', !!camOn);
    },
  };
}
