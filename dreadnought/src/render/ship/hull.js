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
export const FORK_APEX_X = 300; // the bow splits into twin prongs forward of this
const KEEL_STRAKE = { from: -720, to: FORK_APEX_X - 10, depth: 10, halfWidth: 22 };
const RIB_TOP = D + 40;
const COLLAR = { depth: 16, radius: 1.22, segments: 16 }; // armoured housing round each main bell

// Hull stations, stern to bow. cw: half-beam at the armour belt, kw: keel half-width,
// ky: keel height, dy: deck-edge height, crown: centreline deck height, g: half-gap of the
// fork, tr: depth of the flank trench.
const st = (x, cw, kw, ky, dy, crown, g, tr) => ({ x, cw, kw, ky, dy, crown, g, tr });
export const HULL_STATIONS = [
  st(STERN_FACE_X, 398, 300, K, D - 2, D + 6, 0, 12),
  st(-640, SHIP.halfBeamStern, 292, K, D, D + 8, 0, 12),
  st(-420, 405, 268, K, D, D + 8, 0, 12),
  st(-150, 350, 232, K, D, D + 6, 0, 11),
  st(150, 282, 186, K, D - 5, D + 2, 0, 10),
  st(FORK_APEX_X, 252, 162, K, D - 10, D - 4, 0, 9),
  st(400, 228, 142, K, D - 13, D - 8, 22, 8),
  st(KEEL_FLAT_END, 202, 126, K, D - 18, D - 13, 38, 7),
  st(560, 186, 116, K + 6, D - 22, D - 17, 42, 6),
  st(680, 150, 100, K + 20, D - 32, D - 28, 46, 5),
  st(760, 108, 82, K + 38, D - 48, D - 44, 46, 3),
  st(SHIP.length / 2, SHIP.halfBeamBow, 50, K + 62, D - 70, D - 66, 42, 1),
];

// Starboard half cross-section, [z, y] points running clockwise seen from the bow: deck,
// sloped deck edge, upper flank, upper belt, a recessed trench, the main belt, lower flank,
// keel and (where the bow forks) the inner wall.
export function hullProfile(s) {
  const span = s.dy - s.ky;
  const w = (f) => s.g + (s.cw - s.g) * f;
  const y = (f) => s.ky + span * f;
  return [
    [s.g, s.crown],
    [w(0.7), s.dy],
    [w(0.9), y(0.8)],
    [s.cw, y(0.64)],
    [s.cw, y(0.56)],
    [s.cw - s.tr, y(0.54)],
    [s.cw - s.tr, y(0.45)],
    [s.cw - 2, y(0.43)],
    [s.cw - 2, y(0.3)],
    [s.kw, s.ky],
    [s.g, s.ky],
  ];
}
export const HULL_EDGE = { deck: 0, slope: 1, flank: 2, upperBelt: 3, trenchRoof: 4, trench: 5, trenchFloor: 6, belt: 7, lower: 8, keel: 9, inner: 10 };
// Per-face albedo so the big facets read as separate armour courses, the trench as a shadow line.
const EDGE_SHADE = [1, 0.9, 1.05, 0.82, 0.45, 0.4, 0.45, 0.95, 0.85, 0.8, 0.7];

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
    shade: (i) => EDGE_SHADE[i] ?? 1,
    // The keel plate replaces the flat keel; the inner wall only exists where the bow forks.
    skipEdge: (i, x0, x1) =>
      (i === HULL_EDGE.keel && x1 <= KEEL_FLAT_END) ||
      (i === HULL_EDGE.inner && stationAt(HULL_STATIONS, x0).g === 0 && stationAt(HULL_STATIONS, x1).g === 0),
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

// Flat keel at exactly keelY, notched by the fork and pierced by every lift-engine port.
function addKeelPlate(full) {
  const flat = HULL_STATIONS.filter((s) => s.x <= KEEL_FLAT_END);
  const forked = flat.filter((s) => s.x >= FORK_APEX_X);
  const outline = [
    ...flat.map((s) => [s.x, s.kw]),
    ...[...forked].reverse().map((s) => [s.x, s.g]),
    ...forked.slice(1).map((s) => [s.x, -s.g]),
    ...[...flat].reverse().map((s) => [s.x, -s.kw]),
  ];
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)));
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

// Armoured ribs between the bells and a heavy collar round each one, so the engines sit
// in a deep, framed bay instead of on a flat wall.
function addSternFrame(full) {
  const depth = STERN_FACE_X + 800;
  const cx = STERN_FACE_X - depth / 2;
  for (const z of [96, 246, 394]) {
    for (const side of [1, -1]) block(full, cx, K - 4, z * side, depth, RIB_TOP - K + 4, z > 300 ? 22 : 14, 0.75, plateTint(0.9));
  }
  const toStern = new THREE.Matrix4().makeRotationZ(Math.PI / 2); // cylinder axis +Y → -X
  const faceAft = new THREE.Matrix4().makeRotationY(-Math.PI / 2);
  for (const { pos, radius } of SHIP.mainEngines) {
    const r = radius * COLLAR.radius;
    const x = STERN_FACE_X - COLLAR.depth / 2;
    const shell = new THREE.CylinderGeometry(r, r * 1.06, COLLAR.depth, COLLAR.segments, 1, true);
    full.addGeometry(shell, new THREE.Matrix4().makeTranslation(x, pos[1], pos[2]).multiply(toStern), plateTint(0.85));
    const lip = new THREE.RingGeometry(radius * 0.88, r, COLLAR.segments);
    full.addGeometry(lip, new THREE.Matrix4().makeTranslation(STERN_FACE_X - COLLAR.depth, pos[1], pos[2]).multiply(faceAft), plateTint(0.75));
  }
}

export function buildHull() {
  const half = new MeshBuilder();
  addHullLoft(half);
  loft(half, ENGINE_BLOCK, engineBlockProfile, { step: 30, plate: 34, skipEdge: (i) => i === 5 });
  half.mirrorZ();
  addKeelPlate(half);
  addKeelStrake(half);
  addSternFrame(half);
  return { hull: [half.toGeometry()] };
}
