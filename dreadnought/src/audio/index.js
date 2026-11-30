import { createAirflow, createGroan } from './ambience.js';
import { createDrone, createNoiseLayer, createWhine, filterNode, gainNode, glide } from './engineVoice.js';
import { createEvents } from './events.js';
import { computeMix } from './mix.js';
import { createNoiseBank } from './noise.js';

// Procedural sound of a 1.6 km ship lifting on fire. The graph is built on the first user
// gesture (browsers keep an AudioContext suspended until then); before that, and whenever
// WebAudio is unavailable, update() does nothing. Reads frame.state / frame.env only.
//
//   engine + ambience layers ─┬─ air bus (gain, low-pass: density, cloud, camera) ─┐
//                             └─ hull bus (gain, low-pass: structure-borne)        ├─ sum
//   one-shot events ──────────────────────────────────────────────────────────────┘
//   sum → compressor → limiter → master (mute) → speakers

const MASTER_LEVEL = 0.8;
const UPDATE_HZ = 30; // parameter targets are refreshed at this rate; setTargetAtTime smooths
const MUTE_KEY = 'KeyM';

function createMasterChain(ac) {
  const master = gainNode(ac, MASTER_LEVEL, ac.destination);
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;
  limiter.connect(master);
  const glue = ac.createDynamicsCompressor();
  glue.threshold.value = -20;
  glue.knee.value = 12;
  glue.ratio.value = 4;
  glue.attack.value = 0.03;
  glue.release.value = 0.4;
  glue.connect(limiter);
  const sum = gainNode(ac, 0.9, glue);
  return { sum, master };
}

function createBus(ac, dest, cutoff) {
  const gain = gainNode(ac, 0, dest);
  const lp = filterNode(ac, 'lowpass', cutoff, 0.5, gain);
  return { input: lp, gain, lp };
}

export function buildGraph(ac) {
  const { sum, master } = createMasterChain(ac);
  const noise = createNoiseBank(ac);
  const air = createBus(ac, sum, 16000);
  const hull = createBus(ac, sum, 220);

  const layers = {
    drone: createDrone(ac, hull.input),
    hullRumble: createNoiseLayer(ac, noise.brown, hull.input, { frequency: 120, rate: 0.8 }),
    groan: createGroan(ac, noise.brown, hull.input),
    whine: createWhine(ac, air.input),
    lift: createNoiseLayer(ac, noise.brown, air.input, { frequency: 400, rate: 1.1 }),
    main: createNoiseLayer(ac, noise.pink, air.input, { frequency: 600, Q: 0.5 }),
    crackle: createNoiseLayer(ac, noise.crackle, air.input, { type: 'highpass', frequency: 700 }),
    airflow: createAirflow(ac, noise.pink, air.input),
  };
  const events = createEvents(ac, { hull: hull.input, air: air.input, direct: sum }, noise);

  function apply(m, t) {
    glide(air.gain.gain, m.airBusGain, t, 0.15);
    glide(air.lp.frequency, m.airBusLp, t, 0.25);
    glide(hull.gain.gain, m.hullBusGain, t, 0.3);
    glide(hull.lp.frequency, m.hullBusLp, t, 0.3);
    layers.drone.set(m.droneGain, m.dronePitch, m.droneLp, t);
    layers.hullRumble.set(m.hullRumbleGain, m.hullRumbleLp, t, 0.2);
    layers.groan.set(m.groanGain, t);
    layers.whine.set(m.whineGain, m.whineFreq, t);
    layers.lift.set(m.liftGain, m.liftLp, t, 0.12);
    layers.main.set(m.mainGain, m.mainLp, t, 0.12);
    layers.crackle.set(m.crackleGain, undefined, t, 0.1);
    layers.airflow.set(m.airflowGain, m.airflowFreq, t);
  }

  return {
    update(frame) {
      const cameraDistance = frame.camera?.position?.length?.() ?? 0;
      const mix = computeMix({ state: frame.state, env: frame.env, cameraMode: frame.cameraMode, cameraDistance });
      apply(mix, ac.currentTime);
      events.update(frame.state);
    },
    setMuted(muted) {
      glide(master.gain, muted ? 0 : MASTER_LEVEL, ac.currentTime, 0.08);
    },
  };
}

export function createAudio() {
  const AudioCtor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  let ac = null;
  let graph = null;
  let muted = false;
  let failed = !AudioCtor;
  let clock = 0;

  // Creates (once) and resumes the context; must run inside a user gesture.
  function wake() {
    if (failed) return;
    try {
      if (!ac) {
        ac = new AudioCtor({ latencyHint: 'interactive' });
        graph = buildGraph(ac);
        graph.setMuted(muted);
      }
      if (ac.state === 'suspended') ac.resume().catch(() => {});
    } catch (err) {
      failed = true;
      console.warn('Audio unavailable:', err);
    }
  }

  function onKeyDown(e) {
    if (e.code === MUTE_KEY && !e.repeat) {
      muted = !muted;
      graph?.setMuted(muted);
    }
    wake();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('pointerdown', wake);
  // iOS only unlocks audio inside these gesture events, not on pointerdown.
  window.addEventListener('touchend', wake);
  window.addEventListener('click', wake);

  return {
    update(frame) {
      if (!graph || ac.state !== 'running' || !frame.state) return;
      clock += frame.dt;
      if (clock < 1 / UPDATE_HZ) return;
      clock = 0;
      try {
        graph.update(frame);
      } catch (err) {
        failed = true;
        graph = null;
        console.warn('Audio update failed, sound disabled:', err);
      }
    },
  };
}
