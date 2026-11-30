import { FLIGHT } from '../config.js';

// Below this error the slew switches from the time-optimal braking curve to a gentle
// exponential settle (rate = error * SETTLE_GAIN), which removes overshoot and chatter.
const SETTLE_GAIN = 0.8; // 1/s

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Angle of the local horizon (direction of downrange travel) at a sim position.
// At the pad (0, R) this is 0, i.e. +X.
export function horizonAngle(pos) {
  return Math.atan2(-pos.x, pos.y);
}

// The pitch axis moves the commanded pitch at FLIGHT.pitchCmdRate within the limits.
export function updatePitchCommand(state, axis, dt) {
  if (!axis) return;
  state.pitchCmd = clamp(state.pitchCmd + axis * FLIGHT.pitchCmdRate * dt, FLIGHT.pitchMin, FLIGHT.pitchMax);
}

// Rate the flight computer wants for a given pitch error: a rate it can brake from in
// time using half the acceleration limit (the reserve absorbs lag, so no overshoot),
// capped by the rate limit and by the exponential settle near the target.
function desiredRate(error) {
  const magnitude = Math.min(
    FLIGHT.pitchMaxRate,
    Math.sqrt(FLIGHT.pitchMaxAccel * Math.abs(error)),
    SETTLE_GAIN * Math.abs(error),
  );
  return Math.sign(error) * magnitude;
}

// Slews pitch (relative to the local horizon) toward the target with rate and
// acceleration limits. While landed the cradle holds the hull level.
export function updateAttitude(state, dt) {
  const target = state.landed ? 0 : state.pitchCmd;
  const wanted = desiredRate(target - state.pitch);
  const maxChange = FLIGHT.pitchMaxAccel * dt;
  state.pitchRate += clamp(wanted - state.pitchRate, -maxChange, maxChange);
  state.pitch += state.pitchRate * dt;
  state.heading = horizonAngle(state.pos) + state.pitch;
}
