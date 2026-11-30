// Flies scripted ascents through the public createSim() API and prints what happened.
// Usage: node tools/ascent-check.mjs
import { FLIGHT, ORBIT, PHASE, PLANET, SIM } from '../src/config.js';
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
  const note = (text) => log.push(`  t=${fmt(s.t, 1).padStart(6)}s  ${text}`);
  while (s.t < maxTime) {
    const controls = { main: 0, lift: 0, pitch: 0, cutAll: false, fullAll: false };
    if (pilot(s, controls, note) === 'done') break;
    sim.step(controls, SIM.step);
    if (s.phase !== lastPhase) {
      note(`phase ${s.phase.padEnd(9)} alt ${fmt(s.altitude / 1000, 1)} km  v ${fmt(s.speed)} m/s  q ${fmt(s.q / 1000, 1)} kPa`);
      lastPhase = s.phase;
    }
    if (s.crashed) break;
  }
  return log;
}

// A competent ascent: lift off on the dorsal thrusters, pitch over, bring in the main
// engines, cut at the target apoapsis, coast, then circularise near apoapsis.
function competentPilot() {
  let stage = 'lift';
  let maxQ = 0;
  let maxG = 0;
  const pilot = (s, c, note) => {
    maxQ = Math.max(maxQ, s.q);
    maxG = Math.max(maxG, s.gLoad);
    let main = 0;
    let lift = 0;
    let pitch = 0;
    if (stage === 'lift') {
      lift = 1;
      if (s.altitude > 400) (stage = 'pitch'), note('pitch over, main engines up');
    } else if (stage === 'pitch' || stage === 'burn') {
      lift = 1;
      main = 1;
      stage = 'burn';
      // Pitch program: steep through the thick air, flattening as the air thins.
      pitch = 45 * deg - Math.min(1, s.altitude / 35_000) * 35 * deg;
      if (s.apoapsis > 62_000) (stage = 'coast'), note(`cut engines, apoapsis ${fmt(s.apoapsis / 1000, 1)} km`);
    } else if (stage === 'coast') {
      main = 0;
      lift = 0;
      pitch = 0;
      if (s.vSpeed < 60 && s.altitude > 45_000) (stage = 'circ'), note('circularisation burn');
    } else if (stage === 'circ') {
      main = 1;
      lift = s.vSpeed < 0 ? 1 : 0;
      pitch = 0;
      if (s.periapsis > ORBIT.safePeriapsis + 3_000) (stage = 'done'), note(`burn complete, pe ${fmt(s.periapsis / 1000, 1)} km`);
    } else {
      return s.phase === PHASE.ORBIT && s.mainThrottle < 0.02 ? 'done' : undefined;
    }
    c.main = axisToward(main, s.mainCmd, 0.01);
    c.lift = axisToward(lift, s.liftCmd, 0.01);
    c.pitch = axisToward(pitch, s.pitchCmd, 0.2 * deg);
    if (stage === 'done') c.cutAll = true;
  };
  pilot.stats = () => ({ maxQ, maxG });
  return pilot;
}

function scenarioCompetent() {
  console.log('\nCompetent scripted ascent');
  const sim = createSim();
  const pilot = competentPilot();
  const log = fly(sim, pilot, 600);
  console.log(log.join('\n'));
  const s = sim.state;
  const { maxQ, maxG } = pilot.stats();
  console.log(`  max q ${fmt(maxQ / 1000, 1)} kPa, max g ${fmt(maxG, 2)}, final ap ${fmt(s.apoapsis / 1000, 1)} km pe ${fmt(s.periapsis / 1000, 1)} km`);
  check(s.phase === PHASE.ORBIT, `reached ORBIT at t=${fmt(s.t, 1)} s`);
  check(s.t >= 120 && s.t <= 210, 'orbit time within 2 to 3.5 minutes');
  return sim;
}

// Coasting in orbit for 10 minutes must not drift: energy and orbit shape stay put.
function scenarioCoast(sim) {
  console.log('\nCoast 10 minutes in orbit');
  const s = sim.state;
  const e0 = specificEnergy(s.pos, s.vel);
  const before = orbitExtremes(s.pos, s.vel);
  let worst = 0;
  const end = s.t + 600;
  while (s.t < end) {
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
  const hoverCmd = PLANET.surfaceGravity / FLIGHT.liftAccel;
  fly(sim, (st, c) => void (c.lift = axisToward(st.altitude < 600 ? 1 : hoverCmd, st.liftCmd, 0.002)), 90);
  const alt0 = s.altitude;
  fly(sim, (st, c) => void (c.lift = axisToward(hoverCmd, st.liftCmd, 0.002)), 150);
  console.log(`  hover cmd ${fmt(hoverCmd, 3)}: alt ${fmt(alt0)} m -> ${fmt(s.altitude)} m over 60 s, vSpeed ${fmt(s.vSpeed, 2)} m/s`);
  check(Math.abs(s.vSpeed) < 1 && !s.landed, 'hover holds (|vSpeed| < 1 m/s)');
  fly(sim, (st, c) => void (c.lift = axisToward(1, st.liftCmd, 0.002)), 210);
  console.log(`  full lift for 60 s: alt ${fmt(s.altitude)} m, vSpeed ${fmt(s.vSpeed, 1)} m/s, phase ${s.phase}`);
  check(s.vSpeed > 5 && s.vSpeed < 200, 'full lift climbs slowly');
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

const orbitSim = scenarioCompetent();
scenarioCoast(orbitSim);
scenarioHover();
scenarioCareless('full main engines flat on the pad', (s, c) => void (c.main = 1), 60);
scenarioCareless('all engines full (Z) on the pad, never pitching', (s, c) => void (c.fullAll = s.t === 0), 300);
scenarioCareless('lift off, then full main without pitching', (s, c) => {
  c.lift = axisToward(s.altitude > 300 ? 0.75 : 1, s.liftCmd, 0.01);
  if (s.altitude > 300) c.main = 1;
}, 300);
scenarioCareless('pitched straight up, main engines full', (s, c) => {
  c.lift = 1;
  if (s.altitude > 300) (c.main = 1), (c.pitch = 1);
}, 300);
scenarioReset(orbitSim);

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exitCode = failures ? 1 : 0;
