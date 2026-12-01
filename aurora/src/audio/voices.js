// Recorded voice lines and the three "speakers" they come out of:
//   informer  — the station computer, through the console's small loudspeaker
//   operator  — the cosmonaut himself, close and dry, in the cabin
//   broadcast — Mission Control's automated message, over a failing shortwave link
export const VOICE_LINES = {
  informer: [
    'boot', 'robotOut', 'dmg1', 'dmg2', 'dmg3', 'dmg4', 'fixed', 'destab', 'hardLanding', 'valve', 'short',
    'lost', 'nextRobot2', 'nextRobot3', 'lastUnit', 'gameOver', 'finale', 'linkUp', 'timeLow',
  ],
  operator: [
    'opWake', 'opOxygen', 'opFirstOut', 'opHard', 'opLost1', 'opLost2', 'opRelease2', 'opRelease3',
    'opLast1', 'opLast2', 'opLast3', 'opLast4', 'opLast5', 'opLast6', 'opBreathe', 'opEarth', 'opMolly',
    'opModules', 'opLinkUp', 'opLoop', 'opGameOver',
  ],
  broadcast: ['broadcast'],
};

export const speakerOf = (key) => (key === 'broadcast' ? 'broadcast' : key.startsWith('op') ? 'operator' : 'informer');

function shaperCurve(drive) {
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = (i / 1023) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

// Builds the three output chains once the audio context exists.
export function createSpeakers(e) {
  const chain = (nodes) => {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    nodes[nodes.length - 1].connect(e.voice);
    return nodes[0];
  };
  const shaper = (drive) => {
    const s = e.ctx.createWaveShaper();
    s.curve = shaperCurve(drive);
    return s;
  };
  const gain = (v) => {
    const g = e.ctx.createGain();
    g.gain.value = v;
    return g;
  };
  const peak = (f, q, db) => {
    const p = e.filter('peaking', f, q);
    p.gain.value = db;
    return p;
  };

  // Shortwave: narrow band, hard clipping, a noise bed and fading that comes and goes.
  const fade = gain(1);
  const broadcastIn = chain([e.filter('highpass', 450, 0.8), peak(1400, 1.5, 6), e.filter('lowpass', 2600, 1.2), shaper(4), fade, gain(0.9)]);
  return {
    informer: chain([e.filter('highpass', 300, 0.7), peak(1800, 1.2, 4), e.filter('lowpass', 3800, 0.9), shaper(1.8)]),
    operator: chain([e.filter('highpass', 85, 0.7), peak(3200, 1, 2.5), e.filter('lowpass', 7500, 0.7), gain(1.15)]),
    broadcast: broadcastIn,
    // Static under the broadcast and random fades; returns a stop function.
    shortwaveNoise(seconds) {
      const t = e.now();
      const src = e.noiseSource(t, seconds + 0.5);
      const bp = e.filter('bandpass', 1800, 0.6);
      const g = gain(0.05);
      src.connect(bp).connect(g).connect(e.voice);
      for (let k = 0; k < seconds; k += 0.25) {
        const drop = Math.random() < 0.12 ? 0.15 + Math.random() * 0.4 : 1;
        fade.gain.setTargetAtTime(drop, t + k, 0.05);
        g.gain.setTargetAtTime(drop < 1 ? 0.12 : 0.05, t + k, 0.05);
      }
      fade.gain.setTargetAtTime(1, t + seconds, 0.1);
      g.gain.setTargetAtTime(0.0001, t + seconds, 0.2);
    },
  };
}
