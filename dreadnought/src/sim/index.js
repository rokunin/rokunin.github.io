import { PHASE, PLANET, SHIP } from '../config.js';

// STUB — replaced by the flight-model agent. Keeps the ship parked on the pad.
export function createSim() {
  const state = {
    t: 0, pos: { x: 0, y: PLANET.radius + SHIP.restHeight }, vel: { x: 0, y: 0 },
    heading: 0, pitch: 0, pitchRate: 0, pitchCmd: 0,
    mainCmd: 0, mainThrottle: 0, liftCmd: 0, liftThrottle: 0,
    altitude: SHIP.restHeight, speed: 0, vSpeed: 0, hSpeed: 0,
    density: 1.2, q: 0, accel: { x: 0, y: 0 }, gLoad: 1,
    apoapsis: 0, periapsis: -PLANET.radius, landed: true, crashed: false, phase: PHASE.PRELAUNCH,
  };
  return { state, step() {}, reset() {} };
}
