import * as THREE from 'three';

// The ending. Every repair is done, the antenna finds a carrier, the operator calls Earth,
// and the only answer is Mission Control's automated message on a loop. While it plays the
// long-range camera sinks toward the planet and the night side shows what is happening.
const MESSAGE = [
  'ATTENTION. THIS IS MISSION CONTROL, KALININGRAD.',
  'THIS IS AN AUTOMATED MESSAGE.',
  'CONTACT WITH ALL GROUND STATIONS HAS BEEN LOST.',
  'SEISMIC ACTIVITY HAS SPREAD ACROSS EVERY CONTINENT.',
  'THE SKY IS CLOSED WITH ASH.',
  'TO ALL CREWS IN ORBIT: LANDING IS PROHIBITED.',
  'REMAIN IN ORBIT. AWAIT FURTHER INSTRUCTIONS.',
  'I REPEAT.',
];

export async function finale(g, { wide }) {
  const { hud, feed, rig, lighting, audio, clock, earth, session } = g;
  g.mode = 'LINK TEST';
  g.goal = null;
  hud.markers.clear();
  hud.markers.set({ robot: null });
  await feed.switchTo('KN06');
  rig.frame({ point: wide, radius: 13, fill: 0.95, rate: 0.3 });
  lighting.setShadowBox(28);
  g.shadowFocus = wide();
  audio.music.intensity(0);
  audio.say('finale');
  await hud.terminal.print('ALL DAMAGE REPAIRED. STATION AURORA NOMINAL.');
  audio.say('linkUp');
  await hud.terminal.print('HIGH-GAIN ANTENNA: CARRIER ACQUIRED. GROUND CHANNEL OPEN.', { kind: 'dim' });
  await audio.say('opLinkUp', { wait: 15 });
  await clock.wait(1.2);

  // The answer.
  feed.glitch(0.8, 0.6);
  audio.static(1.2, 0.35);
  hud.terminal.print('RX 121.75 MHZ · MISSION CONTROL KALININGRAD · AUTOMATED LOOP', { kind: 'alarm' });
  rig.frame({ point: () => new THREE.Vector3(8, -16, -6), radius: 26, fill: 1, rate: 0.1 });
  clock.tween(16, (t) => earth.setDoom(t * t * (3 - 2 * t)));
  const subtitles = (async () => {
    for (const line of MESSAGE) await hud.terminal.print(line, { speed: 17 });
  })();
  await audio.say('broadcast', { wait: 20 });
  await subtitles;
  // Second time round the operator stops listening halfway through.
  audio.say('broadcast', { wait: 5 });
  await clock.wait(6.5);
  audio.silence();
  audio.static(0.4, 0.2);
  await clock.wait(1.2);
  await audio.say('opLoop', { wait: 5 });
  await clock.wait(3);
  await hud.screens.finale(session.report(clock.time));
}
