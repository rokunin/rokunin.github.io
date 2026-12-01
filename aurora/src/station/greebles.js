import * as THREE from 'three';
import { createRandom } from '../core/math.js';
import { MODULES } from './layout.js';
import { box, frameAt, handrail, onHull, revolveX, rod, v3 } from './parts.js';

const { airlock: A, forward: F, main: M, aft: T } = MODULES;
const PI = Math.PI;

// Radius of the hull at axial x (the top line the handrails and boxes sit on).
export function hullRadius(x) {
  if (x < A.x1) return A.r;
  if (x < MODULES.cone1.x1) return A.r + ((x - A.x1) / (MODULES.cone1.x1 - A.x1)) * (F.r - A.r);
  if (x < F.x1) return F.r;
  if (x < M.x0) return F.r + ((x - F.x1) / (M.x0 - F.x1)) * (M.r - F.r);
  if (x < M.x1) return M.r;
  if (x < T.x0) return 1.75 + ((x - M.x1) / (T.x0 - M.x1)) * (T.r - 1.75);
  if (x < T.x1) return T.r;
  const C = MODULES.combat;
  if (x < C.x0) return MODULES.adapter.r;
  if (x < C.x0 + C.coneIn) return 1.0 + ((x - C.x0) / C.coneIn) * (C.r - 1.0);
  if (x < C.x1 - C.coneOut) return C.r;
  return C.r + ((x - (C.x1 - C.coneOut)) / C.coneOut) * (1.3 - C.r);
}

// Small hardware all over the hull: handrails, the docking antenna cluster the robot has
// to jump over, instrument packages in foil, whip antennas, star trackers, floodlights.
export function buildGreebles(batch) {
  const rand = createRandom(101);

  // Handrail lines either side of the top centreline.
  const rails = [[-16.6, -12.3, 0.5], [-10.8, -4.3, 0.6], [-2.2, 6.6, 0.75], [7.5, 9.0, 0.6]];
  for (const [x0, x1, off] of rails) {
    for (const side of [1, -1]) {
      for (let x = x0; x < x1 - 0.5; x += 1.15) {
        const r = hullRadius(x);
        const theta = PI + side * Math.asin(off / r);
        const a = onHull(x, r, theta);
        const b = onHull(x + 0.85, r, theta);
        batch.add('handrail', handrail(a.p, b.p, a.n, 0.065));
      }
    }
  }

  buildIgla(batch, -11.55);

  // Instrument packages on the flanks, wrapped in foil, away from the robot's path.
  const flanks = [[-16.4, -12.6, A.r], [-10.6, -4.6, F.r], [-1.8, 6.4, M.r], [7.6, 8.9, T.r]];
  for (const [x0, x1, r] of flanks) {
    const count = Math.round((x1 - x0) * 1.3);
    for (let i = 0; i < count; i++) {
      const x = x0 + rand() * (x1 - x0);
      const side = rand() < 0.5 ? 1 : -1;
      const theta = PI + side * (0.32 + rand() * 0.42) * PI;
      const { p, n } = onHull(x, r, theta);
      const w = 0.18 + rand() * 0.4;
      const h = 0.08 + rand() * 0.2;
      const d = 0.14 + rand() * 0.3;
      const key = rand() < 0.45 ? 'gold' : rand() < 0.5 ? 'silver' : 'paintGrey';
      batch.add(key, box(w, h, d).translate(0, h / 2, 0), frameAt(p, n, rand() * 0.2));
      if (rand() < 0.4) batch.add('black', box(w * 0.5, 0.02, d * 0.4).translate(0, h + 0.01, 0), frameAt(p, n));
    }
  }

  // Whip antennas.
  for (const [x, u] of [[-15.6, 0.3], [-9.8, 0.72], [-0.6, 0.28], [5.9, 0.7], [8.6, 0.32]]) {
    const r = hullRadius(x);
    const { p, n } = onHull(x, r, u * PI * 2);
    batch.add('darkMetal', rod(p, p.clone().addScaledVector(n, 0.06), 0.03, 8));
    batch.add('aluminum', rod(p, p.clone().addScaledVector(n, 0.9 + rand() * 0.5), 0.006, 4));
  }

  // Star trackers with sunshades.
  for (const [x, u] of [[-8.8, 0.66], [3.4, 0.34]]) {
    const r = hullRadius(x);
    const { p, n } = onHull(x, r, u * PI * 2);
    const m = frameAt(p, n);
    batch.add('gold', box(0.26, 0.16, 0.26).translate(0, 0.08, 0), m);
    batch.add('black', revolveX([[0, 0.07], [0.22, 0.1]], { segments: 16, uv: 'metres' }).rotateZ(PI / 2).translate(0, 0.16, 0), m);
  }
}

// Docking radio antennas ("Igla"): a short boom with cone antennas and a small dish on the
// cone between the airlock and the base block. The robot has to jump over it.
function buildIgla(batch, x) {
  const r = hullRadius(x);
  const base = v3(x, r - 0.02, 0);
  const top = v3(x, r + 0.62, 0);
  batch.add('darkMetal', box(0.25, 0.08, 0.25).translate(0, 0.04, 0), frameAt(base, v3(0, 1, 0)));
  batch.add('aluminum', rod(base, top, 0.03, 8));
  for (const [dx, dz, len] of [[0.25, 0.18, 0.3], [-0.2, -0.22, 0.26], [0.05, -0.3, 0.22]]) {
    const a = v3(x, r + 0.42, 0);
    const b = v3(x + dx, r + 0.52, dz);
    batch.add('aluminum', rod(a, b, 0.012, 5));
    const cone = new THREE.ConeGeometry(0.06, len * 0.5, 12, 1, true).translate(0, len * 0.25, 0);
    batch.add('gold', cone, frameAt(b, v3(dx, 0.5, dz)));
  }
  const dish = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.12, 0.03), new THREE.Vector2(0.2, 0.08)], 20);
  batch.add('paintGrey', dish, frameAt(top, v3(-0.4, 1, 0.3)));
}

// Floodlights and blinking navigation lamps, kept outside the batch so they can change.
export function createLamps(mats) {
  const group = new THREE.Group();
  const navRed = mats.lampRed.clone();
  const navGreen = mats.lampGreen.clone();
  const navWhite = mats.lampWhite.clone();
  const lamp = (mat, x, u, size = 0.05) => {
    const r = hullRadius(x);
    const { p, n } = onHull(x, r, u * PI * 2);
    const housing = new THREE.Mesh(box(size * 2.2, size * 1.2, size * 2.2), mats.darkMetal);
    housing.applyMatrix4(frameAt(p, n));
    const lens = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 8), mat);
    lens.position.copy(p).addScaledVector(n, size * 1.2);
    group.add(housing, lens);
  };
  lamp(navRed, -16.8, 0.75);
  lamp(navGreen, -16.8, 0.25);
  lamp(navWhite, 6.9, 0.5, 0.04);
  lamp(navRed, 22.0, 0.7);
  lamp(navGreen, 22.0, 0.3);
  // Floodlights aimed along the route.
  for (const [x, u] of [[-15.8, 0.43], [-4.4, 0.57], [6.7, 0.42]]) lamp(mats.lampWhite, x, u, 0.07);

  return {
    group,
    update(time) {
      const blink = (period, phase) => ((time + phase) % period < 0.12 ? 1 : 0.04);
      navRed.emissiveIntensity = 8 * blink(1.6, 0);
      navGreen.emissiveIntensity = 7 * blink(1.6, 0.8);
      navWhite.emissiveIntensity = 10 * blink(2.3, 0.3);
    },
  };
}
