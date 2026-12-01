import * as THREE from 'three';
import { ROBOT } from '../config.js';
import { damp, noise1 } from '../core/math.js';
import { HIP, HOME, LEG_SIGNS } from './model.js';

// Leg controller: two-bone IK plus a trot gait. On the ground each magnetic foot stays
// planted until it drifts too far from its home spot, then steps there; diagonal pairs
// (0+3, 1+2) alternate so the robot scurries. In the air the feet follow a pose instead
// (tucked, reaching for the landing, or flailing while it tumbles away).
const PAIRS = [[0, 3], [1, 2]];
const Y = new THREE.Vector3(0, 1, 0);
const v = () => new THREE.Vector3();

const POSES = {
  tuck: (i) => new THREE.Vector3(LEG_SIGNS[i][0] * 0.2, 0.06, LEG_SIGNS[i][1] * 0.22),
  reach: (i) => new THREE.Vector3(LEG_SIGNS[i][0] * 0.3, -0.06, LEG_SIGNS[i][1] * 0.3),
  climb: (i) => new THREE.Vector3(LEG_SIGNS[i][0] * 0.26, 0.12 + (LEG_SIGNS[i][1] > 0 ? 0.1 : -0.05), LEG_SIGNS[i][1] * 0.3),
  flail: (i) => new THREE.Vector3(LEG_SIGNS[i][0] * 0.3, 0.0, LEG_SIGNS[i][1] * 0.3),
};

export function createLegs(model, root, body) {
  const legs = [0, 1, 2, 3].map((i) => ({
    i,
    foot: v(),
    from: v(),
    to: v(),
    stepping: false,
    t: 0,
    planted: true,
    parts: model.legParts[i],
  }));
  const tmp = { hip: v(), home: v(), pole: v(), knee: v(), dir: v(), up: v(), out: v(), a: v(), b: v() };
  let mode = 'ground';
  let pose = 'tuck';
  let time = 0;
  const velocity = v();
  const lastRoot = v();

  function homeWorld(i, out) {
    return root.localToWorld(out.copy(HOME(i)));
  }

  function plantAll() {
    for (const leg of legs) {
      homeWorld(leg.i, leg.foot);
      leg.stepping = false;
      leg.planted = true;
    }
  }

  function updateGround(dt) {
    const up = tmp.up.copy(Y).applyQuaternion(root.quaternion);
    const busy = PAIRS.map((pair) => pair.some((i) => legs[i].stepping));
    for (let p = 0; p < 2; p++) {
      if (busy[p] || busy[1 - p]) continue;
      const need = PAIRS[p].some((i) => homeWorld(i, tmp.home).distanceTo(legs[i].foot) > ROBOT.stepThreshold);
      if (!need) continue;
      // Only one pair may lift at a time; prefer the pair that has drifted further.
      const other = PAIRS[1 - p].reduce((m, i) => Math.max(m, homeWorld(i, tmp.home).distanceTo(legs[i].foot)), 0);
      const mine = PAIRS[p].reduce((m, i) => Math.max(m, homeWorld(i, tmp.home).distanceTo(legs[i].foot)), 0);
      if (other > mine + 0.02) continue;
      for (const i of PAIRS[p]) {
        const leg = legs[i];
        leg.stepping = true;
        leg.planted = false;
        leg.t = 0;
        leg.from.copy(leg.foot);
      }
      break;
    }
    for (const leg of legs) {
      if (!leg.stepping) continue;
      leg.t = Math.min(1, leg.t + dt / ROBOT.stepTime);
      homeWorld(leg.i, leg.to).addScaledVector(velocity, ROBOT.stepTime * 0.8);
      const s = leg.t * leg.t * (3 - 2 * leg.t);
      leg.foot.lerpVectors(leg.from, leg.to, s).addScaledVector(up, Math.sin(Math.PI * leg.t) * ROBOT.stepHeight);
      if (leg.t >= 1) {
        leg.stepping = false;
        leg.planted = true;
        leg.onPlant?.(leg.i);
      }
    }
  }

  function updateAir(dt) {
    for (const leg of legs) {
      const target = POSES[pose](leg.i);
      if (pose === 'flail') {
        target.x += noise1(time * 7, leg.i) * 0.12;
        target.y += noise1(time * 6, leg.i + 9) * 0.14;
        target.z += noise1(time * 8, leg.i + 19) * 0.12;
      }
      body.localToWorld(target);
      leg.foot.x = damp(leg.foot.x, target.x, 0.05, dt);
      leg.foot.y = damp(leg.foot.y, target.y, 0.05, dt);
      leg.foot.z = damp(leg.foot.z, target.z, 0.05, dt);
      leg.planted = false;
    }
  }

  // Two-bone IK in the plane through hip, foot and the pole (up and outward).
  function solve(leg) {
    const { hip, pole, knee, dir, out, a, b } = tmp;
    body.localToWorld(hip.copy(HIP(leg.i)));
    out.set(LEG_SIGNS[leg.i][0], 0, LEG_SIGNS[leg.i][1] * 0.4).transformDirection(body.matrixWorld);
    const up = tmp.up.copy(Y).transformDirection(body.matrixWorld);
    pole.copy(hip).addScaledVector(up, 0.2).addScaledVector(out, 0.1);
    const L1 = ROBOT.upperLeg;
    const L2 = ROBOT.lowerLeg;
    dir.subVectors(leg.foot, hip);
    let d = dir.length();
    d = THREE.MathUtils.clamp(d, Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.002);
    dir.normalize();
    const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
    const bend = a.subVectors(pole, hip);
    bend.addScaledVector(dir, -bend.dot(dir)).normalize();
    knee.copy(hip).addScaledVector(dir, x).addScaledVector(bend, h);
    const footReach = b.copy(hip).addScaledVector(dir, d);

    const { upper, lower, knee: kneeMesh, foot } = leg.parts;
    upper.position.copy(hip);
    upper.quaternion.setFromUnitVectors(Y, a.subVectors(knee, hip).normalize());
    lower.position.copy(knee);
    lower.quaternion.setFromUnitVectors(Y, a.subVectors(footReach, knee).normalize());
    kneeMesh.position.copy(knee);
    foot.position.copy(footReach);
    if (mode === 'ground') foot.quaternion.copy(root.quaternion);
    else foot.quaternion.copy(lower.quaternion);
  }

  return {
    legs,
    get mode() {
      return mode;
    },
    // 'ground' or 'air' (with a pose: tuck, reach, climb, flail).
    setMode(next, nextPose = pose) {
      if (next === 'ground' && mode !== 'ground') {
        for (const leg of legs) {
          leg.stepping = false;
          leg.planted = true;
        }
      }
      mode = next;
      pose = nextPose;
    },
    plantAll,
    update(dt) {
      time += dt;
      root.updateMatrixWorld(true);
      if (dt > 0) velocity.subVectors(root.position, lastRoot).divideScalar(dt);
      lastRoot.copy(root.position);
      if (mode === 'ground') updateGround(dt);
      else updateAir(dt);
      for (const leg of legs) solve(leg);
    },
    contacts: () => legs.map((l) => l.planted),
  };
}
