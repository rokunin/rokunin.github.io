import { PHASE } from '../config.js';
import { filterNode, gainNode } from './engineVoice.js';

// One-shot sounds: the ignition thump when the lift thrusters first catch, a soft tone on
// reaching orbit, and the impact on a crash. Transitions are detected from the state.

const IGNITION_CATCH = 0.06; // actual lift throttle at which the thrusters "catch"
const IGNITION_REARM = 0.02; // falling below this arms the thump again
const ORBIT_CHORD = [392.0, 587.33, 783.99]; // G4, D5, G5: open and calm
const ORBIT_STAGGER = 0.22; // s between the chord notes

// Attack-decay envelope on a fresh gain node.
function envelope(ac, dest, peak, attack, decay, start = ac.currentTime) {
  const g = gainNode(ac, 0, dest);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(peak, start + attack);
  g.gain.setTargetAtTime(0, start + attack, decay / 4);
  return g;
}

// Pitch-dropping sine: the body of a thump or impact.
function boom(ac, dest, { from, to, peak, decay, start = ac.currentTime }) {
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + decay * 0.6);
  osc.connect(envelope(ac, dest, peak, 0.012, decay, start));
  osc.start(start);
  osc.stop(start + decay * 1.5);
}

// Noise burst with a closing low-pass: the air-borne part of a thump or impact.
function burst(ac, dest, buffer, { lpFrom, lpTo, peak, decay, start = ac.currentTime }) {
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const lp = filterNode(ac, 'lowpass', lpFrom, 0.7, envelope(ac, dest, peak, 0.008, decay, start));
  lp.frequency.setValueAtTime(lpFrom, start);
  lp.frequency.exponentialRampToValueAtTime(lpTo, start + decay);
  src.connect(lp);
  src.start(start, Math.random() * buffer.duration);
  src.stop(start + decay * 1.6);
}

function chime(ac, dest) {
  const t0 = ac.currentTime + 0.05;
  ORBIT_CHORD.forEach((freq, i) => {
    const start = t0 + i * ORBIT_STAGGER;
    for (const [mult, level] of [[1, 0.07], [2.01, 0.015]]) {
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * mult;
      osc.connect(envelope(ac, dest, level, 0.06, 5, start));
      osc.start(start);
      osc.stop(start + 7);
    }
  });
}

// dests: { hull, air, direct } — structure-borne, air-borne and unprocessed inputs.
export function createEvents(ac, dests, noise) {
  let armed = true;
  let lastPhase = null;

  const sounds = {
    ignition() {
      boom(ac, dests.hull, { from: 75, to: 24, peak: 0.9, decay: 2.4 });
      burst(ac, dests.air, noise.brown, { lpFrom: 900, lpTo: 90, peak: 0.8, decay: 3 });
    },
    orbit() {
      chime(ac, dests.direct);
    },
    crash() {
      boom(ac, dests.direct, { from: 55, to: 16, peak: 1, decay: 3.5 });
      burst(ac, dests.direct, noise.white, { lpFrom: 7000, lpTo: 150, peak: 0.7, decay: 2.2 });
      burst(ac, dests.direct, noise.brown, { lpFrom: 400, lpTo: 40, peak: 1, decay: 6 });
    },
  };

  return {
    update(state) {
      const lift = state.liftThrottle || 0;
      if (armed && lift > IGNITION_CATCH && state.landed) {
        armed = false;
        sounds.ignition();
      } else if (lift < IGNITION_REARM) {
        armed = true;
      }

      if (state.phase !== lastPhase) {
        if (lastPhase !== null && state.phase === PHASE.ORBIT) sounds.orbit();
        if (lastPhase !== null && state.phase === PHASE.CRASHED) sounds.crash();
        lastPhase = state.phase;
      }
    },
  };
}
