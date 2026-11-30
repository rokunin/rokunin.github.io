import { ATMOSPHERE, ORBIT, PHASE } from '../config.js';

// Pure guidance logic: sim state → { key, warn } where key indexes strings.HINTS.
// It walks a first-time player from the pad to orbit and calls out real mistakes.
// No DOM, no three.js: runs in Node for testing.

const DEG = Math.PI / 180;
export const TARGET_APOAPSIS = 60_000; // the apoapsis the hints ask for before coasting
const PITCH_GOAL = 18 * DEG; // below this commanded pitch the player is told to raise the bow
const PITCH_STEEP = 65 * DEG; // above this, with little horizontal speed, ask to lower the bow
const LEVEL_TOLERANCE = 12 * DEG; // the bow counts as level within this of the horizon
const ENGINE_ON = 0.05; // command above this counts as an engine left running
const SINK_RATE = -15; // m/s; sinking faster than this near the ground is a warning
const SINK_ALTITUDE = 4000;
const CLIMB_ALTITUDE = 1200; // during LIFTOFF, first just climb clear of the cradle
const NEAR_APOAPSIS = 4000; // within this of apoapsis it is time to circularise
const SLOW_CLIMB = 60; // m/s; vertical speed below this also counts as near the top

function hint(key, warn = false) {
  return { key, warn };
}

function enginesOn(s) {
  return s.mainCmd > ENGINE_ON || s.liftCmd > ENGINE_ON;
}

// Mistakes that override the normal walkthrough while flying.
function warning(s) {
  if (s.apoapsis === Infinity) return hint('warnEscape', true);
  if (!s.landed && s.altitude < SINK_ALTITUDE && s.vSpeed < SINK_RATE) return hint('warnSinking', true);
  const fallingBack = s.vSpeed < 0 && s.apoapsis < ATMOSPHERE.height;
  if (fallingBack && s.altitude > SINK_ALTITUDE) return hint('warnFalling', true);
  return null;
}

function liftoffHint(s) {
  if (s.altitude < CLIMB_ALTITUDE && s.pitchCmd < PITCH_GOAL) return hint('liftoffClimb');
  if (s.pitchCmd < PITCH_GOAL) return hint('liftoffPitch');
  if (s.mainCmd < 0.5) return hint('liftoffMain');
  return hint('liftoffGo');
}

function ascentHint(s) {
  if (s.apoapsis >= TARGET_APOAPSIS) return hint(enginesOn(s) ? 'ascentCut' : 'ascentCoast');
  if (s.mainCmd < 0.5 && s.pitchCmd >= PITCH_GOAL) return hint('liftoffMain');
  if (s.pitch > PITCH_STEEP && s.hSpeed < s.vSpeed) return hint('ascentPitchDown');
  return hint('ascentBuild');
}

function spaceHint(s) {
  if (s.apoapsis < TARGET_APOAPSIS && s.vSpeed > 0 && s.periapsis < 0) return ascentHint(s);
  const nearTop = s.apoapsis - s.altitude < NEAR_APOAPSIS || s.vSpeed < SLOW_CLIMB;
  if (!nearTop) return hint(enginesOn(s) ? 'ascentCut' : 'spaceCoast');
  if (Math.abs(s.pitch) > LEVEL_TOLERANCE && s.mainCmd < ENGINE_ON) return hint('spaceLevel');
  return hint('spaceBurn');
}

export function hintFor(s) {
  switch (s.phase) {
    case PHASE.CRASHED:
      return hint('crashed', true);
    case PHASE.ORBIT:
      return hint(enginesOn(s) ? 'orbit' : 'orbitIdle');
    case PHASE.PRELAUNCH:
      return hint(s.liftCmd > ENGINE_ON ? 'prelaunchSpool' : 'prelaunch');
    case PHASE.IGNITION:
      return hint('ignition');
    default:
      break;
  }
  const warn = warning(s);
  if (warn) return warn;
  if (s.phase === PHASE.LIFTOFF) return liftoffHint(s);
  if (s.phase === PHASE.SPACE) return spaceHint(s);
  return ascentHint(s);
}

// True when periapsis has cleared the safe-orbit altitude.
export function periapsisSafe(s) {
  return Number.isFinite(s.periapsis) && s.periapsis >= ORBIT.safePeriapsis;
}
