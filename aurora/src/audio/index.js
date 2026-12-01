import { createEngine } from './engine.js';
import { createMusic } from './music.js';
import { createSfx } from './sfx.js';

// Sound for the whole game. The informer's voice lines are pre-recorded and played through
// a narrow "radio" band with a touch of grit, ducking the music while she speaks.
const VOICE_LINES = ['boot', 'robotOut', 'dmg1', 'dmg2', 'dmg3', 'dmg4', 'fixed', 'destab', 'hardLanding', 'valve', 'short', 'lost', 'nextRobot', 'gameOver', 'finale', 'timeLow'];

export function createAudio() {
  const e = createEngine();
  const sfx = createSfx(e);
  const music = createMusic(e);
  const buffers = {};
  let voiceChain = null;
  let speaking = null;
  let muted = false;

  // Fetch the recordings right away; decode them once the context exists.
  const raw = Object.fromEntries(VOICE_LINES.map((key) => [key, fetch(`assets/voice/${key}.mp3`).then((r) => r.arrayBuffer()).catch(() => null)]));
  let loading = null;
  function loadVoices() {
    loading = Promise.all(VOICE_LINES.map(async (key) => {
      try {
        const bytes = await raw[key];
        if (bytes) buffers[key] = await e.ctx.decodeAudioData(bytes);
      } catch {
        // A missing line just stays silent.
      }
    }));
    return loading;
  }

  function chain() {
    if (voiceChain) return voiceChain;
    const hp = e.filter('highpass', 300, 0.7);
    const lp = e.filter('lowpass', 3800, 0.9);
    const peak = e.filter('peaking', 1800, 1.2);
    peak.gain.value = 4;
    const shaper = e.ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      curve[i] = Math.tanh(x * 1.8) / Math.tanh(1.8);
    }
    shaper.curve = curve;
    hp.connect(peak).connect(lp).connect(shaper).connect(e.voice);
    voiceChain = hp;
    return hp;
  }

  return {
    ...sfx,
    music,
    async unlock() {
      if (!e.unlock) return;
      await e.unlock();
      music.start();
      loadVoices();
    },
    // Plays an informer line; resolves when it ends (or at once if unavailable).
    voice(key) {
      if (e.ready && !buffers[key] && loading) return loading.then(() => (buffers[key] ? this.voice(key) : undefined));
      const buf = buffers[key];
      if (!e.ready || !buf || muted) return Promise.resolve();
      speaking?.stop();
      const src = e.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(chain());
      sfx.static(0.12, 0.12);
      src.start(e.now() + 0.08);
      speaking = src;
      music.duck(true);
      return new Promise((resolve) => {
        src.onended = () => {
          if (speaking === src) {
            speaking = null;
            music.duck(false);
          }
          resolve();
        };
      });
    },
    toggleMute() {
      muted = !muted;
      if (e.ready) e.master.gain.setTargetAtTime(muted ? 0 : 0.9, e.now(), 0.05);
      return muted;
    },
    update(dt) {
      music.update(dt);
    },
  };
}
