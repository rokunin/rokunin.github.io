import { FLIGHT, PLANET, SHIP } from '../config.js';
import { density } from './atmosphere.js';

// Forces and integration for a point-mass ship around a non-rotating point-mass planet.
// All accelerations are per unit mass (m/s^2). Gravity is integrated with leapfrog
// (kick-drift-kick), which is symplectic, so a coasting orbit keeps its energy.

const GROUND_RADIUS = PLANET.radius + SHIP.restHeight;
const CONTACT_TOLERANCE = 1e-3; // metres above the rest height that still count as touching

const dot = (a, b) => a.x * b.x + a.y * b.y;

// Local frame at a position: up (radial) and downrange (tangential, +X at the pad).
function localFrame(pos) {
  const r = Math.hypot(pos.x, pos.y);
  const up = { x: pos.x / r, y: pos.y / r };
  return { r, up, downrange: { x: up.y, y: -up.x } };
}

function gravityAt(pos, r) {
  const k = -PLANET.mu / (r * r * r);
  return { x: k * pos.x, y: k * pos.y };
}

// Thrust from main engines along the bow and lift thrusters along the dorsal axis.
function thrustAccel(state) {
  const main = state.mainThrottle * FLIGHT.mainAccel;
  const lift = state.liftThrottle * FLIGHT.liftAccel;
  const c = Math.cos(state.heading);
  const s = Math.sin(state.heading);
  return { x: main * c - lift * s, y: main * s + lift * c };
}

function dragAccel(vel, rho) {
  const speed = Math.hypot(vel.x, vel.y);
  const k = -FLIGHT.dragCoeff * rho * speed;
  return { x: k * vel.x, y: k * vel.y };
}

function snapToGround(pos, up) {
  pos.x = up.x * GROUND_RADIUS;
  pos.y = up.y * GROUND_RADIUS;
}

function crash(state, up, gLocal) {
  state.crashed = true;
  state.landed = false;
  state.vel.x = 0;
  state.vel.y = 0;
  state.pitchRate = 0;
  state.accel.x = up.x * gLocal;
  state.accel.y = up.y * gLocal;
}

// Free flight: gravity, thrust and drag, then a touchdown check against the ground.
function stepFree(state, felt, dt) {
  const { pos, vel } = state;
  const g0 = gravityAt(pos, localFrame(pos).r);
  vel.x += felt.x * dt + g0.x * dt * 0.5;
  vel.y += felt.y * dt + g0.y * dt * 0.5;
  pos.x += vel.x * dt;
  pos.y += vel.y * dt;
  const after = localFrame(pos);
  const g1 = gravityAt(pos, after.r);
  vel.x += g1.x * dt * 0.5;
  vel.y += g1.y * dt * 0.5;
  state.accel.x = felt.x;
  state.accel.y = felt.y;

  if (after.r >= GROUND_RADIUS) return;

  // Touchdown: too fast is a crash, otherwise the hull settles and only slides along.
  const gLocal = PLANET.mu / (after.r * after.r);
  snapToGround(pos, after.up);
  if (Math.hypot(vel.x, vel.y) > FLIGHT.crashSpeed) {
    crash(state, after.up, gLocal);
    return;
  }
  const radial = dot(vel, after.up);
  if (radial < 0) {
    vel.x -= radial * after.up.x;
    vel.y -= radial * after.up.y;
  }
}

// Ground contact: the cradle (or ground) supports the hull and resists sideways thrust
// with friction up to the weight it carries. Sliding faster than the crash speed tears
// the hull open.
function stepGround(state, felt, frame, dt) {
  const { pos, vel } = state;
  const { up, downrange, r } = frame;
  const gLocal = PLANET.mu / (r * r);
  const normal = gLocal - dot(felt, up);
  const along = dot(felt, downrange);
  const slide = dot(vel, downrange);

  let next = 0;
  let friction = -along; // static case: friction cancels sideways thrust exactly
  if (slide !== 0 || Math.abs(along) > normal) {
    const direction = slide !== 0 ? Math.sign(slide) : Math.sign(along);
    friction = -direction * normal;
    next = slide + (along + friction) * dt;
    if (slide !== 0 && Math.sign(next) !== Math.sign(slide)) next = 0;
  }

  vel.x = downrange.x * next;
  vel.y = downrange.y * next;
  pos.x += vel.x * dt;
  pos.y += vel.y * dt;
  snapToGround(pos, localFrame(pos).up);
  state.accel.x = felt.x + up.x * normal + downrange.x * friction;
  state.accel.y = felt.y + up.y * normal + downrange.y * friction;

  if (Math.abs(next) > FLIGHT.crashSpeed) crash(state, up, gLocal);
}

// Advances position and velocity by one step and updates landed/crashed and accel.
export function advanceFlight(state, dt) {
  const frame = localFrame(state.pos);
  const rho = density(frame.r - PLANET.radius);
  const thrust = thrustAccel(state);
  const drag = dragAccel(state.vel, rho);
  const felt = { x: thrust.x + drag.x, y: thrust.y + drag.y };

  const touching = frame.r <= GROUND_RADIUS + CONTACT_TOLERANCE && dot(state.vel, frame.up) <= 0;
  const gLocal = PLANET.mu / (frame.r * frame.r);
  if (touching && dot(felt, frame.up) <= gLocal) stepGround(state, felt, frame, dt);
  else stepFree(state, felt, dt);

  if (state.crashed) return;
  const now = localFrame(state.pos);
  state.landed = now.r <= GROUND_RADIUS + CONTACT_TOLERANCE && state.vel.x === 0 && state.vel.y === 0;
}
