// Procedural noise buffers (stereo, independent channels for width). Generated once at
// start-up and looped by the layers.

const SECONDS = 4;

function white() {
  return Math.random() * 2 - 1;
}

// Paul Kellet's economy pink filter.
function pinkGenerator() {
  let b0 = 0, b1 = 0, b2 = 0;
  return () => {
    const w = white();
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    return (b0 + b1 + b2 + w * 0.1848) * 0.18;
  };
}

// Leaky integrator of white noise: the deep rumble used for roars and structure.
function brownGenerator() {
  let last = 0;
  return () => {
    last = (last + 0.02 * white()) / 1.02;
    return last * 3.5;
  };
}

// Sparse sharp pops with short decays: the tearing crackle of exhaust in dense air.
function crackleGenerator(sampleRate) {
  let env = 0;
  let sign = 1;
  const popsPerSecond = 90;
  const decay = Math.exp(-1 / (sampleRate * 0.0025));
  return () => {
    if (Math.random() < popsPerSecond / sampleRate) {
      env = 0.4 + Math.random() * 0.6;
      sign = Math.random() < 0.5 ? -1 : 1;
    }
    env *= decay;
    return sign * env * (0.6 + 0.4 * white());
  };
}

const GENERATORS = {
  white: () => white,
  pink: () => pinkGenerator(),
  brown: () => brownGenerator(),
  crackle: (rate) => crackleGenerator(rate),
};

export function createNoiseBuffer(ac, kind, seconds = SECONDS) {
  const length = Math.floor(ac.sampleRate * seconds);
  const fade = 2048;
  const buffer = ac.createBuffer(2, length, ac.sampleRate);
  const raw = new Float32Array(length + fade);
  for (let ch = 0; ch < 2; ch++) {
    const next = GENERATORS[kind](ac.sampleRate);
    for (let i = 0; i < raw.length; i++) raw[i] = next();
    // The extra tail is blended into the head, so the last sample flows into the first
    // and the loop point does not click.
    const data = buffer.getChannelData(ch);
    data.set(raw.subarray(0, length));
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      data[i] = raw[i] * k + raw[length + i] * (1 - k);
    }
  }
  return buffer;
}

export function createNoiseBank(ac) {
  return {
    white: createNoiseBuffer(ac, 'white'),
    pink: createNoiseBuffer(ac, 'pink'),
    brown: createNoiseBuffer(ac, 'brown'),
    crackle: createNoiseBuffer(ac, 'crackle'),
  };
}

export function createNoiseSource(ac, buffer, playbackRate = 1) {
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.playbackRate.value = playbackRate;
  src.start(ac.currentTime, Math.random() * buffer.duration);
  return src;
}
