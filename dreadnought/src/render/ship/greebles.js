import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHIP } from '../../config.js';
import { HULL_EDGE, HULL_STATIONS, deckHeightAt, engineBlockHalfAt, engineBlockTopAt, hullProfile } from './hull.js';
import { MeshBuilder, block, createRandom, plateTint, stationAt, surfacePoint } from './shapes.js';
import { SPONSONS, sponsonMount } from './sponsons.js';
import { CITADEL, citadelBaseAt, spineBaseAt, spineTopAt } from './superstructure.js';

// Small-scale detail that sells the size: turrets, deck clutter, masts and dishes,
// the spinal lance between the prongs, and docking bays in the armour belt.

const D = SHIP.deckY;
const K = SHIP.keelY;
const TOP = SHIP.towerTopY;
const SPINE_TURRETS = [-205, -65, 75, 205];
const LANCE = { from: 300, to: 772, y: -5, radius: 15, coilFrom: 380, coilStep: 32 };
export const DOCKING_BAYS = [-460, -180, 60].map((x) => ({ x, length: 74 }));
// Bulkhead frames: raised ribs on the flanks every `pitch` metres, `width` wide.
export const HULL_FRAMES = { origin: 30, pitch: 130, width: 9, depth: 2.5, from: -740, to: 700 };
export const isFrame = (x) => (((x - HULL_FRAMES.origin) % HULL_FRAMES.pitch) + HULL_FRAMES.pitch) % HULL_FRAMES.pitch < HULL_FRAMES.width;
const RIB_EDGES = [HULL_EDGE.flank, HULL_EDGE.upperBelt, HULL_EDGE.belt];
const CLUTTER_COUNT = 1300;
const KEEL_CLUTTER_COUNT = 260;

// One main-battery turret at full size: armoured base ring, sloped house, triple barrels.
function turretGeometry() {
  const b = new MeshBuilder();
  b.addGeometry(new THREE.CylinderGeometry(15, 17, 5, 8).translate(0, 2.5, 0), null, plateTint(0.9));
  block(b, -3, 5, 0, 34, 9, 26, 0.72, plateTint(1));
  block(b, 12, 6, 0, 6, 7, 20, 0.9, plateTint(0.85));
  for (const z of [-6, 0, 6]) {
    const barrel = new THREE.CylinderGeometry(1.1, 1.5, 34, 6).rotateZ(-Math.PI / 2).translate(32, 9.5, z);
    b.addGeometry(barrel, null, plateTint(0.7, 0.05));
  }
  return b.toGeometry();
}

function turretMatrix(x, y, z, yaw, scale) {
  const m = new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(scale, scale, scale));
  return m.setPosition(x, y, z);
}

// Main battery along the spine, broadside turrets on the sponsons, and a
// spray of point-defence mounts along the deck edges and citadel shoulders.
function buildTurrets(materials) {
  const geometry = turretGeometry();
  const main = [];
  for (const x of SPINE_TURRETS) main.push(turretMatrix(x, spineTopAt(x) - 1, 0, 0, 1));
  for (const { x } of SPONSONS) {
    const mount = sponsonMount(x);
    for (const side of [1, -1]) main.push(turretMatrix(mount.x, mount.y, side * mount.z, -side * 0.9, 0.55));
  }
  const pd = [];
  for (let x = -560; x < 440; x += 52) {
    const s = stationAt(HULL_STATIONS, x);
    const y = hullProfile(s)[1][1];
    for (const side of [1, -1]) pd.push(turretMatrix(x + 20, y, side * (s.cw * 0.7 - 4), side * 0.9, 0.16));
  }
  for (const c of CITADEL.slice(1, 5)) {
    for (const side of [1, -1]) pd.push(turretMatrix(c.x, c.topY, side * (c.top - 6), side * 1.2, 0.2));
  }
  return [instanced(geometry, materials.hull, main, true), instanced(geometry, materials.hull, pd, false)];
}

function instanced(geometry, material, matrices, castShadow) {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

// Surface height for deck clutter, or null where clutter would be buried or float.
function clutterBase(x, z) {
  const az = Math.abs(z);
  const s = stationAt(HULL_STATIONS, x);
  if (az < s.g + 4 || az > s.g + (s.cw - s.g) * 0.7 - 4) return null;
  if (x < -600 && az < engineBlockHalfAt(x) * 0.76) return engineBlockTopAt(x);
  if (az < citadelBaseAt(x) + 4) return null;
  if (x < 330 && az < spineBaseAt(x) + 4) return null;
  if (x > -240 && x < 300 && az > spineBaseAt(x) + 6) return null; // armour slabs carry their own
  return deckHeightAt(x, z);
}

// Clusters of small boxes: pipework, vents, hatches and housings.
function addDeckClutter(detail, rand) {
  let placed = 0;
  while (placed < CLUTTER_COUNT) {
    const cx = -780 + rand() * 1560;
    const cz = (rand() - 0.5) * 2 * SHIP.halfBeamStern;
    const n = 3 + Math.floor(rand() * 8);
    for (let i = 0; i < n; i++) {
      const x = cx + (rand() - 0.5) * 30;
      const z = cz + (rand() - 0.5) * 30;
      const y = clutterBase(x, z);
      if (y === null) continue;
      const w = 2 + rand() * rand() * 14;
      const d = 2 + rand() * rand() * 12;
      block(detail, x, y - 0.5, z, w, 1 + rand() * rand() * 6, d, 0.75 + rand() * 0.25, plateTint(0.9 + rand() * 0.15));
      placed++;
    }
  }
}

// Sensor blisters and conduits hanging under the keel, clear of the lift ports.
function addKeelClutter(detail, rand) {
  let placed = 0;
  while (placed < KEEL_CLUTTER_COUNT) {
    const x = -740 + rand() * 1220;
    const s = stationAt(HULL_STATIONS, x);
    const z = (rand() - 0.5) * 2 * (s.kw - 10);
    if (Math.abs(z) < Math.max(30, s.g + 10)) continue;
    if (SHIP.liftEngines.some(({ pos, radius }) => Math.hypot(pos[0] - x, pos[2] - z) < radius * 1.8 + 14)) continue;
    const h = 1 + rand() * rand() * 7;
    block(detail, x, K - h, z, 3 + rand() * 14, h + 0.5, 3 + rand() * 9, 1.2, plateTint(0.85), true);
    placed++;
  }
}

// Antenna masts with crossbars and a few dishes, kept below towerTopY.
function addMasts(dark, rand) {
  const sites = [];
  for (let i = 0; i < 9; i++) sites.push([-640 + rand() * 150, (rand() - 0.5) * 160, TOP - 2 - rand() * 18]);
  sites.push([-566, -258, TOP], [-578, -252, TOP - 6], [-552, -262, TOP - 3]);
  for (const x of [-135, 5, 140]) sites.push([x, 0, spineTopAt(x) + 14 + rand() * 10]);
  for (const [x, z, top] of sites) {
    const base = Math.max(stationAt(CITADEL, x).topY, x < -255 ? 0 : spineTopAt(x)) - 2;
    const foot = Math.abs(z) > 200 ? top - 26 : base;
    block(dark, x, foot, z, 1.6, top - foot, 1.6, 0.6, plateTint(1, 0.1));
    for (let y = foot + 6; y < top - 3; y += 7) block(dark, x, y, z, 7, 0.6, 0.6, 1, plateTint(1, 0.1));
  }
  for (const [x, z] of [[-600, 70], [-520, -60], [-470, 95]]) {
    const y = stationAt(CITADEL, x).topY + 2;
    const dish = new THREE.SphereGeometry(9, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2.6).rotateX(Math.PI / 2.4).translate(x, y + 9, z);
    dark.addGeometry(dish, null, plateTint(1.4, 0.05));
    block(dark, x, y - 2, z, 3, 8, 3, 1, plateTint(1, 0));
  }
}

// Spinal lance in the slot between the prongs, ringed by glowing accelerator coils.
function buildLance(hull) {
  const { from, to, y, radius, coilFrom, coilStep } = LANCE;
  const barrel = new THREE.CylinderGeometry(radius * 0.85, radius, to - from, 8).rotateZ(-Math.PI / 2).translate((from + to) / 2, y, 0);
  hull.addGeometry(barrel, null, plateTint(0.8));
  const coils = [];
  for (let x = coilFrom; x < to - 10; x += coilStep) {
    coils.push(new THREE.TorusGeometry(radius * 1.04, 1.0, 4, 16).rotateY(Math.PI / 2).translate(x, y, 0));
  }
  coils.push(new THREE.CircleGeometry(radius * 0.35, 12).rotateY(Math.PI / 2).translate(to + 0.2, y, 0));
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.35, 1.3) });
  return new THREE.Mesh(mergeGeometries(coils), glow);
}

// Raised bulkhead ribs across the flank faces: the rhythm that gives the side its scale.
function addFlankRibs(hull) {
  const { origin, pitch, width, depth, from, to } = HULL_FRAMES;
  const first = origin + Math.ceil((from - origin) / pitch) * pitch;
  for (let x0 = first; x0 < to; x0 += pitch) {
    const x1 = x0 + width;
    if (DOCKING_BAYS.some((b) => Math.abs(x0 - b.x) < b.length)) continue;
    for (const edge of RIB_EDGES) {
      const a = [surfacePoint(HULL_STATIONS, hullProfile, x0, edge, 0), surfacePoint(HULL_STATIONS, hullProfile, x0, edge, 1)];
      const b = [surfacePoint(HULL_STATIONS, hullProfile, x1, edge, 0), surfacePoint(HULL_STATIONS, hullProfile, x1, edge, 1)];
      const dz = a[1].z - a[0].z;
      const dy = a[1].y - a[0].y;
      const len = Math.hypot(dz, dy);
      const [nz, ny] = [-dy / len, dz / len]; // outward, since profiles run clockwise
      const out = (p, k) => [p.x, p.y + ny * k, p.z + nz * k];
      const inner = [out(a[0], -0.5), out(a[1], -0.5), out(b[1], -0.5), out(b[0], -0.5)];
      const outer = [out(a[0], depth), out(a[1], depth), out(b[1], depth), out(b[0], depth)];
      const mid = out(a[0].clone().lerp(b[1], 0.5), -6);
      const tint = plateTint(0.95);
      hull.quad(outer[0], outer[1], outer[2], outer[3], mid, tint);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        hull.quad(inner[i], inner[j], outer[j], outer[i], mid, tint);
      }
    }
  }
}

// Docking bays: dark recesses in the starboard and port armour belt.
function addDockingBays(dark) {
  for (const { x, length } of DOCKING_BAYS) {
    const corner = (dx, t) => surfacePoint(HULL_STATIONS, hullProfile, x + dx, HULL_EDGE.belt, t);
    const pts = [corner(-length / 2, 0.15), corner(length / 2, 0.15), corner(length / 2, 0.92), corner(-length / 2, 0.92)];
    for (const side of [1, -1]) {
      const q = pts.map((p) => [p.x, p.y, side * (p.z + 0.6)]);
      dark.quad(q[0], q[1], q[2], q[3], [x, q[0][1], 0], plateTint(0.6, 0));
    }
  }
}

export function buildGreebles(materials) {
  const rand = createRandom(97);
  const hull = new MeshBuilder();
  const dark = new MeshBuilder();
  const detail = new MeshBuilder();
  const meshes = buildTurrets(materials);
  addDeckClutter(detail, rand);
  addKeelClutter(detail, rand);
  addMasts(dark, rand);
  addDockingBays(dark);
  addFlankRibs(hull);
  hull.mirrorZ();
  meshes.push(buildLance(hull));
  return { hull: [hull.toGeometry()], dark: [dark.toGeometry()], detail: [detail.toGeometry()], meshes };
}
