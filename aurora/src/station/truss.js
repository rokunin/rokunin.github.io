import * as THREE from 'three';
import { ARRAY, DAMAGE, MODULES, RADIATOR, TRUSS } from './layout.js';
import { box, handrail, revolveX, rod, tube, v3 } from './parts.js';

// Solar array trusses (SB-2 to starboard, carrying the robot's walkway, and SB-1 mirrored
// to port), the rotary drives, the array wings, and the radiator panel.
export function buildTruss(batch) {
  for (const side of [1, -1]) {
    const z = (v) => v * side;
    const x = TRUSS.x;
    const h = TRUSS.half - 0.03;
    // Longerons, battens and diagonals.
    const corners = [[-h, -h], [h, -h], [h, h], [-h, h]];
    for (const [cx, cy] of corners) batch.add('frame', rod(v3(x + cx, cy, z(TRUSS.z0)), v3(x + cx, cy, z(TRUSS.z1)), 0.024, 8));
    const bay = 0.7;
    for (let zz = TRUSS.z0 + 0.1; zz <= TRUSS.z1; zz += bay) {
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = corners[i];
        const [bx, by] = corners[(i + 1) % 4];
        batch.add('frame', rod(v3(x + ax, ay, z(zz)), v3(x + bx, by, z(zz)), 0.016, 6));
        if (zz + bay <= TRUSS.z1) batch.add('frame', rod(v3(x + ax, ay, z(zz)), v3(x + bx, by, z(zz + bay)), 0.011, 5));
      }
    }
    // Root fitting on the hull and the rotary drive at the tip.
    batch.add('darkMetal', box(0.8, 0.8, 0.35), new THREE.Matrix4().makeTranslation(x, 0, z(TRUSS.z0 + 0.12)));
    const drive = revolveX([[-0.32, 0.0], [-0.32, 0.34], [0.32, 0.34], [0.32, 0.0]], { segments: 32, uv: 'metres' });
    drive.rotateY(Math.PI / 2);
    batch.add('gold', drive, new THREE.Matrix4().makeTranslation(x, 0, z(TRUSS.z1 + 0.05)));
    batch.add('aluminum', rod(v3(x, 0, z(TRUSS.z1 + 0.35)), v3(x, 0, z(ARRAY.z1)), 0.045, 10));
    buildWing(batch, x, side);
  }

  // Walkway plate along the top of the starboard truss (the robot walks on its top face).
  const walkLen = TRUSS.z1 - TRUSS.z0 - 0.5;
  batch.add('darkMetal', box(0.5, 0.02, walkLen), new THREE.Matrix4().makeTranslation(TRUSS.x, TRUSS.topY - 0.01, TRUSS.z0 + 0.4 + walkLen / 2));
  for (let zz = TRUSS.z0 + 0.6; zz < TRUSS.z1 - 0.2; zz += 1.4) {
    batch.add('handrail', handrail(v3(TRUSS.x - 0.27, TRUSS.topY, zz), v3(TRUSS.x - 0.27, TRUSS.topY, zz + 0.9), v3(-0.3, 1, 0), 0.06));
  }
  // Power cable to the array, broken at the damage site (the gap is the damage's job).
  const cableX = DAMAGE.cable[0];
  const cy = DAMAGE.cable[1];
  const gap = [DAMAGE.cable[2] - 0.2, DAMAGE.cable[2] + 0.24];
  batch.add('cableOrange', tube([v3(cableX - 0.2, 0.1, TRUSS.z0 + 0.1), v3(cableX, cy, TRUSS.z0 + 0.8), v3(cableX, cy, gap[0])], 0.022, { segments: 40 }));
  batch.add('cableOrange', tube([v3(cableX, cy, gap[1]), v3(cableX, cy, TRUSS.z1 - 0.3), v3(cableX, 0.1, TRUSS.z1)], 0.022, { segments: 30 }));
  for (let zz = TRUSS.z0 + 1; zz < TRUSS.z1; zz += 0.7) {
    if (Math.abs(zz - DAMAGE.cable[2]) < 0.45) continue;
    batch.add('black', box(0.03, 0.06, 0.04), new THREE.Matrix4().makeTranslation(cableX - 0.02, cy, zz));
  }
  buildRadiator(batch);
}

// One array wing: two cell blankets either side of the mast, framed in aluminium,
// tilted toward the sun.
function buildWing(batch, x, side) {
  const tilt = new THREE.Matrix4().makeRotationZ(ARRAY.tilt);
  const place = (geo, tx, tz) => {
    geo.applyMatrix4(new THREE.Matrix4().makeTranslation(tx, 0, tz));
    geo.applyMatrix4(tilt);
    geo.translate(x, 0, 0);
    return geo;
  };
  const sections = 6;
  const len = (ARRAY.z1 - ARRAY.z0) / sections;
  const half = ARRAY.width / 2;
  for (let i = 0; i < sections; i++) {
    const zc = (ARRAY.z0 + len * (i + 0.5)) * side;
    for (const s of [-1, 1]) {
      const cx = s * (half / 2 + 0.06);
      const front = new THREE.PlaneGeometry(half - 0.1, len - 0.06).rotateX(-Math.PI / 2);
      front.attributes.uv.array.forEach((_, k, arr) => {
        arr[k] *= k % 2 ? (len - 0.06) : (half - 0.1);
      });
      batch.add('solar', place(front, cx, zc));
      const back = new THREE.PlaneGeometry(half - 0.1, len - 0.06).rotateX(Math.PI / 2);
      batch.add('solarBack', place(back.translate(0, -0.004, 0), cx, zc));
      batch.add('aluminum', place(box(half - 0.06, 0.025, 0.03), cx, zc + (len / 2 - 0.02) * side));
    }
  }
  for (const s of [-1, 1]) batch.add('aluminum', place(box(0.03, 0.03, ARRAY.z1 - ARRAY.z0), s * (half + 0.06), ((ARRAY.z0 + ARRAY.z1) / 2) * side));
}

function buildRadiator(batch) {
  const R = RADIATOR;
  const w = R.x1 - R.x0;
  const d = R.z1 - R.z0;
  const c = new THREE.Matrix4().makeTranslation((R.x0 + R.x1) / 2, R.y, (R.z0 + R.z1) / 2);
  batch.add('radiator', box(w, R.thick, d), c);
  for (const s of [-1, 1]) {
    batch.add('aluminum', box(0.05, R.thick + 0.02, d + 0.05), new THREE.Matrix4().makeTranslation((R.x0 + R.x1) / 2 + (s * w) / 2, R.y, (R.z0 + R.z1) / 2));
  }
  batch.add('aluminum', box(w, R.thick + 0.02, 0.05), new THREE.Matrix4().makeTranslation((R.x0 + R.x1) / 2, R.y, R.z1));
  // Struts and coolant lines to the hull.
  const r = MODULES.main.r;
  for (const x of [R.x0 + 0.4, R.x1 - 0.4]) {
    batch.add('darkMetal', rod(v3(x, -0.15, r - 0.05), v3(x, R.y - 0.02, R.z0 + 0.3), 0.04, 8));
    batch.add('copper', tube([v3(x + 0.1, 0.3, r - 0.05), v3(x + 0.1, R.y + 0.02, R.z0 + 0.05), v3(x + 0.1, R.y + 0.02, R.z0 + 0.4)], 0.018, { segments: 16 }));
  }
}
