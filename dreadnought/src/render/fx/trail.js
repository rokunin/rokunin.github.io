import * as THREE from 'three';
import { PLANET, SHIP } from '../../config.js';
import { createParticlePool } from './particles.js';
import { RENDER_ORDER } from './renderOrder.js';

// Smoke and vapour column left along the flight path while in the atmosphere.
// Trail points are sim coordinates (double precision in JS), stored relative to a fixed sim
// anchor (the pad); the pool's root is placed at anchor - ship position every frame.
const CAPACITY = 6000;
const SPACING = 28; // metres of flight between puffs
const MAX_PER_FRAME = 90;
const ANCHOR = { x: 0, y: PLANET.radius };
const MAIN_SOURCE = [-800 - 450, 0]; // ship frame (x, y): behind the stern, inside the plume
const LIFT_SOURCE = [-50, SHIP.keelY - 280]; // below the keel

const spec = { life: 0, size0: 0, size1: 0, tau: 30, rise: 0, heat: 0.3, cool: 2.5, opacity: 0 };
const rand = (a, b) => a + Math.random() * (b - a);

export function createTrail(scene) {
  const root = new THREE.Group();
  root.name = 'fx-trail-root';
  scene.add(root);
  const pool = createParticlePool({ name: 'fx-trail', capacity: CAPACITY, parent: root, renderOrder: RENDER_ORDER.smoke });
  pool.uniforms.uGlowRadius.value = 500;
  const last = { x: 0, y: 0 }; // last emission point, sim coordinates relative to the anchor
  let hasLast = false;
  const source = { x: 0, y: 0 };

  // Exhaust point in sim coordinates, blended between the stern and the keel by throttle.
  function exhaustPoint(state, out) {
    const wMain = state.mainThrottle;
    const wLift = state.liftThrottle * 0.8;
    const sum = wMain + wLift || 1;
    const lx = (MAIN_SOURCE[0] * wMain + LIFT_SOURCE[0] * wLift) / sum;
    const ly = (MAIN_SOURCE[1] * wMain + LIFT_SOURCE[1] * wLift) / sum;
    const c = Math.cos(state.heading);
    const s = Math.sin(state.heading);
    out.x = state.pos.x + lx * c - ly * s - ANCHOR.x;
    out.y = state.pos.y + lx * s + ly * c - ANCHOR.y;
    return out;
  }

  function puff(x, y, strength, air, time) {
    spec.life = rand(160, 260);
    spec.size0 = rand(70, 120) * (1 + (1 - air) * 2);
    spec.size1 = rand(380, 650) * (1 + (1 - air) * 2);
    spec.opacity = 0.7 * strength * Math.min(1, air * 3);
    spec.heat = 0.25 * strength;
    pool.spawn(x + rand(-25, 25), y + rand(-25, 25), rand(-25, 25), rand(-3, 3), rand(-2, 2), rand(-3, 3), spec, time);
  }

  function emitAlongPath(state, env, time) {
    const strength = Math.max(state.mainThrottle, state.liftThrottle);
    exhaustPoint(state, source);
    if (strength < 0.03 || env.air < 0.01 || !hasLast) {
      last.x = source.x;
      last.y = source.y;
      hasLast = true;
      return;
    }
    const dx = source.x - last.x;
    const dy = source.y - last.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.min(Math.floor(dist / SPACING), MAX_PER_FRAME);
    if (steps === 0) return;
    for (let i = 1; i <= steps; i++) puff(last.x + (dx * i) / steps, last.y + (dy * i) / steps, strength, env.air, time);
    last.x = source.x;
    last.y = source.y;
  }

  return {
    update(frame, fxTime, shading) {
      const { state, env } = frame;
      root.position.set(ANCHOR.x - state.pos.x, ANCHOR.y - state.pos.y, 0);
      emitAlongPath(state, env, fxTime);
      pool.upload();
      shading.apply(pool.uniforms, fxTime);
      pool.uniforms.uGlowPos.value.set(source.x, source.y, 0);
      pool.uniforms.uGlow.value = 2.5 * Math.max(state.mainThrottle, state.liftThrottle) * env.air;
    },
    clear() { pool.clear(); hasLast = false; },
  };
}
