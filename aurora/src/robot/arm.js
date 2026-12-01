import * as THREE from 'three';
import { damp } from '../core/math.js';

// The welding manipulator: folds under the head, unfolds to hold the torch a few
// centimetres above a work point. Two-bone IK in the robot body frame.
const Z = new THREE.Vector3(0, 0, 1);
const L1 = 0.17;
const L2 = 0.15;
const TORCH_STANDOFF = 0.075;

export function createArm(model, body, rig) {
  const { arm } = model;
  rig.add(arm.a, arm.b, arm.torch);
  const fold = new THREE.Vector3(0, -0.035, 0.2);
  const workPoint = new THREE.Vector3();
  const workNormal = new THREE.Vector3(0, 1, 0);
  let hasTarget = false;
  let extend = 0;
  let extendTarget = 0;
  let torchOn = false;
  let welding = 0;
  const v = {
    base: new THREE.Vector3(), tip: new THREE.Vector3(), elbow: new THREE.Vector3(), dir: new THREE.Vector3(),
    pole: new THREE.Vector3(), a: new THREE.Vector3(), w: new THREE.Vector3(), n: new THREE.Vector3(),
  };

  function solve() {
    const { base, tip, elbow, dir, pole, a } = v;
    base.copy(arm.base);
    // Desired torch tip in body space: folded, or hovering over the work point.
    const want = a.copy(fold);
    if (hasTarget) {
      body.worldToLocal(v.w.copy(workPoint));
      v.n.copy(workNormal).transformDirection(body.matrixWorld.clone().invert());
      v.w.addScaledVector(v.n, TORCH_STANDOFF);
      want.lerp(v.w, extend);
    }
    tip.copy(want);
    dir.subVectors(tip, base);
    const d = THREE.MathUtils.clamp(dir.length(), 0.03, L1 + L2 - 0.003);
    dir.normalize();
    tip.copy(base).addScaledVector(dir, d);
    const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
    pole.set(0, 1, 0.2).addScaledVector(dir, -dir.y).normalize();
    elbow.copy(base).addScaledVector(dir, x).addScaledVector(pole, h);
  }

  const q = new THREE.Quaternion();
  function place(mesh, from, to) {
    const wf = body.localToWorld(from.clone());
    const wt = body.localToWorld(to.clone());
    mesh.position.copy(wf);
    mesh.quaternion.copy(q.setFromUnitVectors(Z, wt.sub(wf).normalize()));
  }

  return {
    // Hold the torch over `point` (world) on a surface with normal `normal`.
    setTarget(point, normal) {
      workPoint.copy(point);
      workNormal.copy(normal).normalize();
      hasTarget = true;
    },
    extend() {
      extendTarget = 1;
    },
    retract(instant = false) {
      extendTarget = 0;
      if (instant) extend = 0;
    },
    torch(on) {
      torchOn = on;
      arm.flame.visible = on;
    },
    // 0..1: how hard the torch is biting right now (sparks and glow).
    weld(amount) {
      welding = amount;
    },
    tipWorld: () => body.localToWorld(v.tip.clone()),
    update(dt, _time, fx) {
      extend = damp(extend, extendTarget, 0.12, dt);
      if (extend < 0.01 && extendTarget === 0) hasTarget = false;
      body.updateMatrixWorld(true);
      solve();
      place(arm.a, v.base, v.elbow);
      place(arm.b, v.elbow, v.tip);
      const tipW = body.localToWorld(v.tip.clone());
      arm.torch.position.copy(tipW);
      const aim = hasTarget && extend > 0.5 ? workPoint.clone().sub(tipW).normalize() : body.localToWorld(v.tip.clone().add(v.dir)).sub(tipW).normalize();
      arm.torch.quaternion.setFromUnitVectors(Z, aim);
      if (torchOn) {
        const flicker = 0.8 + Math.random() * 0.4;
        arm.flame.scale.set(flicker, flicker, 0.8 + Math.random() * 0.6);
        if (welding > 0 && hasTarget) {
          if (Math.random() < 0.9) fx.sparks.shower(workPoint, workNormal, Math.ceil(5 * welding), 1.8, 1.1);
          fx.particles.flash(workPoint.clone().addScaledVector(workNormal, 0.01), 0.07 + Math.random() * 0.05, [5, 4.5, 4]);
          if (Math.random() < 0.3) fx.particles.embers(workPoint, workNormal, 2);
        }
      }
    },
  };
}
