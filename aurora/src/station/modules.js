import * as THREE from 'three';
import { DAMAGE, HATCH, MODULES } from './layout.js';
import { paintedMaterial } from './materials.js';
import { discX, revolveX, rod, v3 } from './parts.js';

const TAU = Math.PI * 2;
const { airlock: A, forward: F, main: M, aft: T, adapter: D, combat: C } = MODULES;
const circ = (r) => TAU * r;
const profileLength = (p) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
// v (metres along the profile) of a point at axial x on a cylinder that starts `lead` metres in.
const vAt = (x, x0, lead = 0) => x - x0 + lead;

// The pressurised hull: airlock, base block (small and large diameter), aft section,
// docking adapter. Each piece gets its own painted skin; blankets wrap the lower halves.
export function buildModules(batch, mats) {
  // Airlock with its front cap and the cone up to the forward section.
  const airlockProfile = [[A.x0, 0.62], [A.x0, A.r], [A.x1, A.r], [MODULES.cone1.x1, F.r]];
  const lead = A.r - 0.62;
  mats.paintAirlock = paintedMaterial({
    size: [circ(A.r), profileLength(airlockProfile)],
    seed: 41,
    panel: [0.9, 1.0],
    hatches: 8,
    stencils: [
      { text: 'ЛЮК РЕМ-ОБСЛ.', u: 0.5 + 0.1, v: vAt(HATCH.x, A.x0, lead), size: 0.09, rot: Math.PI },
      { text: 'ШО-1', u: 0.5, v: vAt(-16.3, A.x0, lead), size: 0.3, rot: Math.PI, color: '#2a2a2c' },
      { text: 'НЕ НАСТУПАТЬ', u: 0.4, v: vAt(-15.6, A.x0, lead), size: 0.07, rot: Math.PI, color: '#9b1d18' },
    ],
    stripes: [{ u0: 0.455, u1: 0.545, v0: vAt(HATCH.x - 0.48, A.x0, lead), v1: vAt(HATCH.x - 0.4, A.x0, lead) }],
    stars: [{ u: 0.27, v: vAt(-14.6, A.x0, lead), size: 0.45 }],
  });
  batch.add('paintAirlock', revolveX(airlockProfile, { segments: 72 }));

  // Base block: small-diameter forward section, cone, large-diameter main section.
  const baseProfile = [[F.x0, F.r], [F.x1, F.r], [M.x0, M.r], [M.x1, M.r], [M.x1, 1.75], [T.x0, T.r]];
  const len = profileLength(baseProfile);
  const vMain = F.x1 - F.x0 + Math.hypot(M.x0 - F.x1, M.r - F.r);
  mats.paintBase = paintedMaterial({
    size: [circ(M.r), len],
    seed: 7,
    panel: [1.4, 1.2],
    hatches: 22,
    stencils: [
      { text: 'СССР', u: 0.5, v: vAt(-9.9, F.x0), size: 0.42, rot: 0, spacing: 0.06 },
      { text: 'АВРОРА', u: 0.39, v: vMain + 4.2, size: 0.78, rot: Math.PI / 2, spacing: 0.12 },
      { text: 'БМ-1', u: 0.61, v: vMain + 1.2, size: 0.28, rot: Math.PI / 2, color: '#2a2a2c' },
      { text: 'ОТСЕК 3', u: 0.5, v: vAt(DAMAGE.breach[0] + 0.9, F.x0), size: 0.12, rot: 0 },
      { text: 'РЕМ. ТРАССА ►', u: 0.56, v: vAt(-8.2, F.x0), size: 0.07, rot: -Math.PI / 2, color: '#9b1d18' },
    ],
    stars: [{ u: 0.39, v: vMain + 7.4, size: 0.9, rot: Math.PI / 2 }],
    bands: [{ v0: vMain + 0.15, v1: vMain + 0.3, color: 'rgba(40,40,44,0.65)' }],
    plumes: [{ u: 0.25, v: len - 0.6, r: 1.2 }, { u: 0.75, v: len - 0.6, r: 1.2 }],
  });
  batch.add('paintBase', revolveX(baseProfile, { segments: 112 }));

  // Aft (propulsion) section with its tail cone down to the docking adapter.
  const aftProfile = [[T.x0, T.r], [T.x1, T.r], [T.x1, 1.15], [D.x0 + 0.25, D.r + 0.15]];
  mats.paintAft = paintedMaterial({
    size: [circ(T.r), profileLength(aftProfile)],
    seed: 19,
    base: [170, 171, 166],
    panel: [0.8, 0.6],
    hatches: 10,
    stencils: [{ text: 'АО', u: 0.5, v: 0.6, size: 0.3, rot: Math.PI / 2, color: '#2a2a2c' }],
    plumes: [{ u: 0.32, v: 1.2, r: 0.9 }, { u: 0.68, v: 1.2, r: 0.9 }],
  });
  batch.add('paintAft', revolveX(aftProfile, { segments: 80 }));

  // Docking adapter tunnel between the aft section and the combat module.
  batch.add('aluminum', revolveX([[D.x0, D.r], [D.x1, D.r]], { segments: 40, uv: 'metres' }));
  for (const x of [D.x0 + 0.3, D.x1 - 0.25]) batch.add('darkMetal', revolveX([[x - 0.06, 0.95], [x - 0.06, 1.02], [x + 0.06, 1.02], [x + 0.06, 0.95]], { segments: 48, uv: 'metres' }));

  // Structural rings at every joint catch the light along the silhouette.
  const ring = (x, r, w = 0.07, h = 0.035) =>
    batch.add('aluminum', revolveX([[x - w, r], [x - w, r + h], [x + w, r + h], [x + w, r]], { segments: 96, uv: 'metres' }));
  ring(A.x0 + 0.08, A.r);
  ring(A.x1, A.r);
  ring(F.x0 + 0.05, F.r);
  ring(F.x1, F.r);
  ring(M.x0, M.r);
  ring(M.x1 - 0.06, M.r);
  ring(T.x0 + 0.04, T.r);

  // Thermal blankets over the lower halves (never on the robot's path along the top).
  const wrap = (x0, x1, r, key = 'blanket', spread = 0.56) =>
    batch.add(key, revolveX([[x0, r + 0.025], [x0 + 0.03, r + 0.045], [x1 - 0.03, r + 0.045], [x1, r + 0.025]], {
      segments: 64, uv: 'metres', theta0: -Math.PI * spread, theta1: Math.PI * spread,
    }));
  wrap(-16.6, -12.4, A.r, 'blanketGrey', 0.5);
  wrap(-10.9, -7.6, F.r);
  wrap(-7.4, -4.3, F.r, 'blanket', 0.48);
  wrap(-2.2, 2.4, M.r);
  wrap(2.6, 6.7, M.r, 'blanket', 0.62);
  wrap(7.6, 9.0, T.r, 'gold', 0.45);

  buildFrontDock(batch);
  buildWindows(batch, mats);
}

// Forward docking port: tunnel, docking ring with guide petals, and the probe.
function buildFrontDock(batch) {
  const x = A.x0;
  batch.add('darkMetal', discX(x - 0.001, 0, 0.62, -1));
  batch.add('aluminum', revolveX([[x, 0.46], [x - 0.5, 0.46], [x - 0.5, 0.62], [x - 0.6, 0.62], [x - 0.6, 0.4]], { segments: 48, uv: 'metres' }));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    const n = v3(0, Math.cos(a), Math.sin(a));
    // Local +Y is radial; rotating about X by `a` sends it to n.
    const petal = new THREE.BoxGeometry(0.26, 0.2, 0.05).rotateZ(-0.35).rotateX(a);
    petal.translate(x - 0.72, n.y * 0.5, n.z * 0.5);
    batch.add('aluminum', petal);
  }
  batch.add('darkMetal', rod(v3(x - 0.2, 0, 0), v3(x - 1.05, 0, 0), 0.06, 12, 0.04));
  batch.add('black', revolveX([[x - 1.05, 0.0], [x - 1.05, 0.05], [x - 1.12, 0.0]], { segments: 16, uv: 'metres' }));
}

// Portholes with warm cabin light behind them, along both sides of the forward section.
function buildWindows(batch) {
  const spots = [
    [-10.2, 0.62], [-9.3, 0.62], [-8.4, 0.38], [-5.2, 0.38], [-10.2, 0.38], [-1.2, 0.36], [0.4, 0.64], [5.6, 0.64],
  ];
  for (const [x, u] of spots) {
    const r = x < M.x0 ? F.r : M.r;
    const theta = u * TAU;
    const n = v3(0, -Math.cos(theta), Math.sin(theta));
    const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), n);
    const at = (h) => new THREE.Matrix4().compose(v3(x, 0, 0).addScaledVector(n, r + h), q, v3(1, 1, 1));
    batch.add('aluminum', new THREE.TorusGeometry(0.15, 0.03, 8, 28).rotateX(Math.PI / 2), at(0.012));
    batch.add('glass', new THREE.CircleGeometry(0.15, 28).rotateX(-Math.PI / 2), at(0.01));
  }
}
