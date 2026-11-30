import { ATMOSPHERE, ORBIT, PHASE, SHIP } from '../config.js';

// Hysteresis bands keep the phase from flickering when the ship sits on a boundary.
const LIFTOFF_CEILING = 2_000;
const LIFTOFF_BAND = 200;
const ATMOSPHERE_BAND = 500;
const PERIAPSIS_BAND = 1_000;
const IDLE_THROTTLE = 0.01;
const GROUND_TOLERANCE = 0.01; // metres above the rest height that still count as on the ground

function isIdle(state) {
  return state.mainCmd === 0 && state.liftCmd === 0 && state.mainThrottle < IDLE_THROTTLE && state.liftThrottle < IDLE_THROTTLE;
}

function wasAbove(prev) {
  return prev === PHASE.SPACE || prev === PHASE.ORBIT;
}

function isOrbit(prev, state) {
  const needed = prev === PHASE.ORBIT ? ORBIT.safePeriapsis - PERIAPSIS_BAND : ORBIT.safePeriapsis;
  return state.periapsis >= needed && state.altitude > ATMOSPHERE.height;
}

function isAboveAtmosphere(prev, state) {
  const edge = wasAbove(prev) ? ATMOSPHERE.height - ATMOSPHERE_BAND : ATMOSPHERE.height;
  return state.altitude > edge;
}

function isLowAltitude(prev, state) {
  const ceiling = prev === PHASE.LIFTOFF ? LIFTOFF_CEILING + LIFTOFF_BAND : LIFTOFF_CEILING - LIFTOFF_BAND;
  return state.altitude < ceiling;
}

// Phase for the current state, given the previous phase.
export function nextPhase(prev, state) {
  if (state.crashed) return PHASE.CRASHED;
  const onGround = state.landed || state.altitude <= SHIP.restHeight + GROUND_TOLERANCE;
  if (onGround) return isIdle(state) ? PHASE.PRELAUNCH : PHASE.IGNITION;
  if (isOrbit(prev, state)) return PHASE.ORBIT;
  if (isAboveAtmosphere(prev, state)) return PHASE.SPACE;
  if (isLowAltitude(prev, state)) return PHASE.LIFTOFF;
  return PHASE.ASCENT;
}
