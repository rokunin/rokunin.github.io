// One-shot and looping effects. Each function is safe to call before unlock (no-op).
const NOZZLE_NOTES = [523.25, 659.25, 392.0, 783.99]; // C5 E5 G4 G5, one per nozzle

export function createSfx(e) {
  const ok = () => e.ready;
  const loops = {};

  function tone(type, freq, peak, attack, decay, { to = null, filter = null } = {}) {
    if (!ok()) return;
    const t = e.now();
    const o = e.osc(type, freq, t, t + attack + decay + 0.05);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    const g = e.env(peak, attack, decay, t);
    if (filter) {
      const f = e.filter(...filter);
      o.connect(f).connect(g);
    } else o.connect(g);
  }

  function noise(peak, attack, decay, type, freq, q = 1, sweepTo = null) {
    if (!ok()) return;
    const t = e.now();
    const src = e.noiseSource(t, attack + decay + 0.05);
    const f = e.filter(type, freq, q);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + attack + decay);
    src.connect(f).connect(e.env(peak, attack, decay, t));
  }

  // A sustained loop with a gain we can ramp (weld crackle, scope tone, servo).
  function loop(name, build) {
    if (!ok()) return null;
    if (!loops[name]) {
      const g = e.ctx.createGain();
      g.gain.value = 0;
      g.connect(e.sfx);
      loops[name] = { gain: g, nodes: build(g) };
    }
    return loops[name];
  }
  const level = (name, v, time = 0.08) => {
    const l = loops[name];
    if (l) l.gain.gain.setTargetAtTime(v, e.now(), time);
  };

  return {
    type: () => tone('square', 1700 + Math.random() * 500, 0.025, 0.001, 0.025, { filter: ['bandpass', 2400, 3] }),
    relay: () => noise(0.25, 0.001, 0.03, 'highpass', 2000),
    click: () => {
      noise(0.3, 0.001, 0.025, 'bandpass', 3200, 2);
      tone('square', 180, 0.08, 0.001, 0.04);
    },
    blip: (v = 1) => tone('sine', 880 * v, 0.12, 0.005, 0.12),
    nozzleTone: (i) => {
      tone('triangle', NOZZLE_NOTES[i], 0.22, 0.01, 0.35);
      tone('sine', NOZZLE_NOTES[i] * 2, 0.05, 0.01, 0.2);
    },
    error: () => {
      tone('sawtooth', 140, 0.22, 0.005, 0.35, { filter: ['lowpass', 900, 2] });
      tone('square', 147, 0.12, 0.005, 0.35, { filter: ['lowpass', 700, 1] });
    },
    success: () => [0, 0.09, 0.18].forEach((d, i) => setTimeout(() => tone('triangle', [660, 880, 1320][i], 0.14, 0.005, 0.18), d * 1000)),
    hiss: (s = 1) => noise(0.35 * s, 0.005, 0.18 + 0.25 * s, 'bandpass', 5200, 0.8, 2400),
    thump: (s = 1) => {
      noise(0.6 * s, 0.003, 0.3, 'lowpass', 600, 1, 120);
      tone('sine', 90, 0.4 * s, 0.003, 0.25, { to: 40 });
    },
    clank: (s = 1) => {
      tone('square', 230, 0.12 * s, 0.001, 0.08, { filter: ['bandpass', 900, 6] });
      tone('triangle', 1250, 0.06 * s, 0.001, 0.25, { to: 1180 });
      noise(0.25 * s, 0.001, 0.06, 'bandpass', 1800, 3);
    },
    step: () => {
      tone('square', 300 + Math.random() * 80, 0.03, 0.001, 0.03, { filter: ['bandpass', 1200, 5] });
    },
    valve: (s) => noise(0.5 * s, 0.002, 0.5, 'bandpass', 3000, 0.7, 900),
    pressureTick: (p) => tone('square', 600 + p * 900, 0.05, 0.001, 0.03, { filter: ['lowpass', 2500, 1] }),
    zap: () => {
      noise(0.55, 0.001, 0.25, 'highpass', 1500);
      tone('sawtooth', 60, 0.3, 0.001, 0.3, { filter: ['lowpass', 2000, 4] });
    },
    knob: () => {
      if (Math.random() < 0.3) noise(0.05, 0.001, 0.01, 'highpass', 4000);
    },
    static: (duration = 0.6, peak = 0.35) => noise(peak, 0.01, duration, 'highpass', 900),
    weld(on) {
      const l = loop('weld', (g) => {
        const src = e.noiseSource(e.now(), 1, true);
        const f = e.filter('bandpass', 2600, 0.6);
        const am = e.ctx.createGain();
        const lfo = e.osc('square', 23, e.now(), e.now() + 1e5);
        const lfoGain = e.ctx.createGain();
        lfoGain.gain.value = 0.5;
        lfo.connect(lfoGain).connect(am.gain);
        src.connect(f).connect(am).connect(g);
        return [src, lfo];
      });
      if (l) level('weld', on ? 0.28 : 0, 0.03);
    },
    scopeTone(on) {
      const l = loop('scope', (g) => {
        const o = e.osc('sine', 440, e.now(), e.now() + 1e5);
        const o2 = e.osc('sine', 447, e.now(), e.now() + 1e5);
        o.connect(g);
        o2.connect(g);
        return { o, o2 };
      });
      if (l) level('scope', on ? 0.05 : 0, 0.1);
    },
    scopeLevel(closeness, lock) {
      const l = loops.scope;
      if (!l) return;
      l.nodes.o2.frequency.setTargetAtTime(440 + (1 - closeness) * 60 + 0.5, e.now(), 0.05);
      l.nodes.o.frequency.setTargetAtTime(440 + lock * 220, e.now(), 0.05);
    },
    servo(speed) {
      const l = loop('servo', (g) => {
        const o = e.osc('sawtooth', 120, e.now(), e.now() + 1e5);
        const f = e.filter('bandpass', 900, 4);
        o.connect(f).connect(g);
        return { o };
      });
      if (!l) return;
      level('servo', Math.min(0.035, speed * 0.04), 0.1);
      l.nodes.o.frequency.setTargetAtTime(110 + speed * 90, e.now(), 0.1);
    },
    alarm(duration = 2.4) {
      if (!ok()) return;
      const t = e.now();
      const o = e.osc('square', 620, t, t + duration);
      for (let k = 0; k < duration / 0.4; k++) {
        o.frequency.setValueAtTime(k % 2 ? 520 : 680, t + k * 0.4);
      }
      const f = e.filter('lowpass', 1800, 1);
      const g = e.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.05);
      g.gain.setValueAtTime(0.09, t + duration - 0.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      o.connect(f).connect(g).connect(e.sfx);
    },
    // R2-style chatter: a run of quick sweeps. mood: 'ok' | 'worry' | 'panic'.
    chirp(mood = 'ok', gain = 1) {
      if (!ok()) return;
      const t0 = e.now();
      const n = mood === 'panic' ? 10 : 4 + Math.floor(Math.random() * 4);
      let t = t0;
      for (let i = 0; i < n; i++) {
        const len = mood === 'panic' ? 0.05 + Math.random() * 0.05 : 0.04 + Math.random() * 0.1;
        const f0 = mood === 'panic' ? 2400 + Math.random() * 1600 : 900 + Math.random() * 2200;
        const f1 = mood === 'worry' || mood === 'panic' ? f0 * (0.45 + Math.random() * 0.3) : f0 * (0.7 + Math.random() * 0.9);
        const o = e.osc(Math.random() < 0.6 ? 'sine' : 'square', f0, t, t + len + 0.02);
        o.frequency.exponentialRampToValueAtTime(f1, t + len);
        const mod = e.osc('sine', 30 + Math.random() * 50, t, t + len + 0.02);
        const mg = e.ctx.createGain();
        mg.gain.value = f0 * 0.05;
        mod.connect(mg).connect(o.frequency);
        const f = e.filter('lowpass', 5000, 0.7);
        o.connect(f).connect(e.env(0.07 * gain, 0.004, len, t));
        t += len + (mood === 'panic' ? 0.01 : 0.02 + Math.random() * 0.05);
      }
    },
  };
}
