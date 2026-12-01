import * as THREE from 'three';
import { hullRadius } from '../station/greebles.js';
import { ANTENNA, DAMAGE, MODULES, RADIATOR, TRUSS } from '../station/layout.js';

// The sortie: every step the robot takes, which camera watches it, and how hard each
// jump and repair is. Surface points are {p, n}: position and outward normal.
const pt = (x, y, z, n = [0, 1, 0]) => ({ p: new THREE.Vector3(x, y, z), n: new THREE.Vector3(...n).normalize() });

// A point on top of the hull at axial x, rotated `turn` of a half-turn toward starboard.
function hull(x, turn = 0) {
  const r = hullRadius(x);
  const slope = (hullRadius(x + 0.02) - hullRadius(x - 0.02)) / 0.04;
  const theta = Math.PI * (1 - turn);
  const radial = new THREE.Vector3(0, -Math.cos(theta), Math.sin(theta));
  const n = radial.clone().multiplyScalar(1).add(new THREE.Vector3(-slope, 0, 0)).normalize();
  return { p: new THREE.Vector3(x, 0, 0).addScaledVector(radial, r), n };
}

const line = (a, b, steps) => Array.from({ length: steps + 1 }, (_, i) => {
  const t = i / steps;
  return { p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize() };
});

const radTop = RADIATOR.y + RADIATOR.thick / 2;
const P = ANTENNA.platform;

export const ROUTE = [
  { type: 'hatch', cam: 'KN01' },
  { type: 'walk', cam: 'KN01', path: [hull(-14.2), hull(-13.75), hull(-13.35)] },
  { type: 'jump', cam: 'KN01', id: 1, to: hull(-9.25), seq: 3, interval: 0.62, perfect: 0.08, good: 0.18, speed: 0.5, uneven: 0 },
  { type: 'walk', cam: 'KN02', path: [hull(-9.25), hull(-8), hull(DAMAGE.breach[0] - 0.47)] },
  {
    type: 'repair', cam: 'KN02', site: 'breach', voice: 'dmg1', index: 1,
    brief: ['WARNING. DAMAGE 1/4.', 'BM-1, COMPARTMENT 3: MICROMETEORITE HULL BREACH.', 'AIR LEAK 0.4 KG/MIN.', 'TASK: WELD THE CRACK.'],
    games: [{ kind: 'weld', time: 30 }],
  },
  { type: 'walk', cam: 'KN02', path: [hull(DAMAGE.breach[0] - 0.47), hull(-5.2), hull(MODULES.forward.x1 - 0.1), hull(-3.25), hull(MODULES.main.x0 + 0.1)] },
  { type: 'walk', cam: 'KN03', path: [hull(MODULES.main.x0 + 0.1), hull(-1.7, 0.05), hull(-1.0, 0.12), hull(-0.3, 0.2)] },
  { type: 'jump', cam: 'KN03', id: 2, to: pt(TRUSS.x, TRUSS.topY, 3.5), seq: 4, interval: 0.56, perfect: 0.07, good: 0.16, speed: 0.58, uneven: 0 },
  { type: 'walk', cam: 'KN03', path: line(pt(TRUSS.x, TRUSS.topY, 3.5), pt(TRUSS.x, TRUSS.topY, DAMAGE.cable[2] - 0.28), 6) },
  {
    type: 'repair', cam: 'KN03', site: 'cable', voice: 'dmg2', index: 2,
    brief: ['WARNING. DAMAGE 2/4.', 'SA-2: POWER CIRCUIT BROKEN. POWER LOSS 34%.', 'TASK: RESTORE THE WIRING, WELD THE SLEEVE.'],
    lines: { done: ['opBreathe'] },
    games: [{ kind: 'wiring', cols: 4, rows: 3, time: 36 }, { kind: 'weld', time: 26 }],
  },
  { type: 'jump', cam: 'KN03', id: 3, to: pt(4.35, radTop, 7.3), seq: 4, interval: 0.52, perfect: 0.065, good: 0.15, speed: 0.66, uneven: 0.3 },
  { type: 'walk', cam: 'KN04', path: line(pt(4.35, radTop, 7.3), pt(5.9, radTop, 4.7), 5) },
  { type: 'jump', cam: 'KN04', id: 4, to: pt(P.x, P.y, P.z + 0.02), seq: 5, interval: 0.48, perfect: 0.06, good: 0.14, speed: 0.74, uneven: 0.5 },
  {
    type: 'repair', cam: 'KN04', site: 'antenna', voice: 'dmg3', index: 3, face: new THREE.Vector3(0, 0, -1),
    brief: ['WARNING. DAMAGE 3/4.', 'HIGH-GAIN ANTENNA: DRIVE OFF BY 35°.', 'GROUND LINK UNSTABLE.', 'TASK: REWIRE THE DRIVE, SYNCHRONIZE.'],
    lines: { start: ['opEarth'], between: ['opMolly'], done: ['opModules'] },
    games: [{ kind: 'wiring', cols: 5, rows: 3, time: 38 }, { kind: 'sync', time: 38, hold: 2.0, drift: 0.2 }],
  },
  { type: 'walk', cam: 'KN04', path: [pt(P.x, P.y, P.z + 0.02), pt(P.x + 0.28, P.y, P.z + 0.15)] },
  { type: 'jump', cam: 'KN05', id: 5, to: hull(13.6), seq: 6, interval: 0.45, perfect: 0.055, good: 0.13, speed: 0.82, uneven: 0.7 },
  { type: 'walk', cam: 'KN05', path: [hull(13.6), hull(14.5), hull(DAMAGE.coolant[0] - 0.46)] },
  {
    type: 'repair', cam: 'KN05', site: 'coolant', voice: 'dmg4', index: 4,
    brief: ['WARNING. DAMAGE 4/4.', 'BO-2: COOLANT LOOP RUPTURED.', 'UNIT TEMPERATURE RISING.', 'TASK: WELD, SWITCH OVER, START THE PUMP.'],
    games: [{ kind: 'weld', time: 24 }, { kind: 'wiring', cols: 5, rows: 4, time: 40 }, { kind: 'sync', time: 34, hold: 2.4, drift: 0.34 }],
  },
];

export const JUMP_COUNT = ROUTE.filter((s) => s.type === 'jump').length;
