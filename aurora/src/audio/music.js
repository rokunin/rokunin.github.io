// Ambience: the console's mains hum and a slow synthesizer drone in the spirit of
// Artemyev's scores — detuned saws under a wandering low-pass, airy filtered noise and
// sparse bell tones. intensity(0..1) thickens it toward the last repair.
const BELLS = [440, 523.25, 587.33, 659.25, 783.99, 880];

export function createMusic(e) {
  let nodes = null;
  let bellTimer = 6;
  let intensity = 0;

  function start() {
    if (!e.ready || nodes) return;
    const t = e.now();
    const out = e.ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(1, t + 6);
    out.connect(e.music);
    const lp = e.filter('lowpass', 420, 3);
    lp.connect(out);
    const lfo = e.osc('sine', 0.035, t, t + 1e6);
    const lfoGain = e.ctx.createGain();
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain).connect(lp.frequency);
    const pad = [55, 55.4, 82.41, 110.3, 164.8].map((f, i) => {
      const o = e.osc('sawtooth', f, t, t + 1e6);
      const g = e.ctx.createGain();
      g.gain.value = i < 2 ? 0.05 : 0.03;
      o.connect(g).connect(lp);
      return o;
    });
    const tension = e.osc('sawtooth', 116.54, t, t + 1e6);
    const tensionGain = e.ctx.createGain();
    tensionGain.gain.value = 0;
    tension.connect(tensionGain).connect(lp);
    const sub = e.osc('sine', 41.2, t, t + 1e6);
    const subGain = e.ctx.createGain();
    subGain.gain.value = 0.12;
    sub.connect(subGain).connect(out);
    const air = e.noiseSource(t, 1, true);
    const airF = e.filter('bandpass', 2800, 2);
    const airGain = e.ctx.createGain();
    airGain.gain.value = 0.012;
    air.connect(airF).connect(airGain).connect(out);
    // Console hum.
    const hum = e.osc('sine', 50, t, t + 1e6);
    const hum2 = e.osc('sine', 100, t, t + 1e6);
    const humGain = e.ctx.createGain();
    humGain.gain.value = 0.018;
    hum.connect(humGain);
    hum2.connect(humGain);
    humGain.connect(e.sfx);
    nodes = { out, lp, pad, tensionGain, airF, lfoGain };
  }

  function bell() {
    const t = e.now();
    const f = BELLS[Math.floor(Math.random() * BELLS.length)] / (Math.random() < 0.5 ? 2 : 1);
    for (const [mult, peak] of [[1, 0.05], [2.76, 0.015], [5.4, 0.008]]) {
      const o = e.osc('sine', f * mult, t, t + 7);
      o.connect(e.env(peak * (0.6 + intensity), 0.02, 6, t, e.music));
    }
  }

  return {
    start,
    duck(on) {
      if (nodes) nodes.out.gain.setTargetAtTime(on ? 0.45 : 1, e.now(), 0.25);
    },
    intensity(v) {
      intensity = v;
      if (!nodes) return;
      nodes.tensionGain.gain.setTargetAtTime(0.035 * v, e.now(), 2);
      nodes.lfoGain.gain.setTargetAtTime(220 + v * 300, e.now(), 2);
      nodes.lp.Q.setTargetAtTime(3 + v * 5, e.now(), 2);
    },
    update(dt) {
      if (!nodes) return;
      bellTimer -= dt;
      if (bellTimer <= 0) {
        bell();
        bellTimer = 7 + Math.random() * 10 - intensity * 4;
      }
    },
  };
}
