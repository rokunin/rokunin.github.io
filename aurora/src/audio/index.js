import { createEngine } from './engine.js';
import { createMusic } from './music.js';
import { createSfx } from './sfx.js';
import { createSpeakers, speakerOf, VOICE_LINES } from './voices.js';

// Sound for the whole game. Voice lines go through a queue so the station computer and
// the operator never talk over each other; a line that waited too long is dropped (it
// would no longer match what is on screen). The music ducks while anyone speaks.
const ALL_LINES = Object.values(VOICE_LINES).flat();

export function createAudio() {
  const e = createEngine();
  const sfx = createSfx(e);
  const music = createMusic(e);
  const buffers = {};
  const queue = [];
  let speakers = null;
  let speaking = null;
  let muted = false;
  let loading = null;
  let unlocking = null;

  // Fetch the recordings right away; decode them once the context exists.
  const raw = Object.fromEntries(ALL_LINES.map((key) => [key, fetch(`assets/voice/${key}.mp3`).then((r) => r.arrayBuffer()).catch(() => null)]));
  function loadVoices() {
    loading = Promise.all(ALL_LINES.map(async (key) => {
      try {
        const bytes = await raw[key];
        if (bytes) buffers[key] = await e.ctx.decodeAudioData(bytes);
      } catch {
        // A missing line just stays silent.
      }
    }));
    return loading;
  }

  function play(item) {
    const buf = buffers[item.key];
    if (!buf || muted) {
      item.resolve();
      return pump();
    }
    const speaker = speakerOf(item.key);
    const src = e.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(speakers[speaker]);
    if (speaker === 'informer') sfx.static(0.12, 0.12);
    if (speaker === 'broadcast') speakers.shortwaveNoise(buf.duration + 0.3);
    src.start(e.now() + (speaker === 'operator' ? 0.02 : 0.08));
    speaking = { src, item };
    music.duck(true);
    src.onended = () => {
      speaking = null;
      item.resolve();
      pump();
    };
  }

  function pump() {
    if (speaking) return;
    while (queue.length) {
      const item = queue.shift();
      if (performance.now() / 1000 > item.deadline) {
        item.resolve();
        continue;
      }
      play(item);
      return;
    }
    music.duck(false);
  }

  return {
    ...sfx,
    music,
    unlock() {
      if (!e.unlock) return Promise.resolve();
      // Context creation and resume happen synchronously inside the user's gesture.
      unlocking = e.unlock().then(() => {
        speakers = createSpeakers(e);
        music.start();
        loadVoices();
      });
      return unlocking;
    },
    // Queues a line; resolves when it has been spoken (or dropped). `wait` is how long
    // it may sit in the queue before it stops being worth saying.
    say(key, { wait = 7 } = {}) {
      if (!speakers) return unlocking ? unlocking.then(() => this.say(key, { wait })) : Promise.resolve();
      return new Promise((resolve) => {
        const item = { key, resolve, deadline: performance.now() / 1000 + wait };
        const go = () => {
          queue.push(item);
          pump();
        };
        if (!buffers[key] && loading) loading.then(go);
        else go();
      });
    },
    voice(key) {
      return this.say(key);
    },
    silence() {
      for (const item of queue.splice(0)) item.resolve();
      if (speaking) {
        speaking.src.onended = null;
        speaking.src.stop();
        speaking.item.resolve();
        speaking = null;
      }
      music.duck(false);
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
