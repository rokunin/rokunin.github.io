import * as THREE from 'three';
import { createParticlePool } from './particles.js';

// Fire and dust thrown out where the lift plumes hit the ground. Particles live in the pad
// frame, so the clouds stay put (and keep rolling) after the ship has climbed away.
const CAPACITY = 14000;
const MAX_SPAWN_PER_FRAME = 450;
const RATE = { flame: 34, dust: 26, column: 4 }; // per second per engine at full strength
const BURST = { flame: 110, dust: 70 }; // per engine on ignition
const GLOW_RADIUS = 750;
const GLOW_GAIN = 0.9; // fire light on the smoke at full thrust

const rand = (a, b) => a + Math.random() * (b - a);

// Reusable spawn specs (mutated before each spawn, never reallocated).
const flameSpec = { life: 0, size0: 0, size1: 0, tau: 2.5, rise: 3, heat: 1, cool: 0, opacity: 0.5 };
const dustSpec = { life: 0, size0: 0, size1: 0, tau: 0, rise: 0, heat: 0.4, cool: 3, opacity: 0.85 };

export function createGroundBlast(pad) {
  const pool = createParticlePool({ capacity: CAPACITY, parent: pad.root, renderOrder: 1 });
  pool.uniforms.uGlowRadius.value = GLOW_RADIUS;
  const carry = new Float32Array(3); // fractional emission carried between frames per kind
  const glowPos = new THREE.Vector3();
  let glow = 0;
  let armed = true;
  let budget = 0;

  // Fire sheet racing out along the surface from the impact point.
  function spawnFlame(impact, time, speedScale) {
    const a = Math.random() * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const r0 = impact.radius * rand(0.3, 1.6);
    const speed = rand(80, 170) * speedScale;
    flameSpec.life = rand(2.2, 4.5);
    flameSpec.size0 = rand(18, 34);
    flameSpec.size1 = rand(90, 170);
    flameSpec.cool = rand(1.0, 2.0);
    const p = impact.point;
    pool.spawn(p.x + c * r0, rand(8, 20), p.z + s * r0, c * speed, rand(2, 12), s * speed, flameSpec, time);
  }

  // Dust and smoke: a wall that rolls outward for hundreds of metres, or a rising column.
  function spawnDust(impact, time, speedScale, column) {
    const a = Math.random() * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const r0 = rand(10, 50);
    const speed = (column ? rand(8, 25) : rand(45, 115)) * speedScale;
    dustSpec.life = rand(28, 50);
    dustSpec.size0 = rand(25, 45);
    dustSpec.size1 = column ? rand(200, 300) : rand(150, 320);
    dustSpec.tau = rand(6, 11);
    dustSpec.rise = column ? rand(3, 6) : rand(0.8, 3);
    dustSpec.heat = column ? 0.55 : 0.4;
    const vy = column ? rand(15, 35) : rand(3, 16);
    const p = impact.point;
    pool.spawn(p.x + c * r0, rand(8, 20), p.z + s * r0, c * speed, vy, s * speed, dustSpec, time);
  }

  function emit(impact, kind, count, time) {
    for (let n = 0; n < count && budget > 0; n++, budget--) {
      const speedScale = 0.5 + 0.5 * impact.strength;
      if (kind === 0) spawnFlame(impact, time, speedScale);
      else spawnDust(impact, time, speedScale, kind === 2);
    }
  }

  function emitContinuous(impacts, simDt, time) {
    const rates = [RATE.flame, RATE.dust, RATE.column];
    for (let kind = 0; kind < 3; kind++) {
      for (const impact of impacts) {
        if (impact.strength <= 0.01) continue;
        carry[kind] += rates[kind] * impact.strength * simDt;
        const whole = Math.floor(carry[kind]);
        carry[kind] -= whole;
        emit(impact, kind, whole, time);
      }
    }
  }

  // A distinct first burst when the thrusters light with the ship on or near the ground.
  function maybeBurst(impacts, total, time) {
    if (total < 0.02) armed = true;
    if (!armed || total < 0.12 * impacts.length) return;
    armed = false;
    for (const impact of impacts) {
      if (impact.strength <= 0.01) continue;
      emit(impact, 0, BURST.flame, time);
      emit(impact, 1, BURST.dust, time);
    }
  }

  function updateGlow(impacts, total, realDt) {
    if (total > 0.01) {
      glowPos.set(0, 0, 0);
      for (const impact of impacts) glowPos.addScaledVector(impact.point, impact.strength / total);
      glowPos.y = 0;
    }
    // Rises fast with the fire, then lingers as the clouds keep glowing.
    const target = total / impacts.length;
    glow += (target - glow) * (1 - Math.exp(-realDt / (target > glow ? 0.3 : 4)));
  }

  return {
    pool,
    get glow() { return glow; },
    update({ dt, timeWarp }, impacts, fxTime, shading) {
      const simDt = Math.min(dt * timeWarp, 0.4);
      let total = 0;
      for (const impact of impacts) total += impact.strength;
      budget = MAX_SPAWN_PER_FRAME;
      maybeBurst(impacts, total, fxTime);
      emitContinuous(impacts, simDt, fxTime);
      updateGlow(impacts, total, dt);
      pool.upload();
      shading.apply(pool.uniforms, fxTime);
      pool.uniforms.uGlowPos.value.copy(glowPos);
      pool.uniforms.uGlow.value = glow * GLOW_GAIN;
    },
    clear() { pool.clear(); glow = 0; armed = true; },
  };
}
