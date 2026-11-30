import { SHIP } from '../../config.js';
import { COLOURS, LAMP } from './meshParts.js';

// The launch cradle and the tall structures around it, in pad-local metres.
// Hull footprint at rest: x in [-800, 800], half beam shrinking from 420 to 60 toward the
// bow. Inside it only the pylons reach 50 m; everything else stays below 40 m.

const PYLON_TOP = 50;
const PYLON_STATIONS = [-700, -350, -50, 300, 600]; // clear of the flame trenches
const GANTRIES = [
  { x: -560, height: 300 },
  { x: -170, height: 270 },
  { x: 220, height: 240 },
  { x: 590, height: 190 },
];
const GANTRY_Z = 612;
const GANTRY_SIZE = 40;
const GANTRY_LEVEL = 24;
const ARM_REACH_Z = 440; // service arms stop just outside the hull's widest beam
const MASTS = [
  [-1300, -780], [-1300, 780], [1300, -780], [1300, 780],
  [-650, -820], [650, -820], [-650, 820], [650, 820], [0, -840], [0, 840],
];
const MAST_HEIGHT = 140;

export function halfBeamAt(x) {
  const t = (x + SHIP.length / 2) / SHIP.length;
  return SHIP.halfBeamStern + (SHIP.halfBeamBow - SHIP.halfBeamStern) * t;
}

// Tapered concrete pylons with steel saddles, cross-tied below 40 m.
export function addCradle(parts) {
  for (const x of PYLON_STATIONS) {
    const reach = halfBeamAt(x) * 0.58;
    const rows = [-reach, reach];
    if (reach > 160) rows.push(0);
    for (const z of rows) {
      parts.box([30, 4, 30], [x, 0, z], COLOURS.concrete);
      parts.box([18, 26, 18], [x, 4, z], COLOURS.concrete);
      parts.box([14, 14, 14], [x, 30, z], COLOURS.paleConcrete);
      parts.box([30, 4, 22], [x, 44, z], COLOURS.signalRed);
      parts.box([36, 2, 12], [x, 48, z], COLOURS.darkSteel);
      parts.lamp([x + 9.5, 20, z], [0.4, 1.2, 1.2], LAMP.amber);
    }
    parts.box([8, 6, reach * 2], [x, 30, 0], COLOURS.steel);
  }
  // Longitudinal spine girders join the stations along the centre line.
  for (let i = 1; i < PYLON_STATIONS.length; i++) {
    const x0 = PYLON_STATIONS[i - 1];
    const x1 = PYLON_STATIONS[i];
    parts.box([x1 - x0, 5, 7], [(x0 + x1) / 2, 31, 0], COLOURS.steel);
  }
}

function addGantry(parts, x, side, height) {
  const zc = side * GANTRY_Z;
  const h = GANTRY_SIZE / 2;
  const corners = [[-h, -h], [h, -h], [h, h], [-h, h]];
  const levels = Math.floor(height / GANTRY_LEVEL);
  parts.box([GANTRY_SIZE + 12, 3, GANTRY_SIZE + 12], [x, 0, zc], COLOURS.concrete);
  parts.box([GANTRY_SIZE - 14, height - 6, GANTRY_SIZE - 14], [x, 0, zc], COLOURS.darkSteel);
  for (let l = 0; l < levels; l++) {
    const y0 = l * GANTRY_LEVEL;
    const y1 = y0 + GANTRY_LEVEL;
    const band = l % 2 ? COLOURS.white : COLOURS.signalRed;
    for (const [cx, cz] of corners) parts.box([3, GANTRY_LEVEL, 3], [x + cx, y0, zc + cz], band);
    parts.box([GANTRY_SIZE, 1.5, GANTRY_SIZE], [x, y1 - 1.5, zc], COLOURS.steel);
    // X-braces on the four faces.
    for (let f = 0; f < 4; f++) {
      const [ax, az] = corners[f];
      const [bx, bz] = corners[(f + 1) % 4];
      parts.beam([x + ax, y0, zc + az], [x + bx, y1, zc + bz], 1.2, COLOURS.steel);
      parts.beam([x + bx, y0, zc + bz], [x + ax, y1, zc + az], 1.2, COLOURS.steel);
    }
    for (let k = 0; k < 4; k++) {
      const lx = x + (k - 1.5) * 9;
      parts.lamp([lx, y1 - 4, zc - side * (h + 0.8)], [2.5, 1.6, 0.3], k % 3 ? LAMP.warm : LAMP.cool);
      parts.lamp([lx, y1 - 4, zc + side * (h + 0.8)], [2.5, 1.6, 0.3], LAMP.warm);
    }
  }
  // Service arms swing toward the hull at three decks.
  for (const y of [height * 0.35, height * 0.55, height * 0.75]) {
    const inner = side * ARM_REACH_Z;
    const len = Math.abs(zc - side * h - inner);
    parts.box([10, 7, len], [x, y, (zc - side * h + inner) / 2], COLOURS.steel);
    parts.box([14, 9, 6], [x, y - 1, inner + side * 3], COLOURS.signalRed);
    parts.lamp([x, y - 1.5, inner - side * 0.4], [6, 1.2, 0.3], LAMP.cool);
  }
  // Crown: hammerhead crane and aviation lights.
  parts.box([GANTRY_SIZE + 8, 6, GANTRY_SIZE + 8], [x, height - 6, zc], COLOURS.signalRed);
  parts.box([12, 5, 110], [x, height, zc - side * 25], COLOURS.white);
  parts.box([6, 22, 6], [x, height, zc], COLOURS.steel);
  parts.lamp([x, height + 23, zc], [2, 2, 2], LAMP.red);
  parts.lamp([x, height + 5.5, zc - side * 80], [1.5, 1.5, 1.5], LAMP.red);
}

export function addGantries(parts) {
  for (const { x, height } of GANTRIES) {
    addGantry(parts, x, 1, height);
    addGantry(parts, x, -1, height * 0.92);
  }
}

// Floodlight masts ringing the apron, their heads aimed at the hull.
export function addMasts(parts) {
  for (const [x, z] of MASTS) {
    parts.box([10, 3, 10], [x, 0, z], COLOURS.concrete);
    parts.box([3, MAST_HEIGHT, 3], [x, 0, z], COLOURS.steel);
    const turn = Math.atan2(-x, -z);
    parts.box([22, 9, 3], [x, MAST_HEIGHT, z], COLOURS.darkSteel, turn);
    for (let i = 0; i < 6; i++) {
      const across = (i % 3 - 1) * 6.5;
      const up = MAST_HEIGHT + 2.5 + Math.floor(i / 3) * 4;
      const px = x + Math.cos(turn) * across + Math.sin(turn) * 2;
      const pz = z - Math.sin(turn) * across + Math.cos(turn) * 2;
      parts.lamp([px, up, pz], [5, 3, 0.5], LAMP.flood, turn);
    }
    parts.lamp([x, MAST_HEIGHT + 10, z], [1.4, 1.4, 1.4], LAMP.red);
  }
}

// Low blast walls along the flame trenches and a deflector behind the stern engines.
export const TRENCH_X = [-500, -200, 150, 450]; // under the lift engine pairs

export function addBlastWorks(parts) {
  for (const x of TRENCH_X) {
    const reach = halfBeamAt(x) * 0.62;
    for (const dx of [-24, 24]) parts.box([4, 7, reach * 2], [x + dx, 0, 0], COLOURS.paleConcrete);
  }
  parts.box([30, 26, 760], [-1060, 0, 0], COLOURS.concrete);
  parts.box([12, 34, 680], [-1052, 0, 0], COLOURS.rust);
}
