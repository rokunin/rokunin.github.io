import * as THREE from 'three';
import { SHIP } from '../../config.js';
import { ENGINE_BLOCK, HULL_EDGE, HULL_STATIONS, hullProfile } from './hull.js';
import { DOCKING_BAYS, isFrame } from './greebles.js';
import { createRandom, surfacePoint } from './shapes.js';
import { SPONSONS } from './sponsons.js';
import { CITADEL, CITADEL_EDGE, citadelProfile } from './superstructure.js';

// Thousands of small lit windows in broken rows along the hull, citadel and engine block:
// one InstancedMesh of emissive quads, each oriented flat on the facet it sits on.

const WIN = { width: 2.6, height: 1.3, pitch: 5.2, lift: 0.35 };
const WARM = new THREE.Color(1.0, 0.74, 0.46);
const COOL = new THREE.Color(0.68, 0.84, 1.0);
const NIGHT_LEVEL = 2.6; // in vacuum the windows bloom
const DAY_LEVEL = 0.06; // in daylight the panes read as dark glass

const evenRows = (n, lo = 0.1, hi = 0.9) => Array.from({ length: n }, (_, i) => lo + ((hi - lo) * i) / Math.max(1, n - 1));
const inBay = (x) => DOCKING_BAYS.some((b) => Math.abs(x - b.x) < b.length / 2 + 6);
const inSponson = (x) => SPONSONS.some((s) => Math.abs(x - s.x) < s.length / 2 + 2);

const engineBlockProfile = (s) => [[s.half, s.top - 40], [s.half, s.bottom + 30]];

// Window bands: a lofted surface, one of its edges, an x range and the rows across it.
const BANDS = [
  { stations: HULL_STATIONS, profile: hullProfile, edge: HULL_EDGE.slope, from: -720, to: 520, rows: [0.5], centreY: -5 },
  { stations: HULL_STATIONS, profile: hullProfile, edge: HULL_EDGE.flank, from: -745, to: 600, rows: evenRows(3, 0.2, 0.8), centreY: -5 },
  { stations: HULL_STATIONS, profile: hullProfile, edge: HULL_EDGE.trench, from: -745, to: 700, rows: [0.3, 0.7], centreY: -5, skip: inSponson, dense: true },
  { stations: HULL_STATIONS, profile: hullProfile, edge: HULL_EDGE.belt, from: -745, to: 640, rows: evenRows(2, 0.35, 0.75), centreY: -5, skip: inBay },
  { stations: HULL_STATIONS, profile: hullProfile, edge: HULL_EDGE.lower, from: -700, to: 480, rows: [0.3, 0.6], centreY: -5 },
  { stations: CITADEL, profile: citadelProfile, edge: CITADEL_EDGE.upper, from: -690, to: -300, rows: evenRows(6), centreY: SHIP.deckY },
  { stations: CITADEL, profile: citadelProfile, edge: CITADEL_EDGE.lower, from: -690, to: -262, rows: evenRows(10, 0.08, 0.92), centreY: SHIP.deckY },
  { stations: ENGINE_BLOCK, profile: engineBlockProfile, edge: 0, from: -765, to: -610, rows: evenRows(6), centreY: 0 },
];

const p = new THREE.Vector3();
const along = new THREE.Vector3();
const across = new THREE.Vector3();
const normal = new THREE.Vector3();
const up = new THREE.Vector3();
const scale = new THREE.Vector3();

// Places one window on the band surface at (x, t), mirrored to port when side is -1.
function windowMatrix(band, x, t, side, widthScale) {
  p.copy(surfacePoint(band.stations, band.profile, x, band.edge, t));
  along.copy(surfacePoint(band.stations, band.profile, x + 1, band.edge, t)).sub(p);
  across.copy(surfacePoint(band.stations, band.profile, x, band.edge, Math.min(t + 0.02, 1))).sub(p);
  if (t + 0.02 > 1) across.negate();
  normal.crossVectors(along, across).normalize();
  if (normal.y * (p.y - band.centreY) + normal.z * p.z < 0) normal.negate();
  p.z *= side;
  along.z *= side;
  normal.z *= side;
  along.normalize();
  up.crossVectors(normal, along);
  p.addScaledVector(normal, WIN.lift);
  scale.set(WIN.width * widthScale, WIN.height, 1);
  return new THREE.Matrix4().makeBasis(along, up, normal).scale(scale).setPosition(p);
}

// Lit runs of windows broken by dark stretches, single dark rooms and bulkhead frames.
function placeBand(band, rand, out) {
  for (const t of band.rows) {
    for (const side of [1, -1]) {
      let run = 0;
      let lit = true;
      let wide = 1;
      for (let x = band.from; x <= band.to; x += WIN.pitch) {
        if (run-- <= 0) {
          lit = !lit || band.dense || rand() < 0.25;
          run = lit ? 4 + Math.floor(rand() * 16) : 1 + Math.floor(rand() * 5);
          wide = rand() < 0.15 ? 1.8 : 1;
        }
        const framed = isFrame(x) || isFrame(x + WIN.width);
        if (!lit || framed || band.skip?.(x) || rand() < (band.dense ? 0.04 : 0.12)) continue;
        out.push({ matrix: windowMatrix(band, x, t, side, wide), warm: rand() < 0.78, level: 0.6 + rand() * 0.8 });
      }
    }
  }
}

// Lit back wall of the bridge, seen through its open front from outside.
function placeBridgeGlow(out) {
  const [ex, ey] = SHIP.bridge;
  const wallX = ex - 72 + 0.3;
  const toForward = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  for (const y of [ey - 4, ey, ey + 4]) {
    for (let z = -64; z <= 64; z += 4) {
      const m = toForward.clone().scale(new THREE.Vector3(3, 2.4, 1)).setPosition(wallX, y, z);
      out.push({ matrix: m, warm: false, level: 0.5 });
    }
  }
}

export function createWindows() {
  const rand = createRandom(4242);
  const placed = [];
  for (const band of BANDS) placeBand(band, rand, placed);
  placeBridgeGlow(placed);

  const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, placed.length);
  const c = new THREE.Color();
  placed.forEach(({ matrix, warm, level }, i) => {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, c.copy(warm ? WARM : COOL).multiplyScalar(level));
  });
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.computeBoundingSphere();

  return {
    mesh,
    count: placed.length,
    update({ env }) {
      material.color.setScalar(NIGHT_LEVEL + (DAY_LEVEL - NIGHT_LEVEL) * env.air);
    },
  };
}
