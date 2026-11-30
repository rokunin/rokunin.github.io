// Flies scripted ascents through the public createSim() API and prints what happened.
// Usage: node tools/ascent-check.mjs
import { ATMOSPHERE, FLIGHT, ORBIT, PHASE, PLANET, SHIP, SIM } from '../src/config.js';
import { orbitExtremes, specificEnergy } from '../src/sim/orbit.js';
import { createSim } from '../src/sim/index.js';

const deg = Math.PI / 180;
const fmt = (v, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : String(v));
let failures = 0;

function check(ok, label) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}`);
  if (!ok) failures++;
}

// Turns a target value into a held axis, the way a player taps a key toward a setting.
function axisToward(target, current, tolerance) {
  if (target > current + tolerance) return 1;
  if (target < current - tolerance) return -1;
  return 0;
}

// Runs a pilot function each step until it returns 'done', the sim crashes, or time runs out.
function fly(sim, pilot, maxTime) {
  const s = sim.state;
  const log = [];
  let lastPhase = s.phase;
  const note = (text) =>
    log.push(`  t=${fmt(s.t, 1).padStart(6)}s  ${text.padEnd(44)} [alt ${fmt(s.altitude / 1000, 1)} km, v ${fmt(s.hSpeed)}/${fmt(s.vSpeed)} m/s h/v]`);
  while (s.t < maxTime) {
    const controls = { main: 0, lift: 0, pitch: 0, cutAll: false, fullAll: false };
    if (pilot(s, controls, note) === 'done') break;
    sim.step(controls, SIM.step);
    if (s.phase !== lastPhase) {
      note(`phase ${s.phase.padEnd(9)} q ${fmt(s.q / 1000, 1)} kPa  ap ${fmt(s.apoapsis / 1000, 1)} pe ${fmt(s.periapsis / 1000, 1)} km`);
      lastPhase = s.phase;
    }
    if (s.crashed) break;
  }
  return log;
}

// Ascent plan for the competent pilot: lift off on the dorsal thrusters, pitch over, bring
// in the main engines, cut short of the target apoapsis, coast, circularise near apoapsis.
const TARGET_APOAPSIS = 55_000;
const CUT_LEAD = 10_000; // the spool-down tail after the cut still raises apoapsis this much
const PITCH_START = 55 * deg; // steep through the thick air...
const PITCH_END = 0; // ...flattening to the horizon at PITCH_END_ALT
const PITCH_END_ALT = 40_000;
const CIRC_OVERSHOOT = 10; // m/s above circular speed, so periapsis ends at the burn point

function competentPilot() {
  let stage = 'lift';
  let maxQ = 0;
  let maxG = 0;
  let orbitAt = NaN;
  const pilot = (s, c, note) => {
    if (s.phase === PHASE.ORBIT && Number.isNaN(orbitAt)) orbitAt = s.t;
    maxQ = Math.max(maxQ, s.q);
    maxG = Math.max(maxG, s.gLoad);
    let main = 0;
    let lift = 0;
    let pitch = 0;
    if (stage === 'lift') {
      lift = 1;
      if (s.altitude > SHIP.restHeight + 30) (stage = 'pitch'), note('pitch over, main engines up');
    } else if (stage === 'pitch' || stage === 'burn') {
      lift = 1;
      main = 1;
      stage = 'burn';
      pitch = PITCH_START - Math.min(1, s.altitude / PITCH_END_ALT) * (PITCH_START - PITCH_END);
      if (s.apoapsis > TARGET_APOAPSIS - CUT_LEAD) (stage = 'coast'), note(`cut engines, apoapsis ${fmt(s.apoapsis / 1000, 1)} km`);
    } else if (stage === 'coast') {
      // Coast to apoapsis; start the burn so that about half of it lies before apoapsis.
      const r = PLANET.radius + s.apoapsis;
      const burnTime = (Math.sqrt(PLANET.mu / r) - s.hSpeed * ((PLANET.radius + s.altitude) / r)) / FLIGHT.mainAccel;
      const timeToApoapsis = s.vSpeed / (PLANET.mu / r ** 2);
      if (s.altitude > ATMOSPHERE.height && timeToApoapsis < burnTime / 2 + FLIGHT.mainSpool) (stage = 'circ'), note('circularisation burn');
    } else if (stage === 'circ') {
      // Burn prograde, pitching so vertical thrust cancels gravity left over after
      // centrifugal lift, and damps the remaining climb or fall.
      main = 1;
      const r = PLANET.radius + s.altitude;
      const vertical = PLANET.mu / (r * r) - (s.hSpeed * s.hSpeed) / r - s.vSpeed * 0.1;
      pitch = Math.asin(Math.max(-0.35, Math.min(0.5, vertical / FLIGHT.mainAccel)));
      // Cut early: after the cut the spooling engines still add throttle * accel * spool.
      const tail = s.mainThrottle * FLIGHT.mainAccel * FLIGHT.mainSpool;
      const done = s.periapsis > ORBIT.safePeriapsis || s.speed > Math.sqrt(PLANET.mu / r) - tail + CIRC_OVERSHOOT;
      if (done && s.altitude > ORBIT.safePeriapsis) (stage = 'done'), note(`cut engines, pe ${fmt(s.periapsis / 1000, 1)} km`);
    } else {
      return s.phase === PHASE.ORBIT && s.mainThrottle < 0.02 ? 'done' : undefined;
    }
    c.main = axisToward(main, s.mainCmd, 0.01);
    c.lift = axisToward(lift, s.liftCmd, 0.01);
    c.pitch = axisToward(pitch, s.pitchCmd, 0.2 * deg);
    if (stage === 'done') c.cutAll = true;
  };
  pilot.stats = () => ({ maxQ, maxG, orbitAt });
  return pilot;
}

function scenarioCompetent() {
  console.log('\nCompetent scripted ascent');
  const sim = createSim();
  const pilot = competentPilot();
  const log = fly(sim, pilot, 600);
  console.log(log.join('\n'));
  const s = sim.state;
  const { maxQ, maxG, orbitAt } = pilot.stats();
  console.log(`  max q ${fmt(maxQ / 1000, 1)} kPa, max g ${fmt(maxG, 2)}, final ap ${fmt(s.apoapsis / 1000, 1)} km pe ${fmt(s.periapsis / 1000, 1)} km`);
  check(s.phase === PHASE.ORBIT, `reached ORBIT at t=${fmt(orbitAt, 1)} s`);
  check(orbitAt >= 120 && orbitAt <= 210, 'orbit time within 2 to 3.5 minutes');
  return sim;
}

// Coasting in orbit for 10 minutes must not drift: energy and orbit shape stay put.
function scenarioCoast(sim) {
  console.log('\nCoast 10 minutes in orbit');
  const s = sim.state;
  while ((s.mainThrottle > 0 || s.liftThrottle > 0) && !s.crashed) sim.step({ main: 0, lift: 0, pitch: 0, cutAll: true }, SIM.step);
  const e0 = specificEnergy(s.pos, s.vel);
  const before = orbitExtremes(s.pos, s.vel);
  let worst = 0;
  const end = s.t + 600;
  while (s.t < end && !s.crashed) {
    sim.step({ main: 0, lift: 0, pitch: 0 }, SIM.step);
    worst = Math.max(worst, Math.abs(specificEnergy(s.pos, s.vel) - e0) / Math.abs(e0));
  }
  const after = orbitExtremes(s.pos, s.vel);
  console.log(`  worst relative energy error ${worst.toExponential(2)}`);
  console.log(`  ap ${fmt(before.apoapsis)} -> ${fmt(after.apoapsis)} m, pe ${fmt(before.periapsis)} -> ${fmt(after.periapsis)} m`);
  check(worst < 1e-4, 'energy conserved while coasting');
  check(Math.abs(after.periapsis - before.periapsis) < 200, 'periapsis drift under 200 m');
  check(s.phase === PHASE.ORBIT, 'still in ORBIT');
}

// Lift thrusters alone must hover at the balance throttle and climb slowly above it.
function scenarioHover() {
  console.log('\nLift thrusters only');
  const sim = createSim();
  const s = sim.state;
  const localG = () => PLANET.mu / (PLANET.radius + s.altitude) ** 2;
  const hoverCmd = () => localG() / FLIGHT.liftAccel;
  // Climb to about 800 m and settle there with a vertical-speed controller.
  fly(sim, (st, c) => {
    const wantedV = Math.max(-8, Math.min(8, (800 - st.altitude) / 30));
    c.lift = axisToward(hoverCmd() + (wantedV - st.vSpeed) * 0.03, st.liftCmd, 0.002);
  }, 90);
  // Then hold exactly the balance command: vertical speed must stay put.
  const cmd = hoverCmd();
  const hold = (st, c) => void (c.lift = axisToward(cmd, st.liftCmd, 0.0015));
  fly(sim, hold, 105);
  const alt0 = s.altitude;
  const v0 = s.vSpeed;
  fly(sim, hold, 135);
  console.log(`  hover cmd ${fmt(cmd, 3)}: alt ${fmt(alt0)} -> ${fmt(s.altitude)} m, vSpeed ${fmt(v0, 2)} -> ${fmt(s.vSpeed, 2)} m/s over 30 s`);
  check(Math.abs(s.vSpeed - v0) < 1 && !s.landed, 'hover balance holds (vSpeed change < 1 m/s)');
  fly(sim, (st, c) => void (c.lift = 1), 180);
  console.log(`  full lift for 60 s: alt ${fmt(s.altitude)} m, vSpeed ${fmt(s.vSpeed, 1)} m/s, phase ${s.phase}`);
  check(s.vSpeed > 20 && s.vSpeed < 150, 'full lift climbs slowly');
}

// Careless flying must end in a believable failure, not numerical nonsense.
function scenarioCareless(label, pilot, maxTime) {
  console.log(`\nCareless: ${label}`);
  const sim = createSim();
  const log = fly(sim, pilot, maxTime);
  console.log(log.slice(-4).join('\n'));
  const s = sim.state;
  const sane = [s.pos.x, s.pos.y, s.vel.x, s.vel.y, s.heading].every(Number.isFinite);
  console.log(`  end t=${fmt(s.t)}s phase ${s.phase}, alt ${fmt(s.altitude)} m, v ${fmt(s.speed)} m/s, pe ${fmt(s.periapsis / 1000, 1)} km`);
  check(sane && s.phase !== PHASE.ORBIT, 'fails without reaching orbit, state finite');
}

function scenarioReset(sim) {
  console.log('\nReset');
  const ref = sim.state;
  const pos = ref.pos;
  sim.reset();
  check(sim.state === ref && ref.pos === pos && ref.landed && ref.phase === PHASE.PRELAUNCH && ref.t === 0, 'reset restores pad state in place');
}

function scenarioPad() {
  console.log('\nOn the pad');
  const sim = createSim();
  for (let i = 0; i < 240; i++) sim.step({ main: 0, lift: 0, pitch: 1 }, SIM.step);
  const s = sim.state;
  check(s.landed && s.phase === PHASE.PRELAUNCH && Math.abs(s.gLoad - 1) < 1e-3 && s.pitch === 0, 'resting: landed, PRELAUNCH, 1 g, hull level');
}

scenarioPad();
const orbitSim = scenarioCompetent();
scenarioCoast(orbitSim);
scenarioHover();
scenarioCareless('full main engines flat on the pad', (s, c) => void (c.main = 1), 60);
scenarioCareless('all engines full (Z) on the pad, never pitching', (s, c) => void (c.fullAll = s.t === 0), 300);
scenarioCareless('lift off, then full main without pitching', (s, c) => {
  c.lift = axisToward(s.altitude > 300 ? 0.75 : 1, s.liftCmd, 0.01);
  if (s.altitude > 300) c.main = 1;
}, 300);
scenarioCareless('climb on lift thrusters, cut everything at 800 m', (s, c) => {
  if (s.altitude < 800 && s.vSpeed >= 0) c.lift = 1;
  else c.cutAll = true;
}, 120);
scenarioCareless('pitched straight up, main engines full', (s, c) => {
  c.lift = 1;
  if (s.altitude > 300) (c.main = 1), (c.pitch = 1);
}, 300);
scenarioReset(orbitSim);

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exitCode = failures ? 1 : 0;
