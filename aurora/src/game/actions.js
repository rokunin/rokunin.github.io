import * as THREE from 'three';
import { random } from '../core/math.js';

// The big beats of a sortie, each an async function returning true on success and false
// when the robot was lost. `g` is the director's context (see director.js).
const UP = new THREE.Vector3(0, 1, 0);

export function arcPoints(from, to, steps = 28) {
  const n = from.n.clone().add(to.n).normalize();
  const dist = from.p.distanceTo(to.p);
  const mid = from.p.clone().add(to.p).multiplyScalar(0.5).addScaledVector(n, 0.22 * dist + 0.15);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return new THREE.Vector3().addScaledVector(from.p, (1 - t) ** 2).addScaledVector(mid, 2 * (1 - t) * t).addScaledVector(to.p, t * t);
  });
}

export async function hatchExit(g, { fast = false } = {}) {
  const { station, robot, rig, clock, audio, fx } = g;
  const hatch = station.hatch;
  rig.frame({ point: () => hatch.top.clone().add(new THREE.Vector3(0.25, 0.15, 0)), radius: 0.55, fill: 0.36 });
  robot.setVisible(true);
  robot.place(hatch.bottom, UP, new THREE.Vector3(1, 0, 0));
  hatch.setWarning(true);
  audio.relay();
  await clock.wait(fast ? 0.2 : 0.8);
  fx.particles.puff(hatch.top.clone().add(new THREE.Vector3(0, 0.05, 0)), UP, 1.6);
  audio.hiss(1.2);
  audio.servo(0.6);
  await clock.tween(1.1, (t) => hatch.setOpen(t * t * (3 - 2 * t)));
  audio.servo(0);
  audio.clank(0.8);
  g.mode = 'EXITING AIRLOCK';
  await robot.climbOut(hatch.bottom, hatch.top, new THREE.Vector3(1, 0, 0));
  audio.chirp('ok');
  hatch.setWarning(false);
  rig.frame(g.robotFrame());
  if (!fast) {
    audio.say('robotOut');
    if (g.session.robotIndex === 0) audio.say('opFirstOut');
  }
  // Close the lid behind it once it has walked off.
  clock.wait(2.4).then(() => clock.tween(1.2, (t) => hatch.setOpen(1 - t)));
  return true;
}

export async function jump(g, step, { auto = false } = {}) {
  const { robot, rig, audio, hud, games, session, feed } = g;
  const from = { p: robot.position.clone(), n: robot.up() };
  const to = step.to;
  const dist = from.p.distanceTo(to.p);
  await robot.turnTo(to.p.clone().sub(from.p));
  if (auto) {
    await robot.jump(to, 'clean');
    return true;
  }
  const centre = () => robot.position.clone().lerp(to.p, 0.5);
  rig.frame({ point: centre, radius: dist / 2 + 0.7, fill: 0.85 });
  g.goal = to.p;
  g.mode = 'JUMP PREP';
  g.remindLast();
  hud.markers.set({ path: arcPoints(from, to), target: { p: to.p, label: `POINT ${step.id}`, distance: `RANGE ${dist.toFixed(1)} M` } });
  await hud.terminal.print(`JUMP ${step.id}/5. PLOTTING TRAJECTORY… ${dist.toFixed(1)} M.`);
  robot.state.crouch = 0.2;

  const orient = await games.thrusters.run({
    length: step.seq,
    interval: step.interval,
    label: `JUMP ${step.id}/5`,
    onFire: (i, phase) => robot.puff(i, phase === 'show' ? 0.3 : 0.45),
    onError: (n) => {
      session.errors++;
      robot.wobble(n === 1 ? 1 : 1.6);
      feed.glitch(0.7);
      audio.chirp('worry');
      if (n === 1) {
        hud.banner('DESTABILIZED', { alarm: true });
        audio.say('destab', { wait: 2 });
      }
    },
  });
  if (orient === 'fail') {
    hud.markers.set({ path: null, target: null });
    hud.banner('ATTITUDE LOST', { alarm: true });
    for (let i = 0; i < 4; i++) robot.puff(i, 0.8);
    const kick = robot.up().multiplyScalar(0.7).add(robot.forward().cross(robot.up()).multiplyScalar(0.5));
    robot.tumble(kick, new THREE.Vector3(1, 0.2, 0.4), 3.4);
    return false;
  }

  hud.terminal.print('ATTITUDE SET. CHARGING THE LINE.', { kind: 'dim' });
  const zone = Math.min(0.86, 0.14 + dist * 0.125);
  let kind = await games.pressure.run({
    zone,
    perfect: step.perfect,
    good: step.good,
    speed: step.speed,
    uneven: step.uneven,
    label: `JUMP ${step.id}/5`,
    onValue: (p) => {
      robot.state.crouch = 0.15 + p * 0.75;
      g.pressure = 2 + p * 8;
    },
  });
  if (kind === 'overheat') {
    hud.banner('VALVE OVERHEAT', { alarm: true });
    audio.say('valve', { wait: 2 });
    kind = 'long';
  }
  hud.markers.set({ path: null, target: null });
  g.mode = 'IN FLIGHT';
  rig.frame({ point: centre, radius: dist / 2 + 0.6, fill: 0.8, rate: 1.4 });
  const result = await robot.jump(to, kind);
  g.pressure = 6.2;
  if (result === 'lost') return false;
  if (kind === 'hard') {
    session.hard++;
    rig.kick(1);
    feed.glitch(0.5);
    hud.banner('HARD LANDING', { alarm: true });
    audio.say('hardLanding', { wait: 2 });
    audio.say('opHard', { wait: 4 });
    audio.chirp('worry');
  } else {
    session.clean++;
    hud.banner('LANDING NOMINAL');
    audio.chirp('ok');
  }
  rig.frame(g.robotFrame());
  await hud.terminal.print(kind === 'hard' ? 'HARD LANDING. GRIP RESTORED.' : 'LANDING NOMINAL. GRIP 4/4.', { kind: kind === 'hard' ? 'alarm' : '' });
  return true;
}

// The robot loses grip and drifts off; the camera tries to keep it, then gives up.
export async function loseRobot(g, cause = 'GRIP LOST') {
  const { robot, rig, clock, audio, hud, session, feed } = g;
  g.mode = 'GRIP LOST';
  g.alarm = true;
  hud.markers.set({ path: null, target: null, alarm: true, robotNote: cause });
  hud.banner(cause, { alarm: true, duration: 2.2 });
  audio.alarm(2.4);
  // The operator's reaction; the last robot's loss is answered by the defeat itself.
  if (session.lost < 2) audio.say(session.lost === 0 ? 'opLost1' : 'opLost2', { wait: 2 });
  rig.frame({ point: () => robot.bounds().center, radius: 0.3, fill: 0.08, rate: 2.0 });
  let gain = 1;
  const stop = clock.every((dt) => {
    gain = Math.max(0.05, gain - dt * 0.22);
    if (random() < dt * 3.5) audio.chirp('panic', gain);
    return true;
  });
  hud.terminal.print(`${session.robotName}: ${cause}!`, { kind: 'alarm' });
  await clock.wait(3.6);
  stop();
  await feed.lose('OBJECT OUT OF VIEW', `LINK TO ${session.robotName} LOST`);
  audio.say('lost');
  robot.stopDrift();
  robot.setVisible(false);
  session.lost++;
  hud.markers.set({ robot: null, alarm: false, robotNote: '' });
  g.alarm = false;
  hud.status.robots(session.robotList());
  await hud.terminal.print(`LINK TO ${session.robotName} LOST.`, { kind: 'alarm' });
  await hud.terminal.print(`ROBOTS LEFT: ${session.robotsLeft}.`, { kind: session.robotsLeft ? '' : 'alarm' });
  await clock.wait(1.2);
}
