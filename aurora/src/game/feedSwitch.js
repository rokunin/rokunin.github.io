import { easeOut } from '../core/math.js';

// Camera switching as the console sees it: the signal tears into snow, "connecting",
// the new picture rolls vertically until it locks sync, then the lens hunts focus.
export function createFeedSwitch({ clock, feed, rig, hud, audio }) {
  async function switchTo(key) {
    if (rig.live.key === key) return;
    const def = rig.cams[key].def;
    audio.static(0.9, 0.3);
    audio.relay();
    await clock.tween(0.14, (t) => {
      feed.static = t;
      feed.jitter = t;
    });
    rig.setLive(key);
    hud.osd.set(def);
    hud.osd.rec(false);
    hud.osd.center(`CONNECTING TO ${def.id}…`, def.place);
    await clock.wait(0.4);
    hud.osd.center('');
    audio.relay();
    await clock.tween(0.6, (t) => {
      const k = easeOut(t);
      feed.static = 0.7 * (1 - k);
      feed.roll = ((1 - k) * 1.7) % 1;
      feed.jitter = 0.8 * (1 - k);
      feed.blur = 0.9;
    });
    feed.roll = 0;
    await clock.tween(0.55, (t) => {
      feed.blur = Math.max(0, 0.9 * (1 - t) + 0.35 * Math.sin(t * Math.PI * 2.2) * (1 - t));
      feed.static = 0;
      feed.jitter = 0.1 * (1 - t);
    });
    Object.assign(feed, { static: 0, roll: 0, blur: 0, jitter: 0 });
    hud.osd.rec(true);
  }

  // Signal loss: snow over the picture with a message, held until restore().
  async function lose(text, sub = '') {
    audio.static(1.2, 0.35);
    await clock.tween(0.35, (t) => {
      feed.static = t * 0.95;
      feed.jitter = t;
    });
    hud.osd.center(text, sub);
    hud.osd.rec(false);
  }

  async function restore() {
    hud.osd.center('');
    await clock.tween(0.3, (t) => {
      feed.static = 0.95 * (1 - t);
      feed.jitter = 1 - t;
    });
    Object.assign(feed, { static: 0, jitter: 0 });
    hud.osd.rec(true);
  }

  // A short hit of interference (wrong nozzle, short circuit, hard landing).
  function glitch(amount = 0.6, time = 0.35) {
    clock.tween(time, (t) => {
      feed.jitter = amount * (1 - t);
      feed.static = amount * 0.25 * (1 - t);
    });
  }

  return { switchTo, lose, restore, glitch };
}
