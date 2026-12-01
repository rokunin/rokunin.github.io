import * as THREE from 'three';
import { GAME } from '../config.js';
import { isTouchDevice } from '../core/device.js';
import { random } from '../core/math.js';
import { createTelemetry } from '../ui/games/telemetry.js';
import { hatchExit, jump, loseRobot } from './actions.js';
import { finale } from './finale.js';
import { createFeedSwitch } from './feedSwitch.js';
import { repair } from './repair.js';
import { ROUTE } from './route.js';
import { createSession } from './session.js';

// The show runner: title, the operator coming to, the console boot, then the route step by
// step. A lost robot is replaced by the next one from the hatch, which fast-forwards back
// to where its predecessor failed. Ends with the broadcast from Earth and the final report,
// or the defeat report, then starts over.
const WIDE = () => new THREE.Vector3(2.5, -0.5, 3);
const LAST_UNIT_LINES = ['opLast1', 'opLast2', 'opLast3', 'opLast4', 'opLast5', 'opLast6', 'lastUnit'];

export function createDirector(ctx) {
  const { clock, rig, hud, audio, station, robot, lighting, view, earth } = ctx;
  const session = createSession();
  const feed = createFeedSwitch({ clock, feed: view.feed, rig, hud, audio });
  let reminders = [];
  let lastReminder = Number.NEGATIVE_INFINITY;
  const g = {
    ...ctx,
    session,
    feed,
    mode: 'STANDBY',
    goal: null,
    alarm: false,
    pressure: 6.2,
    charge: 100,
    robotFrame: () => ({ point: () => robot.bounds().center, radius: 0.34, fill: hud.portrait ? 0.13 : 0.16 }),
    // With only the last robot left, the operator keeps reminding himself (never the same
    // line twice in a row, never more often than every twenty seconds).
    remindLast() {
      if (session.lost < GAME.robots - 1 || clock.time - lastReminder < 20) return;
      if (!reminders.length) reminders = [...LAST_UNIT_LINES].sort(() => random() - 0.5);
      lastReminder = clock.time;
      audio.say(reminders.pop(), { wait: 5 });
    },
  };
  g.telemetry = createTelemetry(() => ({
    name: session.robotName,
    contacts: robot.legs.contacts(),
    pressure: g.pressure,
    charge: g.charge,
    distance: g.goal ? g.goal.distanceTo(robot.position) : null,
    mode: g.mode,
    alarm: g.alarm,
  }));

  async function step(s, replay) {
    await feed.switchTo(s.cam);
    if (s.type === 'hatch') return hatchExit(g, { fast: replay });
    if (s.type === 'walk') {
      g.mode = 'MOVING';
      g.goal = s.path[s.path.length - 1].p;
      rig.frame(g.robotFrame());
      await robot.walk(s.path);
      g.mode = 'STANDBY';
      return true;
    }
    if (s.type === 'jump') return jump(g, s, { auto: replay });
    if (s.type === 'repair') return station.damage[s.site].fixed || replay ? true : repair(g, s);
    return true;
  }

  // A reserve robot runs back to `upTo` at speed (tap/space to go faster still).
  async function respawn(upTo) {
    session.robotIndex++;
    const unit = session.robotIndex + 1;
    robot.reset(session.robotDecal);
    hud.setIdle(g.telemetry, { title: 'TELEMETRY', right: session.robotName });
    g.mode = 'DEPLOYING';
    g.goal = null;
    hud.status.robots(session.robotList());
    audio.say(`nextRobot${unit}`);
    audio.say(`opRelease${unit}`, { wait: 10 });
    await hud.terminal.print(unit === GAME.robots ? `DEPLOYING RESERVE ROBOT ${session.robotName}. LAST UNIT.` : `DEPLOYING RESERVE ROBOT ${session.robotName}.`);
    await feed.restore();
    rig.setLive('KN06');
    clock.scale = GAME.fastForward;
    const skip = () => {
      clock.scale = GAME.skipScale;
    };
    hud.skipButton(true, skip);
    const off = ctx.input.on((code, down) => {
      if (down && (code === 'Space' || code === 'Enter')) skip();
      return down && code === 'Space';
    });
    hud.terminal.print('FAST TRANSIT TO THE FAILURE POINT…', { kind: 'dim' });
    for (let i = 0; i < upTo; i++) await step(ROUTE[i], true);
    off();
    hud.skipButton(false);
    clock.scale = 1;
  }

  // Darkness, the operator comes to, then the console wakes and the station reports.
  async function boot({ quick = false } = {}) {
    hud.status.robots(session.robotList());
    hud.status.damage(session.damage);
    if (!quick) {
      await clock.tween(0.8, (t) => {
        view.feed.black = t;
      });
      await audio.say('opWake', { wait: 10 });
      await clock.wait(0.4);
    }
    hud.panel(true);
    hud.setIdle(g.telemetry, { title: 'TELEMETRY', right: session.robotName });
    clock.tween(1.2, (t) => {
      view.feed.black = 1 - t;
      view.feed.static = 0.6 * (1 - t);
    });
    const report = audio.say('boot', { wait: 10 });
    for (const line of ['AURORA-RM: POWER ON…', 'MEMORY TEST…… NOMINAL', 'CAMERAS CAM-01…CAM-06…… NOMINAL', 'ROBOTS IN AIRLOCK: 3', 'DAMAGE DETECTED: 4']) {
      await hud.terminal.print(line, { speed: 40 });
    }
    await report;
    hud.terminal.print('O2 RESERVE: 30%   GROUND LINK: NONE', { kind: 'alarm' });
    if (!quick) await audio.say('opOxygen', { wait: 10 });
  }

  async function defeat() {
    audio.say('gameOver');
    audio.say('opGameOver', { wait: 10 });
    await hud.terminal.print('REPAIR RESOURCES EXHAUSTED. STATION IN DANGER.', { kind: 'alarm' });
    await clock.wait(4);
    await hud.screens.defeat(session.report(clock.time));
  }

  async function sortie(startAt = 0) {
    session.reset(clock.time);
    station.reset();
    earth.setDoom(0);
    audio.silence();
    reminders = [];
    lastReminder = Number.NEGATIVE_INFINITY;
    robot.reset(session.robotDecal);
    lighting.setShadowBox(9);
    g.shadowFocus = null;
    hud.terminal.clear();
    await boot({ quick: startAt > 0 });
    hud.markers.set({ robot, robotLabel: session.robotName, robotNote: '' });
    if (startAt > 0) await respawnSkip(startAt);
    let i = startAt;
    while (i < ROUTE.length) {
      const ok = await step(ROUTE[i], false);
      if (ok) {
        i++;
        continue;
      }
      await loseRobot(g, ROUTE[i].type === 'repair' ? 'DISCHARGE! MAGNETS OFF' : 'GRIP LOST');
      if (session.robotsLeft <= 0) return defeat();
      await respawn(i);
      hud.markers.set({ robot, robotLabel: session.robotName, robotNote: '' });
    }
    return finale(g, { wide: WIDE });
  }

  // Debug: jump straight to a step with everything before it already done.
  async function respawnSkip(upTo) {
    clock.scale = 12;
    for (let k = 0; k < upTo; k++) {
      const s = ROUTE[k];
      if (s.type === 'repair') {
        station.damage[s.site].fix();
        session.fixed++;
        session.damage[s.index - 1] = 'done';
      } else await step(s, true);
    }
    hud.status.damage(session.damage);
    clock.scale = 1;
  }

  return {
    g,
    async run({ startAt = 0 } = {}) {
      rig.setLive('KN06');
      rig.frame({ point: WIDE, radius: 13, fill: 0.95, rate: 0.3 });
      hud.osd.set(rig.live.def);
      robot.setVisible(false);
      lighting.setShadowBox(28);
      g.shadowFocus = WIDE();
      await hud.screens.title({ touch: isTouchDevice, onGesture: () => audio.unlock() });
      for (;;) {
        await sortie(startAt);
        startAt = 0;
        hud.panel(false);
        rig.setLive('KN06');
      }
    },
    update(dt) {
      g.charge = Math.max(12, g.charge - dt * 0.05);
      lighting.focus.copy(g.shadowFocus ?? robot.position);
      audio.servo(robot.legs.mode === 'ground' ? Math.min(1, g.speed ?? 0) : 0);
    },
  };
}
