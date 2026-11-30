import * as THREE from 'three';
import { SHIP } from '../../config.js';
import { MeshBuilder, PORT_SEGMENTS, block, loft, plateTint, stationAt } from './shapes.js';

// Main hull: an armoured wedge whose bow splits into twin prongs around a spinal lance,
// a flat keel plate pierced by the lift-engine ports, a ventral keel strake, and a massive
// stern engine block framed by armoured ribs.

const K = SHIP.keelY;
const D = SHIP.deckY;
export const STERN_FACE_X = -770; // armoured stern bulkhead; the main bells stand proud of it to x = -800
export const KEEL_FLAT_END = 500; // forward of this the keel rakes up into the prongs
const KEEL_STRAKE = { from: -720, to: 470, depth: 10, halfWidth: 22 };
const ENGINE_SHELF_TOP = D + 46;

// Hull stations, stern to bow. cw: half-beam at the armour belt, kw: keel half-width,
// ky: keel height, dy: deck-edge height, crown: centreline deck height, g: half-gap of the fork.
const st = (x, cw, kw, ky, dy, crown, g) => ({ x, cw, kw, ky, dy, crown, g });
export const HULL_STATIONS = [
  st(STERN_FACE_X, 398, 300, K, D - 2, D + 6, 0),
  st(-640, SHIP.halfBeamStern, 292, K, D, D + 8, 0),
  st(-420, 405, 268, K, D, D + 8, 0),
  st(-150, 350, 232, K, D, D + 6, 0),
  st(150, 272, 176, K, D - 5, D + 2, 0),
  st(380, 200, 130, K, D - 12, D - 5, 0),
  st(KEEL_FLAT_END, 166, 112, K, D - 18, D - 12, 0),
  st(560, 150, 100, K + 6, D - 22, D - 16, 10),
  st(680, 112, 80, K + 20, D - 32, D - 28, 28),
  st(SHIP.length / 2, SHIP.halfBeamBow, 48, K + 42, D - 50, D - 46, 34),
];

// Starboard half cross-section, [z, y] points. Edges: 0 deck, 1 deck-edge slope,
// 2 upper flank, 3 armour belt, 4 lower flank, 5 keel, 6 inner wall (fork only).
export function hullProfile(s) {
  const span = s.dy - s.ky;
  const w = (f) => s.g + (s.cw - s.g) * f;
  return [
    [s.g, s.crown],
    [w(0.7), s.dy],
    [w(0.9), s.ky + span * 0.8],
    [s.cw, s.ky + span * 0.56],
    [s.cw, s.ky + span * 0.34],
    [s.kw, s.ky],
    [s.g, s.ky],
  ];
}
export const HULL_EDGE = { deck: 0, slope: 1, flank: 2, belt: 3, lower: 4, keel: 5 };

// Deck height at (x, z), following the crowned deck out to the deck edge.
export function deckHeightAt(x, z) {
  const s = stationAt(HULL_STATIONS, x);
  const [centre, edge] = hullProfile(s);
  const t = THREE.MathUtils.clamp((Math.abs(z) - centre[0]) / (edge[0] - centre[0]), 0, 1);
  return centre[1] + (edge[1] - centre[1]) * t;
}

// Stern engine block: wider and taller than the hull it caps.
const eb = (x, half, bottom, top) => ({ x, half, bottom, top });
export const ENGINE_BLOCK = [
  eb(STERN_FACE_X, 404, K - 4, D + 50),
  eb(-730, SHIP.halfBeamStern, K - 6, D + 58),
  eb(-660, 414, K - 4, D + 50),
  eb(-600, 392, K, D + 8),
];
function engineBlockProfile(s) {
  return [
    [0, s.top],
    [s.half * 0.78, s.top],
    [s.half, s.top - 40],
    [s.half, s.bottom + 30],
    [s.half * 0.86, s.bottom],
    [0, s.bottom],
  ];
}
export const engineBlockTopAt = (x) => stationAt(ENGINE_BLOCK, x).top;
export const engineBlockHalfAt = (x) => stationAt(ENGINE_BLOCK, x).half;

function addHullLoft(half) {
  loft(half, HULL_STATIONS, hullProfile, {
    step: 32,
    plate: 30,
    capStart: false, // hidden inside the engine block's stern face
    capEnd: true,
    // The keel plate replaces the flat keel; the inner wall only exists where the bow forks.
    skipEdge: (i, x0, x1) =>
      (i === HULL_EDGE.keel && x1 <= KEEL_FLAT_END) ||
      (i === 6 && stationAt(HULL_STATIONS, x0).g === 0 && stationAt(HULL_STATIONS, x1).g === 0),
  });
}

function circlePath(cx, cz, r, path) {
  for (let i = 0; i < PORT_SEGMENTS; i++) {
    const a = (i / PORT_SEGMENTS) * Math.PI * 2;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    i ? path.lineTo(x, z) : path.moveTo(x, z);
  }
  return path;
}

// Flat keel at exactly keelY, with a round opening for every lift-engine port.
function addKeelPlate(full) {
  const flat = HULL_STATIONS.filter((s) => s.x <= KEEL_FLAT_END);
  const shape = new THREE.Shape();
  flat.forEach((s, i) => (i ? shape.lineTo(s.x, s.kw) : shape.moveTo(s.x, s.kw)));
  [...flat].reverse().forEach((s) => shape.lineTo(s.x, -s.kw));
  for (const { pos, radius } of SHIP.liftEngines) shape.holes.push(circlePath(pos[0], pos[2], radius, new THREE.Path()));
  const toKeel = new THREE.Matrix4().makeTranslation(0, K, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  full.addGeometry(new THREE.ShapeGeometry(shape), toKeel, plateTint(0.82, 0));
}

// Ventral strake running down the centreline between the port rows.
function addKeelStrake(full) {
  const { from, to, depth, halfWidth } = KEEL_STRAKE;
  const step = 60;
  for (let x = from; x < to; x += step) {
    const len = Math.min(step, to - x) - 2;
    block(full, x + len / 2, K - depth, 0, len, depth, halfWidth * 1.4, 1.45, plateTint(0.8), true);
  }
}

// Armoured ribs and shelves around the bells, giving the stern face its recessed engine bay.
function addSternFrame(full) {
  const depth = -800 - STERN_FACE_X;
  const cx = STERN_FACE_X + depth / 2;
  const sx = Math.abs(depth);
  const ribH = ENGINE_SHELF_TOP - (K - 4);
  for (const z of [96, 246, 394]) {
    for (const side of [1, -1]) block(full, cx, K - 4, z * side, sx, ribH, z > 300 ? 22 : 14, 1, plateTint(0.9));
  }
  block(full, cx - 2, ENGINE_SHELF_TOP - 16, 0, sx + 4, 18, 820, 1, plateTint(0.9), true);
  for (const side of [1, -1]) {
    block(full, cx, K - 4, 171 * side, sx, 12, 136, 1, plateTint(0.9), true);
    block(full, cx, K - 4, 320 * side, sx, 12, 132, 1, plateTint(0.9), true);
  }
}

export function buildHull() {
  const half = new MeshBuilder();
  addHullLoft(half);
  loft(half, ENGINE_BLOCK, engineBlockProfile, { step: 30, plate: 34, skipEdge: (i) => i === 5 });
  half.mirrorZ();
  const full = half;
  addKeelPlate(full);
  addKeelStrake(full);
  addSternFrame(full);
  return { hull: [full.toGeometry()] };
}
