import { filterNode, gainNode, glide } from './engineVoice.js';
import { createNoiseSource } from './noise.js';

// Non-engine layers: the airflow rush over a 1.6 km hull and the structural groan of a
// frame under load.

// Airflow: pink noise through a wide band-pass that climbs with speed, plus a slow
// gust modulation so the rush is never static.
export function createAirflow(ac, buffer, dest) {
  const out = gainNode(ac, 0, dest);
  const gust = gainNode(ac, 1, out);
  const band = filterNode(ac, 'bandpass', 400, 0.6, gust);
  createNoiseSource(ac, buffer, 1).connect(band);

  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.17;
  const depth = gainNode(ac, 0.25, gust.gain);
  lfo.connect(depth);
  lfo.start();

  return {
    set(level, freq, time) {
      glide(out.gain, level, time, 0.25);
      glide(band.frequency, freq, time, 0.4);
    },
  };
}

// Structural groan: a sub rumble (brown noise, low-passed) plus a slowly bending low tone
// and a narrow metallic resonance whose pitch wanders, like a hull frame taking strain.
export function createGroan(ac, buffer, dest) {
  const out = gainNode(ac, 0, dest);

  const rumbleFilter = filterNode(ac, 'lowpass', 75, 0.8, gainNode(ac, 1, out));
  createNoiseSource(ac, buffer, 0.7).connect(rumbleFilter);

  const tone = ac.createOscillator();
  tone.type = 'sine';
  tone.frequency.value = 36;
  const bend = ac.createOscillator();
  bend.frequency.value = 0.09;
  bend.connect(gainNode(ac, 5, tone.frequency));
  tone.connect(gainNode(ac, 0.35, out));

  const creak = filterNode(ac, 'bandpass', 170, 9, gainNode(ac, 0.9, out));
  createNoiseSource(ac, buffer, 1.3).connect(creak);
  const wander = ac.createOscillator();
  wander.frequency.value = 0.06;
  wander.connect(gainNode(ac, 45, creak.frequency));

  for (const osc of [tone, bend, wander]) osc.start();

  return {
    set(level, time) {
      glide(out.gain, level, time, 0.18);
    },
  };
}
