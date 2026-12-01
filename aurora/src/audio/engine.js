// WebAudio plumbing: the context, three buses (effects, voice, music) into a compressor,
// a shared noise buffer and small envelope helpers. Everything is a no-op until unlock()
// runs from a user gesture.
export function createEngine() {
  const AC = window.AudioContext || window.webkitAudioContext;
  const engine = { ctx: null, ready: false };
  if (!AC) return engine;

  engine.unlock = () => {
    if (!engine.ctx) {
      const ctx = new AC({ latencyHint: 'interactive' });
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.2;
      const master = ctx.createGain();
      master.gain.value = 0.9;
      comp.connect(master).connect(ctx.destination);
      const bus = (v) => {
        const g = ctx.createGain();
        g.gain.value = v;
        g.connect(comp);
        return g;
      };
      engine.ctx = ctx;
      engine.master = master;
      engine.sfx = bus(0.8);
      engine.voice = bus(1.0);
      engine.music = bus(0.55);
      const len = ctx.sampleRate * 2;
      engine.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = engine.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      engine.ready = true;
    }
    return engine.ctx.resume();
  };

  engine.now = () => engine.ctx.currentTime;

  // Attack/decay envelope on a gain node; returns the node.
  engine.env = (peak, attack, decay, at = engine.now(), dest = engine.sfx) => {
    const g = engine.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(dest);
    return g;
  };

  engine.osc = (type, freq, at = engine.now(), stop = at + 1) => {
    const o = engine.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    o.start(at);
    o.stop(stop);
    return o;
  };

  engine.noiseSource = (at = engine.now(), duration = 1, loop = false) => {
    const src = engine.ctx.createBufferSource();
    src.buffer = engine.noise;
    src.loop = loop;
    src.loopStart = Math.random();
    src.start(at, Math.random() * 1.5);
    if (!loop) src.stop(at + duration);
    return src;
  };

  engine.filter = (type, freq, q = 1) => {
    const f = engine.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  };

  return engine;
}
