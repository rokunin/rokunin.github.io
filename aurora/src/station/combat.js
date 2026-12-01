import * as THREE from 'three';
import { DAMAGE, MODULES } from './layout.js';
import { paintedMaterial } from './materials.js';
import { box, handrail, revolveX, rod, tube, v3 } from './parts.js';

const C = MODULES.combat;

// Combat module (БО-2): olive hull, twin-barrel turret, missile containers, radar dome,
// coolant loop along the top (the fourth damage site sits on it), radiator fins, RCS.
export function buildCombat(batch, mats) {
  const x0 = C.x0;
  const xa = x0 + C.coneIn;
  const xb = C.x1 - C.coneOut;
  const profile = [[x0, 1.0], [xa, C.r], [xb, C.r], [C.x1, 1.3], [C.x1, 0.5]];
  const lead = Math.hypot(C.coneIn, C.r - 1.0);
  const v = (x) => lead + (x - xa);
  mats.paintCombat = paintedMaterial({
    size: [Math.PI * 2 * C.r, profile.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - profile[i][0], q[1] - profile[i][1]), 0)],
    seed: 63,
    base: [96, 104, 84],
    panel: [1.2, 1.0],
    hatches: 18,
    stencils: [
      { text: 'БО-2', u: 0.5, v: v(14.6), size: 0.5, rot: Math.PI, color: '#e8e4d6' },
      { text: '07', u: 0.36, v: v(19.0), size: 1.1, rot: Math.PI / 2, color: '#e8e4d6' },
      { text: 'ОПАСНО! ЗОНА ОГНЯ', u: 0.5, v: v(17.4), size: 0.11, rot: Math.PI, color: '#e0c040' },
      { text: 'КОНТУР ОХЛАЖДЕНИЯ', u: 0.5, v: v(DAMAGE.coolant[0] - 0.55), size: 0.08, rot: Math.PI, color: '#e8e4d6' },
    ],
    stars: [{ u: 0.64, v: v(19.0), size: 1.2, rot: Math.PI / 2 }],
    stripes: [{ u0: 0.44, u1: 0.56, v0: v(17.75), v1: v(17.9) }],
    plumes: [{ u: 0.5, v: v(21.4), r: 1 }],
  });
  batch.add('paintCombat', revolveX(profile, { segments: 112 }));
  for (const x of [xa + 0.05, xb - 0.05]) {
    batch.add('darkMetal', revolveX([[x - 0.08, C.r], [x - 0.08, C.r + 0.04], [x + 0.08, C.r + 0.04], [x + 0.08, C.r]], { segments: 96, uv: 'metres' }));
  }

  buildTurret(batch, 18.6);
  // Missile containers on both flanks.
  for (const side of [1, -1]) {
    for (const yo of [0.45, -0.45]) {
      const z = side * (C.r + 0.33);
      const a = v3(12.2, yo, z);
      const b = v3(17.2, yo, z);
      batch.add('olive', rod(a, b, 0.24, 18));
      batch.add('black', rod(b, v3(17.45, yo, z), 0.24, 18, 0.12));
      batch.add('lampRed', rod(v3(12.18, yo, z), v3(12.2, yo, z), 0.18, 14));
      for (const x of [12.8, 16.4]) batch.add('darkMetal', box(0.12, 0.2, 0.4), new THREE.Matrix4().makeTranslation(x, yo, side * (C.r + 0.06)));
    }
  }
  // Radar dome, low on the port side of the aft cone.
  const dome = new THREE.SphereGeometry(0.62, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  batch.add('paintGrey', dome, new THREE.Matrix4().makeRotationX(-0.9).setPosition(20.6, 1.3, -1.25));
  batch.add('darkMetal', revolveX([[-0.05, 0.6], [-0.05, 0.66], [0.05, 0.66], [0.05, 0.6]], { segments: 40, uv: 'metres' }).rotateZ(Math.PI / 2).rotateX(-0.9).translate(20.6, 1.3, -1.25));

  // Coolant loop along the top: two pipes, saddles and the heat-exchanger at the damage site.
  const top = C.r + 0.06;
  for (const z of [-0.38, 0.38]) {
    batch.add('aluminum', tube([v3(13.3, top - 0.03, z), v3(14.2, top, z), v3(17.6, top, z), v3(18.1, top - 0.03, z * 1.3)], 0.035, { segments: 48 }));
    for (let x = 13.6; x < 17.8; x += 0.55) batch.add('darkMetal', box(0.06, 0.07, 0.1), new THREE.Matrix4().makeTranslation(x, top - 0.03, z));
  }
  for (let i = 0; i < 4; i++) {
    const x = 13.9 + i * 0.55;
    if (x > 15.2 && x < 16.4) continue;
    batch.add('handrail', handrail(v3(x, C.r, 0.75), v3(x + 0.4, C.r, 0.75), v3(0, 1, 0.37), 0.07));
    batch.add('handrail', handrail(v3(x, C.r, -0.75), v3(x + 0.4, C.r, -0.75), v3(0, 1, -0.37), 0.07));
  }
  // Radiator fins near the stern.
  for (const side of [1, -1]) {
    const fin = box(1.6, 0.04, 1.2);
    batch.add('radiator', fin, new THREE.Matrix4().makeRotationX(side * 0.25).setPosition(20.4, -0.6, side * (C.r + 0.6)));
  }
  // RCS quads on the aft cone.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const n = v3(0, -Math.cos(a), Math.sin(a));
    const base = v3(21.9, 0, 0).addScaledVector(n, 1.62);
    batch.add('darkMetal', box(0.22, 0.22, 0.22), new THREE.Matrix4().setPosition(base));
    for (const d of [n, v3(1, 0, 0)]) batch.add('black', rod(base.clone().addScaledVector(d, 0.1), base.clone().addScaledVector(d, 0.2), 0.03, 8, 0.05));
  }
}

// Twin-barrel cannon turret on the top of the module, barrels laid aft.
function buildTurret(batch, x) {
  const y = C.r;
  batch.add('darkMetal', revolveX([[-0.02, 0.0], [-0.02, 0.72], [0.22, 0.72], [0.22, 0.6]], { segments: 48, uv: 'metres' }).rotateZ(Math.PI / 2).translate(x, y, 0));
  const shape = new THREE.Shape();
  shape.moveTo(-0.55, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0.7, 0.18);
  shape.lineTo(0.4, 0.42);
  shape.lineTo(-0.45, 0.42);
  shape.lineTo(-0.62, 0.2);
  shape.closePath();
  const body = new THREE.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  body.translate(0, 0, -0.45);
  batch.add('olive', body, new THREE.Matrix4().makeTranslation(x, y + 0.22, 0));
  for (const z of [-0.2, 0.2]) {
    const a = v3(x + 0.55, y + 0.5, z);
    const b = v3(x + 3.0, y + 0.62, z);
    batch.add('darkMetal', rod(a, b, 0.055, 12, 0.045));
    batch.add('black', rod(b, b.clone().add(v3(0.25, 0.012, 0)), 0.07, 12));
  }
  batch.add('glass', box(0.18, 0.12, 0.22), new THREE.Matrix4().makeTranslation(x + 0.35, y + 0.68, 0.36));
  batch.add('gold', box(0.3, 0.2, 0.28), new THREE.Matrix4().makeTranslation(x - 0.3, y + 0.74, -0.25));
}
