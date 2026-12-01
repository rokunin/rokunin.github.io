import * as THREE from 'three';
import { ROBOT } from '../config.js';

// Big robot motions: climbing out of the hatch, pneumatic jumps with their three
// outcomes, and drifting away into space after a failure.
export function createJumps(robot, { clock, fx, audio }) {
  const { root, legs, state } = robot;
  let drift = null;

  const bezier = (p0, p1, p2, t, out) =>
    out.set(0, 0, 0).addScaledVector(p0, (1 - t) ** 2).addScaledVector(p1, 2 * (1 - t) * t).addScaledVector(p2, t * t);

  function stopDrift() {
    drift?.();
    drift = null;
  }

  // Starts an endless tumble with linear velocity `vel` (m/s) and spin (rad/s about axis).
  function tumble(vel, spinAxis, spinRate) {
    stopDrift();
    legs.setMode('air', 'flail');
    state.panic = true;
    const axis = spinAxis.clone().normalize();
    const q = new THREE.Quaternion();
    const v = vel.clone();
    drift = clock.every((dt) => {
      root.position.addScaledVector(v, dt);
      q.setFromAxisAngle(axis, spinRate * dt);
      root.quaternion.premultiply(q);
      if (Math.random() < dt * 2) robot.puff(Math.floor(Math.random() * 4), 0.6);
      return true;
    });
  }

  return {
    tumble,
    stopDrift,

    // Rises out of the hatch shaft with the legs pulling at the rim, then stands.
    async climbOut(bottom, top, forward) {
      stopDrift();
      robot.place(bottom, new THREE.Vector3(0, 1, 0), forward);
      legs.setMode('air', 'climb');
      const start = bottom.clone();
      await clock.tween(1.7, (t) => {
        const steps = 4;
        const k = t * steps;
        const stepped = (Math.floor(k) + Math.min(1, (k % 1) * 1.6)) / steps;
        root.position.lerpVectors(start, top, Math.min(1, stepped));
      });
      legs.setMode('ground');
      robot.place(top, new THREE.Vector3(0, 1, 0), forward);
      state.crouch = 0.5;
      await clock.tween(0.4, (t) => {
        state.crouch = 0.5 * (1 - t);
      });
    },

    // kind: 'clean' | 'hard' | 'short' (weak push, sails past) | 'long' (too hard, bounces off).
    // Resolves 'landed' or 'lost'; on 'lost' the robot is already tumbling away.
    async jump(target, kind = 'clean') {
      stopDrift();
      const p0 = root.position.clone();
      const n0 = robot.up();
      const n2 = target.n.clone().normalize();
      const fwd = target.p.clone().sub(p0);
      const dist = fwd.length();
      fwd.normalize();
      const side = new THREE.Vector3().crossVectors(n0, fwd).normalize();
      const p2 = target.p.clone();
      if (kind === 'hard') p2.addScaledVector(side, 0.09);
      if (kind === 'short') p2.addScaledVector(side, dist * 0.55).addScaledVector(n2, dist * 0.35);
      const lift = 0.22 * dist + 0.15;
      const p1 = p0.clone().add(p2).multiplyScalar(0.5).addScaledVector(n0.clone().add(n2).normalize(), lift);
      const duration = Math.max(0.9, (dist * 1.15) / ROBOT.jumpSpeed) * (kind === 'long' ? 0.75 : 1);

      robot.puff('main', 1.4);
      audio?.thump(0.8);
      legs.setMode('air', 'tuck');
      state.crouch = 0;
      const pos = new THREE.Vector3();
      const up = new THREE.Vector3();
      let corrected = false;
      await clock.tween(duration, (t) => {
        const s = 0.55 * t + 0.45 * t * t * (3 - 2 * t);
        bezier(p0, p1, p2, s, pos);
        root.position.copy(pos);
        up.copy(n0).lerp(n2, s * s * (3 - 2 * s)).normalize();
        robot.orient(up, fwd);
        if (t > 0.68) legs.setMode('air', 'reach');
        if (!corrected && t > 0.45) {
          corrected = true;
          robot.puff(kind === 'short' ? 0 : 3, 0.5);
        }
      });

      if (kind === 'short') {
        const v = p2.clone().sub(p1).multiplyScalar(2 / duration).multiplyScalar(0.8);
        tumble(v, new THREE.Vector3(0.4, 1, 0.7), 2.6);
        return 'lost';
      }
      if (kind === 'long') {
        const v = p2.clone().sub(p1).multiplyScalar(2 / duration);
        const vn = n2.clone().multiplyScalar(v.dot(n2));
        const bounce = v.clone().sub(vn.multiplyScalar(2)).multiplyScalar(0.55).addScaledVector(n2, 0.6);
        fx.sparks.shower(p2, n2, 25, 2.5);
        audio?.clank(1);
        tumble(bounce, new THREE.Vector3(1, 0.3, 0.2), 4.2);
        return 'lost';
      }
      legs.setMode('ground');
      robot.place(p2, n2, fwd);
      audio?.clank(kind === 'hard' ? 1 : 0.6);
      robot.puff(0, 0.35);
      robot.puff(1, 0.35);
      if (kind === 'hard') {
        robot.wobble(1.2);
        state.tilt.z = 0.45;
        state.tilt.x = -0.25;
      }
      await clock.tween(kind === 'hard' ? 0.9 : 0.45, (t) => {
        state.crouch = (kind === 'hard' ? 0.9 : 0.6) * (1 - t) ** 2;
        state.tilt.z *= 0.9;
        state.tilt.x *= 0.9;
      });
      state.tilt.set(0, 0, 0);
      return 'landed';
    },
  };
}
