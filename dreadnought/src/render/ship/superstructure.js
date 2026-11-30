import { SHIP } from '../../config.js';
import { HULL_STATIONS, deckHeightAt } from './hull.js';
import { MeshBuilder, block, loft, plateTint, stationAt } from './shapes.js';

// Dorsal structures: the raised spine, the aft citadel with the bridge on its forward
// brow, the port-offset sensor tower, the starboard hangar deck and the deck armour slabs
// separated by dark trenches.

const D = SHIP.deckY;
const [EYE_X, EYE_Y] = SHIP.bridge;
const TOP = SHIP.towerTopY;
const CITADEL_TOP = EYE_Y - 13; // the bridge floor sits just above this
const SLAB = { from: -235, to: 420, pitch: 58, gap: 7, trench: 12 };

// Dorsal spine: base and top half-widths and top height along x.
const sp = (x, base, top, topY) => ({ x, base, top, topY });
export const SPINE = [
  sp(-660, 74, 44, D + 52),
  sp(-300, 66, 38, D + 46),
  sp(120, 56, 30, D + 38),
  sp(380, 40, 18, D + 16),
  sp(470, 16, 6, D - 4),
];
export function spineProfile(s) {
  return [
    [0, s.topY + 4],
    [s.top, s.topY],
    [s.base * 0.8, s.topY - (s.topY - D) * 0.55],
    [s.base, D - 20],
    [0, D - 20],
  ];
}
export const spineTopAt = (x) => stationAt(SPINE, x).topY + 4;
export const spineBaseAt = (x) => stationAt(SPINE, x).base;

// Aft citadel: a long armoured casemate whose glacis falls away in front of the bridge.
export const CITADEL = [
  sp(-700, 196, 130, D + 60),
  sp(-650, 204, 128, CITADEL_TOP - 34),
  sp(-570, 190, 110, CITADEL_TOP - 4),
  sp(-440, 162, 86, CITADEL_TOP),
  sp(EYE_X + 15, 150, 74, CITADEL_TOP - 4),
  sp(-300, 112, 40, D + 50),
  sp(-255, 80, 20, D + 14),
];
export function citadelProfile(s) {
  const rise = s.topY - D;
  return [
    [0, s.topY + 3],
    [s.top, s.topY],
    [s.top + (s.base - s.top) * 0.42, s.topY - rise * 0.4],
    [s.base, D + Math.min(12, rise * 0.2)],
    [s.base, D - 12],
    [0, D - 12],
  ];
}
export const CITADEL_EDGE = { roof: 0, upper: 1, lower: 2, foot: 3 };
export const citadelBaseAt = (x) => (x < CITADEL[0].x || x > CITADEL[CITADEL.length - 1].x ? 0 : stationAt(CITADEL, x).base);

// Bridge: an open-fronted cabin around the camera eye, floor below it, visor roof above.
function addBridge(full, dark) {
  const front = EYE_X + 18;
  const back = EYE_X - 80;
  const floorTop = EYE_Y - 9;
  const roofBottom = TOP - 5;
  const halfWidth = 74;
  const cx = (front + back) / 2;
  block(full, cx, floorTop - 8, 0, front - back, 8, halfWidth * 2, 1, plateTint(0.95), true);
  block(full, cx + 4, roofBottom, 0, front - back + 8, TOP - roofBottom, halfWidth * 2 + 6, 0.98, plateTint(0.95), true);
  block(full, back + 4, floorTop, 0, 8, roofBottom - floorTop, halfWidth * 2, 1, plateTint(0.9));
  for (const side of [1, -1]) block(full, cx, floorTop, side * (halfWidth - 2), front - back, roofBottom - floorTop, 4);
  // Window mullions across the open front, clear of the forward view.
  for (const z of [-66, -46, -26, 26, 46, 66]) block(dark, front - 2, floorTop, z, 2, roofBottom - floorTop, 1.6, 1, plateTint(1, 0));
  // Sill and brow lips that frame the bridge band from outside.
  block(dark, front, floorTop - 3, 0, 3, 3, halfWidth * 2, 1, plateTint(1, 0));
  block(dark, front + 3, roofBottom - 2, 0, 3, 2, halfWidth * 2, 1, plateTint(1, 0));
}

// Port-offset sensor tower and a low starboard hangar deck break the symmetry of the aft.
function addOffsetStructures(full) {
  const tx = -565;
  const tz = -258;
  const base = deckHeightAt(tx, tz) - 4;
  block(full, tx, base, tz, 74, 92, 50, 0.78);
  block(full, tx - 4, base + 92, tz, 54, 52, 36, 0.8);
  block(full, tx - 6, base + 144, tz, 34, TOP - 10 - (base + 144), 24, 0.72);
  block(full, tx + 30, base, tz + 10, 40, 40, 70, 0.7);
  const hx = -520;
  const hz = 262;
  const hb = deckHeightAt(hx, hz) - 3;
  block(full, hx, hb, hz, 190, 34, 64, 0.9);
  block(full, hx - 20, hb + 34, hz - 6, 120, 14, 44, 0.85);
}

// Raised armour slabs in two columns per side; the gaps between them read as trenches.
function addDeckArmour(half, dark, detail) {
  for (let x = SLAB.from; x < SLAB.to; x += SLAB.pitch) {
    const len = SLAB.pitch - SLAB.gap;
    const mid = x + len / 2;
    const s = stationAt(HULL_STATIONS, x + len);
    const edge = (s.cw - s.g) * 0.7 + s.g - 10;
    const inner = spineBaseAt(mid) + 8;
    const split = inner + (edge - inner) * 0.5;
    const columns = [[inner, split - SLAB.trench / 2], [split + SLAB.trench / 2, edge]];
    for (const [z0, z1] of columns) {
      if (z1 - z0 < 18) continue;
      const y0 = deckHeightAt(mid, z1) - 2;
      const h = 7 + ((x * 0.37 + z0) % 6);
      block(half, mid, y0, (z0 + z1) / 2, len, h, z1 - z0, 0.9);
      addSlabGreebles(detail, mid, y0 + h, (z0 + z1) / 2, len * 0.8, (z1 - z0) * 0.8);
    }
    const trenchY = deckHeightAt(mid, split) + 0.3;
    block(dark, mid, trenchY - 1, split, len + SLAB.gap, 1, SLAB.trench, 1, plateTint(1, 0.1));
  }
}

// A few low boxes on each slab top so even the armour carries fine detail.
function addSlabGreebles(detail, cx, y, cz, sx, sz) {
  const seed = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233)) * 43758.5453;
  const count = 2 + (Math.floor(seed) % 4);
  for (let i = 0; i < count; i++) {
    const r1 = (seed * (i + 1) * 0.618) % 1;
    const r2 = (seed * (i + 3) * 0.414) % 1;
    const w = 3 + r1 * 10;
    const d = 3 + r2 * 8;
    block(detail, cx + (r1 - 0.5) * (sx - w), y, cz + (r2 - 0.5) * (sz - d), w, 1 + r2 * 3, d, 0.85, plateTint(0.92));
  }
}

export function buildSuperstructure() {
  const half = new MeshBuilder();
  const darkHalf = new MeshBuilder();
  const detailHalf = new MeshBuilder();
  loft(half, SPINE, spineProfile, { step: 36, plate: 20, skipEdge: (i) => i >= 3 });
  loft(half, CITADEL, citadelProfile, { step: 30, plate: 26, skipEdge: (i) => i >= 4 });
  addDeckArmour(half, darkHalf, detailHalf);
  half.mirrorZ();
  darkHalf.mirrorZ();
  detailHalf.mirrorZ();
  addBridge(half, darkHalf);
  addOffsetStructures(half);
  return { hull: [half.toGeometry()], dark: [darkHalf.toGeometry()], detail: [detailHalf.toGeometry()] };
}
