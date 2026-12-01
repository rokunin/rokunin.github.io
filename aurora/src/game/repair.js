import * as THREE from 'three';

// A repair: the console prints the fault report, the robot brings the manipulator to the
// damage and the operator plays the mini-games in order. Any failed game costs the robot:
// a discharge kills its foot magnets and it floats off.
const UP = new THREE.Vector3(0, 1, 0);
const NAMES = { weld: 'СВАРКА', wiring: 'КОММУТАЦИЯ', sync: 'СИНХРОНИЗАЦИЯ' };

export async function repair(g, step) {
  const { robot, rig, clock, audio, hud, games, session, station, feed, fx } = g;
  const site = station.damage[step.site];
  if (step.face) await robot.turnTo(step.face);
  g.goal = site.point;
  g.mode = 'РЕМОНТ';
  const mid = () => robot.position.clone().lerp(site.point, 0.6);
  rig.frame({ point: mid, radius: 0.5, fill: 0.5 });
  hud.markers.set({ damage: { p: site.point, label: site.label, radius: 0.22 } });
  session.damage[step.index - 1] = 'active';
  hud.status.damage(session.damage);

  audio.alarm(1.6);
  audio.voice(step.voice);
  for (const [i, line] of step.brief.entries()) await hud.terminal.print(line, { kind: i === 0 ? 'alarm' : '' });

  robot.state.crouch = 0.3;
  robot.arm.setTarget(site.weldPoint(0), UP);
  robot.arm.extend();
  await clock.wait(0.5);

  const total = step.games.length;
  for (const [k, game] of step.games.entries()) {
    const title = `${NAMES[game.kind]} · ЭТАП ${k + 1}/${total}`;
    const common = {
      label: `${k + 1}/${total}`,
      time: game.time,
      onTimeLow: () => audio.voice('timeLow'),
    };
    let result;
    if (game.kind === 'weld') {
      robot.arm.torch(true);
      result = await games.weld.run({
        ...common,
        crack: site.crack,
        onProgress: (s, active) => {
          site.stage('weld', s);
          robot.arm.setTarget(site.weldPoint(s), UP);
          robot.arm.weld(active ? 1 : 0);
        },
        onError: (_n, msg) => {
          session.errors++;
          robot.wobble(0.5);
          feed.glitch(0.4);
          hud.banner(msg, { alarm: true });
          audio.chirp('worry');
        },
      });
      robot.arm.torch(false);
      robot.arm.weld(0);
    } else if (game.kind === 'wiring') {
      result = await games.wiring.run({
        ...common,
        cols: game.cols,
        rows: game.rows,
        onProgress: (f, solved) => site.stage('wiring', solved ? 1 : f),
        onShort: () => {
          session.errors++;
          site.stage('short');
          robot.wobble(0.8);
          feed.glitch(0.8);
          fx.sparks.arc(robot.arm.tipWorld(), site.point, 0.25);
          hud.banner('КОРОТКОЕ ЗАМЫКАНИЕ', { alarm: true });
          audio.voice('short');
        },
      });
    } else {
      result = await games.scope.run({
        ...common,
        hold: game.hold,
        drift: game.drift,
        onMatch: (v) => site.stage('sync', v),
        onError: () => {
          session.errors++;
          site.stage('short');
          feed.glitch(0.6);
          hud.banner('ПЕРЕГРУЗКА ПРИЁМНИКА', { alarm: true });
          audio.chirp('worry');
        },
      });
    }
    if (result !== 'ok') {
      // Discharge through the manipulator: the magnets drop out.
      fx.sparks.arc(robot.arm.tipWorld(), site.point, 0.4);
      fx.sparks.shower(robot.arm.tipWorld(), UP, 40, 2.5);
      fx.particles.flash(robot.arm.tipWorld(), 0.6);
      audio.zap();
      robot.arm.retract();
      robot.tumble(robot.up().multiplyScalar(0.45).add(new THREE.Vector3(0.15, 0, 0.1)), new THREE.Vector3(0.3, 1, 0.6), 1.8);
      hud.markers.set({ damage: null });
      session.damage[step.index - 1] = '';
      hud.status.damage(session.damage);
      await hud.terminal.print(`${title}: СРЫВ. РАЗРЯД НА МАНИПУЛЯТОР.`, { kind: 'alarm' });
      return false;
    }
    if (k < total - 1) await hud.terminal.print(`${title}: ВЫПОЛНЕНО.`, { kind: 'dim' });
  }

  site.fix();
  session.fixed++;
  session.damage[step.index - 1] = 'done';
  hud.status.damage(session.damage);
  hud.markers.set({ damage: { p: site.point, label: 'УСТРАНЕНО', radius: 0.22, fixed: true } });
  robot.arm.retract();
  robot.state.crouch = 0;
  audio.chirp('ok');
  audio.voice('fixed');
  audio.music.intensity(Math.min(1, session.fixed / 3));
  hud.banner('ПОВРЕЖДЕНИЕ УСТРАНЕНО');
  await hud.terminal.print('ПОВРЕЖДЕНИЕ УСТРАНЕНО.');
  await clock.wait(1.2);
  hud.markers.set({ damage: null });
  rig.frame(g.robotFrame());
  return true;
}
