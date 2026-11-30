import { createNoiseSource } from './noise.js';

// Engine layers: the sub-bass drone, filtered-noise roars and the turbine whine.
// Every voice exposes set(...) that glides its parameters, never jumps them.

// Smoothly moves an AudioParam toward a target (no zipper noise).
export function glide(param, value, time, tau) {
  if (Number.isFinite(value)) param.setTargetAtTime(value, time, tau);
}

function gainNode(ac, value, dest) {
  const g = ac.createGain();
  g.gain.value = value;
  if (dest) g.connect(dest);
  return g;
}

function filterNode(ac, type, frequency, Q, dest) {
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = Q;
  if (dest) f.connect(dest);
  return f;
}

// Looping noise → filter → gain. Used for the lift and main roars and the crackle.
export function createNoiseLayer(ac, buffer, dest, { type = 'lowpass', frequency = 400, Q = 0.7, rate = 1 } = {}) {
  const out = gainNode(ac, 0, dest);
  const filter = filterNode(ac, type, frequency, Q, out);
  createNoiseSource(ac, buffer, rate).connect(filter);
  return {
    set(level, freq, time, tau = 0.12) {
      glide(out.gain, level, time, tau);
      if (freq !== undefined) glide(filter.frequency, freq, time, tau * 1.5);
    },
  };
}

// Deep drone: detuned oscillator pairs whose small frequency offsets beat slowly
// (0.3–0.8 Hz), so the low end breathes like a reactor-fed machine.
const DRONE_PARTIALS = [
  { freq: 28.0, type: 'sawtooth', level: 0.55 },
  { freq: 28.37, type: 'sawtooth', level: 0.45 },
  { freq: 41.9, type: 'triangle', level: 0.5 },
  { freq: 42.6, type: 'triangle', level: 0.35 },
  { freq: 56.2, type: 'sawtooth', level: 0.25 },
  { freq: 59.1, type: 'sine', level: 0.3 },
];

export function createDrone(ac, dest) {
  const out = gainNode(ac, 0, dest);
  const filter = filterNode(ac, 'lowpass', 120, 0.9, out);
  const oscillators = DRONE_PARTIALS.map(({ freq, type, level }) => {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(gainNode(ac, level, filter));
    osc.start();
    return { osc, freq };
  });
  return {
    set(level, pitch, lp, time) {
      glide(out.gain, level, time, 0.25);
      glide(filter.frequency, lp, time, 0.4);
      for (const { osc, freq } of oscillators) glide(osc.frequency, freq * pitch, time, 0.8);
    },
  };
}

// Turbine whine: two inharmonic partials through a resonant band-pass; it rises with the
// actual spool and is loudest while the command is still ahead of the engine.
export function createWhine(ac, dest) {
  const out = gainNode(ac, 0, dest);
  const band = filterNode(ac, 'bandpass', 600, 2.5, out);
  const partials = [1, 1.513].map((ratio, i) => {
    const osc = ac.createOscillator();
    osc.type = i === 0 ? 'triangle' : 'sine';
    osc.frequency.value = 200 * ratio;
    osc.connect(gainNode(ac, i === 0 ? 0.6 : 0.3, band));
    osc.start();
    return { osc, ratio };
  });
  return {
    set(level, freq, time) {
      glide(out.gain, level, time, 0.2);
      glide(band.frequency, freq * 1.2, time, 0.3);
      for (const { osc, ratio } of partials) glide(osc.frequency, freq * ratio, time, 0.3);
    },
  };
}

export { filterNode, gainNode };
