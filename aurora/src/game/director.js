import * as THREE from 'three';
import { GAME } from '../config.js';
import { isTouchDevice } from '../core/device.js';
import { createTelemetry } from '../ui/games/telemetry.js';
import { hatchExit, jump, loseRobot } from './actions.js';
import { createFeedSwitch } from './feedSwitch.js';
import { repair } from './repair.js';
import { ROUTE } from './route.js';
import { createSession } from './session.js';

// The show runner: title, console boot, then the route step by step. A lost robot is
// replaced by the next one from the hatch, which fast-forwards back to where its
// predecessor failed. Ends with the final report or the defeat report, then starts over.
export function createDirector(ctx) {
  const { clock, rig, hud, audio, station, robot, lighting, view } = ctx;
  const session = createSession();
  const feed = createFeedSwitch({ clock, feed: view.feed, rig, hud, audio });
  const g = {
    ...ctx,
    session,
    feed,
    mode: 'ОЖИДАНИЕ',
    goal: null,
    alarm: false,
    pressure: 6.2,
    charge: 100,
    robotFrame: () => ({ point: () => robot.bounds().center, radius: 0.34, fill: hud.portrait ? 0.13 : 0.16 }),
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
      g.mode = 'ПЕРЕМЕЩЕНИЕ';
      g.goal = s.path[s.path.length - 1].p;
      rig.frame(g.robotFrame());
      await robot.walk(s.path);
      g.mode = 'ОЖИДАНИЕ';
      return true;
    }
    if (s.type === 'jump') return jump(g, s, { auto: replay });
    if (s.type === 'repair') return station.damage[s.site].fixed || replay ? true : repair(g, s);
    return true;
  }

  // A reserve robot runs back to `upTo` at speed (tap/space to go faster still).
  async function respawn(upTo) {
    session.robotIndex++;
    robot.reset(session.robotName);
    hud.setIdle(g.telemetry, { title: 'ТЕЛЕМЕТРИЯ', right: session.robotName });
    g.mode = 'ВЫПУСК ИЗ ШЛЮЗА';
    g.goal = null;
    hud.status.robots(session.robotList());
    await hud.terminal.print(`ВЫПУСК РЕЗЕРВНОГО РОБОТА ${session.robotName}.`);
    audio.voice('nextRobot');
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
    hud.terminal.print('УСКОРЕННОЕ ПЕРЕМЕЩЕНИЕ К ТОЧКЕ ОТКАЗА…', { kind: 'dim' });
    for (let i = 0; i < upTo; i++) await step(ROUTE[i], true);
    off();
    hud.skipButton(false);
    clock.scale = 1;
  }

  async function boot() {
    hud.panel(true);
    hud.setIdle(g.telemetry, { title: 'ТЕЛЕМЕТРИЯ', right: session.robotName });
    hud.status.robots(session.robotList());
    hud.status.damage(session.damage);
    audio.voice('boot');
    for (const line of ['АВРОРА-РМ: ВКЛЮЧЕНИЕ…', 'ТЕСТ ПАМЯТИ…… НОРМА', 'КАНАЛЫ КН-01…КН-06…… НОРМА', 'РОБОТОВ В ШЛЮЗЕ: 3', 'ОБНАРУЖЕНО ПОВРЕЖДЕНИЙ: 4']) {
      await hud.terminal.print(line, { speed: 70 });
    }
  }

  async function finale() {
    hud.markers.clear();
    hud.markers.set({ robot: null });
    await feed.switchTo('KN06');
    rig.frame({ point: () => new THREE.Vector3(2.5, -0.5, 3), radius: 13, fill: 0.95, rate: 0.3 });
    lighting.setShadowBox(28);
    g.shadowFocus = new THREE.Vector3(2.5, 0, 2);
    audio.music.intensity(0);
    audio.voice('finale');
    await hud.terminal.print('ВСЕ ПОВРЕЖДЕНИЯ УСТРАНЕНЫ. СТАНЦИЯ «АВРОРА» В НОРМЕ.');
    await clock.wait(3.5);
    await hud.screens.finale(session.report(clock.time));
  }

  async function defeat() {
    audio.voice('gameOver');
    await hud.terminal.print('РЕМОНТНЫЙ РЕСУРС ИСЧЕРПАН. СТАНЦИЯ ПОД УГРОЗОЙ.', { kind: 'alarm' });
    await clock.wait(1.5);
    await hud.screens.defeat(session.report(clock.time));
  }

  async function sortie(startAt = 0) {
    session.reset(clock.time);
    station.reset();
    robot.reset(session.robotName);
    lighting.setShadowBox(9);
    g.shadowFocus = null;
    hud.terminal.clear();
    await boot();
    hud.markers.set({ robot, robotLabel: session.robotName, robotNote: '' });
    if (startAt > 0) {
      await respawnSkip(startAt);
    }
    let i = startAt;
    while (i < ROUTE.length) {
      const ok = await step(ROUTE[i], false);
      if (ok) {
        i++;
        continue;
      }
      await loseRobot(g, ROUTE[i].type === 'repair' ? 'РАЗРЯД! МАГНИТЫ ОТКЛЮЧЕНЫ' : 'СЦЕПЛЕНИЕ ПОТЕРЯНО');
      if (session.robotsLeft <= 0) return defeat();
      await respawn(i);
      hud.markers.set({ robot, robotLabel: session.robotName, robotNote: '' });
    }
    return finale();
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
      rig.frame({ point: () => new THREE.Vector3(2.5, -0.5, 3), radius: 13, fill: 0.95, rate: 0.3 });
      hud.osd.set(rig.live.def);
      robot.setVisible(false);
      lighting.setShadowBox(28);
      g.shadowFocus = new THREE.Vector3(2.5, 0, 2);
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
