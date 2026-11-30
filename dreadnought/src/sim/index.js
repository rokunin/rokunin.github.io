import { FLIGHT, PHASE, PLANET, SHIP } from '../config.js';
import { density } from './atmosphere.js';
import { horizonAngle, updateAttitude, updatePitchCommand } from './attitude.js';
import { advanceFlight } from './flightModel.js';
import { orbitExtremes } from './orbit.js';
import { nextPhase } from './phases.js';

// Flight simulation facade. `state` is one object mutated in place for the lifetime of
// the sim (also across reset), so render systems can hold on to the reference.

const G0 = PLANET.surfaceGravity;

function initialState() {
  return {
    t: 0,
    pos: { x: 0, y: PLANET.radius + SHIP.restHeight },
    vel: { x: 0, y: 0 },
    heading: 0,
    pitch: 0,
    pitchRate: 0,
    pitchCmd: 0,
    mainCmd: 0,
    mainThrottle: 0,
    liftCmd: 0,
    liftThrottle: 0,
    altitude: SHIP.restHeight,
    speed: 0,
    vSpeed: 0,
    hSpeed: 0,
    density: density(SHIP.restHeight),
    q: 0,
    accel: { x: 0, y: G0 },
    gLoad: 1,
    apoapsis: SHIP.restHeight,
    periapsis: -PLANET.radius,
    landed: true,
    crashed: false,
    phase: PHASE.PRELAUNCH,
  };
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const THROTTLE_SETTLED = 1e-4; // below this gap the engines are taken to have reached the command

function followCommand(actual, command, timeConstant, dt) {
  const next = actual + (command - actual) * (1 - Math.exp(-dt / timeConstant));
  return Math.abs(command - next) < THROTTLE_SETTLED ? command : next;
}

// Commands move at a fixed rate while held; actual thrust follows with a first-order lag.
function updateThrottles(state, controls, dt) {
  if (controls.cutAll) state.mainCmd = state.liftCmd = 0;
  if (controls.fullAll) state.mainCmd = state.liftCmd = 1;
  state.mainCmd = clamp01(state.mainCmd + (controls.main || 0) * FLIGHT.throttleRate * dt);
  state.liftCmd = clamp01(state.liftCmd + (controls.lift || 0) * FLIGHT.throttleRate * dt);
  state.mainThrottle = followCommand(state.mainThrottle, state.mainCmd, FLIGHT.mainSpool, dt);
  state.liftThrottle = followCommand(state.liftThrottle, state.liftCmd, FLIGHT.liftSpool, dt);
}

// Quantities derived from position and velocity, kept current every step.
function updateDerived(state) {
  const { pos, vel, accel } = state;
  const r = Math.hypot(pos.x, pos.y);
  state.altitude = r - PLANET.radius;
  state.speed = Math.hypot(vel.x, vel.y);
  state.vSpeed = (vel.x * pos.x + vel.y * pos.y) / r;
  state.hSpeed = (vel.x * pos.y - vel.y * pos.x) / r;
  state.density = density(state.altitude);
  state.q = 0.5 * state.density * state.speed * state.speed;
  state.gLoad = Math.hypot(accel.x, accel.y) / G0;
  state.heading = horizonAngle(pos) + state.pitch;

  if (state.landed || state.crashed) {
    state.apoapsis = state.altitude;
    state.periapsis = -PLANET.radius;
  } else {
    const { apoapsis, periapsis } = orbitExtremes(pos, vel);
    state.apoapsis = apoapsis;
    state.periapsis = periapsis;
  }
}

export function createSim() {
  const state = initialState();

  function step(controls, dt) {
    if (state.crashed) return;
    updateThrottles(state, controls, dt);
    updatePitchCommand(state, controls.pitch || 0, dt);
    updateAttitude(state, dt);
    advanceFlight(state, dt);
    updateDerived(state);
    state.phase = nextPhase(state.phase, state);
    state.t += dt;
  }

  // Restores the pad state in place, keeping every object reference.
  function reset() {
    const fresh = initialState();
    for (const key of Object.keys(fresh)) {
      const value = fresh[key];
      if (value && typeof value === 'object') Object.assign(state[key], value);
      else state[key] = value;
    }
  }

  return { state, step, reset };
}
