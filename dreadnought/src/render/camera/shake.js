import * as THREE from 'three';
import { RENDER } from '../../config.js';
import { noise2 } from './noise.js';
import { approach } from './pose.js';

// Trauma-model camera shake. Trauma (0..1) comes from continuous sources read off the
// flight state plus decaying impulses; the visible shake is trauma^2, so small trauma
// barely registers and big trauma hits hard. Motion is a slow heavy sway (the mass of the
// hull) with a finer rattle on top, applied as small rotations in the camera frame.

const DEG = Math.PI / 180;

// Continuous sources.
const ENGINE_TRAUMA = 0.55; // trauma at full thrust in sea-level air, far from the ground
const VACUUM_RUMBLE = 0.4; // share of the engine trauma left in vacuum (structural rumble)
const GROUND_BOOST = 0.9; // extra engine trauma right at the ground (reflected blast)
const GROUND_SCALE = 700; // metres over which the ground boost fades
const BUFFET_TRAUMA = 0.6; // trauma at full max-Q buffeting
const Q_FULL = 35_000; // dynamic pressure (Pa) that counts as full buffeting
const CONTINUOUS_TAU = 0.35; // seconds; smooths the continuous level

// Impulses.
const IMPULSE_DECAY = 0.55; // trauma per second
const IGNITION_KICK = 0.4; // an engine group lighting up
const IGNITION_LEVEL = 0.03; // throttle above which a group counts as lit
const SURGE_GAIN = 0.9; // trauma per unit of actual-throttle rise
const CRASH_KICK = 1;

// Motion. Angles are per unit shake at the base FOV.
const SWAY_HZ = 0.42;
const RATTLE_HZ = 7.5;
const SWAY_ANGLE = { pitch: 1.5 * DEG, yaw: 1.1 * DEG, roll: 0.45 * DEG };
const RATTLE_ANGLE = { pitch: 0.3 * DEG, yaw: 0.22 * DEG, roll: 0.08 * DEG };
const RATTLE_AIR_FLOOR = 0.35; // rattle share in vacuum relative to dense air

export function createShake() {
  let impulse = 0;
  let continuous = 0;
  let time = 0;
  let air = 1;
  let shake = 0;
  let prevLift = 0;
  let prevMain = 0;
  let wasCrashed = false;

  const _euler = new THREE.Euler();
  const _quat = new THREE.Quaternion();
  const _offset = new THREE.Vector3();

  function engineTrauma(state, env) {
    const power = Math.min(1, 0.8 * state.liftThrottle + 0.8 * state.mainThrottle);
    const airFactor = VACUUM_RUMBLE + (1 - VACUUM_RUMBLE) * Math.sqrt(env.air);
    const groundFactor = 1 + GROUND_BOOST * Math.exp(-Math.max(0, state.altitude) / GROUND_SCALE);
    return ENGINE_TRAUMA * power * airFactor * groundFactor;
  }

  function buffetTrauma(state) {
    return BUFFET_TRAUMA * Math.min(1, Math.max(0, state.q) / Q_FULL);
  }

  // Impulses from throttle surges, ignitions and the crash.
  function detectImpulses(state) {
    const lift = state.liftThrottle;
    const main = state.mainThrottle;
    const rise = Math.max(0, lift - prevLift) + Math.max(0, main - prevMain);
    impulse += rise * SURGE_GAIN;
    if (prevLift < IGNITION_LEVEL && lift >= IGNITION_LEVEL) impulse += IGNITION_KICK;
    if (prevMain < IGNITION_LEVEL && main >= IGNITION_LEVEL) impulse += IGNITION_KICK;
    if (state.crashed && !wasCrashed) impulse += CRASH_KICK;
    impulse = Math.min(1, impulse);
    prevLift = lift;
    prevMain = main;
    wasCrashed = state.crashed;
  }

  return {
    addTrauma(amount) {
      impulse = Math.min(1, impulse + Math.max(0, amount));
    },

    // Advances the trauma model; modeScale weights it for the current viewpoint.
    // Returns the shake intensity 0..1.
    update(frame, dt, modeScale) {
      const { state, env } = frame;
      detectImpulses(state);
      impulse = Math.max(0, impulse - IMPULSE_DECAY * dt);
      const target = Math.min(1, Math.hypot(engineTrauma(state, env), buffetTrauma(state)));
      continuous += (target - continuous) * approach(CONTINUOUS_TAU, dt);
      time += dt;
      air = env.air;
      const trauma = Math.min(1, Math.hypot(continuous * modeScale, impulse * Math.min(1, modeScale + 0.2)));
      shake = trauma * trauma;
      return shake;
    },

    // Rotates (and slightly translates, by up to translateAmp metres) the pose in its own frame.
    apply(pose, translateAmp) {
      if (shake <= 1e-5) return pose;
      const fovScale = Math.min(1.3, pose.fov / RENDER.fov);
      const sway = shake * fovScale;
      const rattle = shake * fovScale * (RATTLE_AIR_FLOOR + (1 - RATTLE_AIR_FLOOR) * air);
      const ts = time * SWAY_HZ;
      const tr = time * RATTLE_HZ;
      const pitch = sway * SWAY_ANGLE.pitch * noise2(ts, 1) + rattle * RATTLE_ANGLE.pitch * noise2(tr, 4);
      const yaw = sway * SWAY_ANGLE.yaw * noise2(ts, 2) + rattle * RATTLE_ANGLE.yaw * noise2(tr, 5);
      const roll = sway * SWAY_ANGLE.roll * noise2(ts, 3) + rattle * RATTLE_ANGLE.roll * noise2(tr, 6);
      _euler.set(pitch, yaw, roll, 'YXZ');
      pose.quaternion.multiply(_quat.setFromEuler(_euler));

      // Heavy translation: mostly vertical heave on the slow sway.
      _offset.set(noise2(ts, 7) * 0.5, noise2(ts, 8), 0).multiplyScalar(shake * translateAmp);
      pose.position.add(_offset.applyQuaternion(pose.quaternion));
      return pose;
    },

    get value() {
      return shake;
    },
  };
}
