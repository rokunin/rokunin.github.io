import * as THREE from 'three';
import { ROBOT } from '../config.js';
import { damp, noise1 } from '../core/math.js';
import { createArm } from './arm.js';
import { createLegs } from './legs.js';
import { createRobotModel } from './model.js';
import { createJumps } from './motion.js';

// The repair robot as an actor. `root` sits on the surface (local +Y = surface normal,
// +Z = heading); `body` floats above it at the hip height. Motions are async and run on
// the game clock, so the director simply awaits them.
const Y = new THREE.Vector3(0, 1, 0);

export function createRobot({ scene, clock, fx, audio }) {
  const model = createRobotModel();
  const root = new THREE.Object3D();
  const body = new THREE.Group();
  root.add(body);
  body.add(model.body);
  scene.add(root);
  const rig = new THREE.Group();
  for (const l of model.legParts) rig.add(l.upper, l.lower, l.knee, l.foot);
  scene.add(rig);

  const legs = createLegs(model, root, body);
  for (const leg of legs.legs) leg.onPlant = () => audio?.step();
  const arm = createArm(model, body, rig);
  const state = {
    crouch: 0,
    tilt: new THREE.Euler(),
    shake: 0,
    panic: false,
    visible: true,
  };
  const up = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const right = new THREE.Vector3();

  // Orients root so +Y = n and +Z = forward projected onto the surface plane.
  function orient(n, forward) {
    up.copy(n).normalize();
    fwd.copy(forward).addScaledVector(up, -forward.dot(up));
    if (fwd.lengthSq() < 1e-8) fwd.set(1, 0, 0).addScaledVector(up, -up.x);
    fwd.normalize();
    right.crossVectors(up, fwd).normalize();
    m.makeBasis(right, up, fwd);
    root.quaternion.setFromRotationMatrix(m);
  }

  const robot = {
    root,
    body,
    model,
    legs,
    arm,
    state,
    get position() {
      return root.position;
    },
    up: () => new THREE.Vector3(0, 1, 0).applyQuaternion(root.quaternion),
    forward: () => new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion),
    orient,

    reset(name) {
      model.setName(name);
      state.crouch = 0;
      state.shake = 0;
      state.panic = false;
      state.tilt.set(0, 0, 0);
      arm.retract(true);
      arm.torch(false);
      robot.setVisible(true);
      legs.setMode('ground');
    },
    setVisible(v) {
      state.visible = v;
      root.visible = v;
      rig.visible = v;
    },
    place(p, n, forward) {
      root.position.copy(p);
      orient(n, forward);
      root.updateMatrixWorld(true);
      legs.setMode('ground');
      legs.plantAll();
    },

    // Walks a polyline of {p, n} surface points at `speed`, turning in place first if needed.
    async walk(points, speed = ROBOT.walkSpeed) {
      if (points.length < 2) return;
      await robot.turnTo(points[1].p.clone().sub(points[0].p));
      const seg = [];
      let total = 0;
      for (let i = 1; i < points.length; i++) {
        const len = points[i].p.distanceTo(points[i - 1].p);
        seg.push(len);
        total += len;
      }
      let s = 0;
      const n = new THREE.Vector3();
      const dir = new THREE.Vector3();
      const heading = robot.forward();
      await new Promise((resolve) => {
        clock.every((dt) => {
          const accel = Math.min(1, s / 0.15, (total - s) / 0.12 + 0.25);
          s = Math.min(total, s + speed * dt * Math.max(0.3, accel));
          let i = 0;
          let acc = 0;
          while (i < seg.length - 1 && acc + seg[i] < s) acc += seg[i++];
          const t = seg[i] > 0 ? (s - acc) / seg[i] : 1;
          const a = points[i];
          const b = points[i + 1];
          root.position.lerpVectors(a.p, b.p, t);
          n.lerpVectors(a.n, b.n, t).normalize();
          dir.subVectors(b.p, a.p).normalize();
          heading.lerp(dir, 1 - 2 ** (-dt / 0.08)).normalize();
          orient(n, heading);
          if (s >= total) {
            resolve();
            return false;
          }
          return true;
        });
      });
    },

    // Turns in place on the current surface until facing `direction`.
    async turnTo(direction) {
      const n = robot.up();
      const target = direction.clone().addScaledVector(n, -direction.dot(n)).normalize();
      const start = robot.forward();
      const angle = start.angleTo(target);
      if (angle < 0.05) return;
      const q0 = root.quaternion.clone();
      orient(n, target);
      const q1 = root.quaternion.clone();
      root.quaternion.copy(q0);
      await clock.tween(angle / ROBOT.turnRate + 0.1, (t) => root.quaternion.slerpQuaternions(q0, q1, t * t * (3 - 2 * t)));
    },

    // Nozzle puff in world space; i = 0..3 for the corners, 'main' for the belly thruster.
    puff(i, scale = 1) {
      const noz = i === 'main' ? model.mainNozzle : model.nozzles[i];
      const p = body.localToWorld(noz.pos.clone());
      const d = noz.dir.clone().transformDirection(body.matrixWorld);
      fx.particles.puff(p, d, scale);
      audio?.hiss(i === 'main' ? 1 : 0.5);
    },
    // Destabilised: a wrong nozzle fired and the robot gets kicked about.
    wobble(strength = 1) {
      state.shake = Math.max(state.shake, strength);
    },
    bounds() {
      return { center: body.localToWorld(new THREE.Vector3(0, 0.02, 0)), radius: 0.32 };
    },
    update(dt, time) {
      // Body height, crouch, kicks and idle breathing.
      const h = ROBOT.bodyHeight * (1 - 0.45 * state.crouch);
      body.position.y = damp(body.position.y, legs.mode === 'ground' ? h : 0.0, 0.06, dt);
      state.shake = Math.max(0, state.shake - dt * 1.6);
      const k = state.shake;
      body.rotation.set(
        state.tilt.x + noise1(time * 13, 1) * 0.35 * k + Math.sin(time * 2.1) * 0.01,
        state.tilt.y + noise1(time * 11, 2) * 0.3 * k,
        state.tilt.z + noise1(time * 12, 3) * 0.4 * k,
      );
      body.position.x = noise1(time * 9, 4) * 0.04 * k;
      const blink = state.panic ? (time % 0.18 < 0.09 ? 9 : 0.5) : time % 1.4 < 0.1 ? 9 : 3;
      model.eyeMat.emissiveIntensity = blink;
      legs.update(dt);
      arm.update(dt, time, fx, audio);
    },
  };
  Object.assign(robot, createJumps(robot, { clock, fx, audio, Y }));
  return robot;
}
