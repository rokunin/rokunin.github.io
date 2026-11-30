import * as THREE from 'three';
import { createParticlePool } from './particles.js';
import { RENDER_ORDER } from './renderOrder.js';

// Fire and dust thrown out where the lift plumes hit the ground. Particles live in the pad
// frame, so the clouds stay put (and keep rolling) after the ship has climbed away.
const CAPACITY = 14000;
const MAX_SPAWN_PER_FRAME = 450;
const RATES = [22, 24, 6]; // flame, dust wall, billow: per second per engine at full strength
const BURST = { flame: 110, dust: 70 }; // per engine on ignition
const GLOW_RADIUS = 750;
const GLOW_GAIN = 0.9; // fire light on the smoke at full thrust

const rand = (a, b) => a + Math.random() * (b - a);

// Reusable spawn specs (mutated before each spawn, never reallocated).
const flameSpec = { life: 0, size0: 0, size1: 0, tau: 2.5, rise: 3, heat: 1, cool: 0, opacity: 0.28 };
const dustSpec = { life: 0, size0: 0, size1: 0, tau: 0, rise: 0, heat: 0.4, cool: 3, opacity: 0.85 };

export function createGroundBlast(pad) {
  const pool = createParticlePool({ name: 'fx-ground-blast', capacity: CAPACITY, parent: pad.root, renderOrder: RENDER_ORDER.smoke });
  pool.uniforms.uGlowRadius.value = GLOW_RADIUS;
  pool.uniforms.uGround.value = 1;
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
    flameSpec.size0 = rand(22, 40);
    flameSpec.size1 = rand(110, 200);
    flameSpec.cool = rand(1.0, 2.0);
    const p = impact.point;
    pool.spawn(p.x + c * r0, rand(8, 20), p.z + s * r0, c * speed, rand(2, 12), s * speed, flameSpec, time);
  }

  // Dust and smoke. A "wall" puff starts at the impact and rolls outward for hundreds of
  // metres; a "billow" puff starts out at the rolling front and towers up, giving the wall
  // its height without burying the hull above the impact.
  function spawnDust(impact, time, speedScale, billow) {
    const a = Math.random() * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const r0 = billow ? rand(120, 320) : rand(10, 50);
    const speed = (billow ? rand(30, 70) : rand(70, 160)) * speedScale;
    dustSpec.life = rand(30, 55);
    dustSpec.size0 = billow ? rand(40, 60) : rand(20, 35);
    dustSpec.size1 = billow ? rand(150, 240) : rand(90, 190);
    dustSpec.tau = rand(7, 12);
    dustSpec.rise = billow ? rand(2, 4) : rand(0.5, 2);
    dustSpec.heat = billow ? 0.15 : 0.22;
    const vy = billow ? rand(5, 14) : rand(2, 9);
    const p = impact.point;
    pool.spawn(p.x + c * r0, rand(5, 20), p.z + s * r0, c * speed, vy, s * speed, dustSpec, time);
  }

  function emit(impact, kind, count, time) {
    for (let n = 0; n < count && budget > 0; n++, budget--) {
      const speedScale = 0.5 + 0.5 * impact.strength;
      if (kind === 0) spawnFlame(impact, time, speedScale);
      else spawnDust(impact, time, speedScale, kind === 2);
    }
  }

  function emitContinuous(impacts, simDt, time) {
    for (let kind = 0; kind < 3; kind++) {
      for (const impact of impacts) {
        if (impact.strength <= 0.01) continue;
        carry[kind] += RATES[kind] * impact.strength * simDt;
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
