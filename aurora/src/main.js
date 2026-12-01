import * as THREE from 'three';
import { createAudio } from './audio/index.js';
import { createCameraRig } from './cameras/rig.js';
import { SUN_DIR } from './config.js';
import { createClock } from './core/clock.js';
import { flags } from './core/device.js';
import { createInput } from './core/input.js';
import { createLoop } from './core/loop.js';
import { createDirector } from './game/director.js';
import { createParticles } from './render/fx/particles.js';
import { createSparks } from './render/fx/sparks.js';
import { createLighting } from './render/lighting.js';
import { createRenderer } from './render/renderer.js';
import { createEarth } from './render/space/earth.js';
import { createSky } from './render/space/sky.js';
import { createRobot } from './robot/robot.js';
import { createStation } from './station/index.js';
import { createHud } from './ui/hud.js';
import { createPressure } from './ui/games/pressure.js';
import { createScope } from './ui/games/scope.js';
import { createThrusters } from './ui/games/thrusters.js';
import { createWeld } from './ui/games/weld.js';
import { createWiring } from './ui/games/wiring.js';

// Composition root: builds every system once, hands them to the director and runs the
// frame loop (clock → actors → camera → light → backdrop → effects → overlay → draw).
await Promise.all([
  document.fonts.load('bold 40px "PT Sans Narrow"'),
  document.fonts.load('20px "PT Mono"'),
]).catch(() => {});

const view = createRenderer(document.getElementById('view'));
const clock = createClock();
const input = createInput();
const audio = createAudio();
const sunDir = new THREE.Vector3(...SUN_DIR).normalize();
const ctx = { scene: view.scene, camera: view.camera, renderer: view.renderer, size: view.size };

const earth = createEarth(ctx, sunDir);
const sky = createSky(ctx, sunDir);
const lighting = createLighting(ctx, sunDir);
const fx = { particles: createParticles(ctx), sparks: createSparks(ctx) };
const station = createStation(ctx, fx);
const robot = createRobot({ scene: view.scene, clock, fx, audio });
const rig = createCameraRig(ctx, station.mats);
const hud = createHud(document.getElementById('hud'), { camera: view.camera, clock, audio, rig });
// ?bot plays the mini-games by itself (for automated checks).
const bot = { on: new URLSearchParams(location.search).has('bot') };
const shared = { hud, input, audio, clock, bot };
const games = {
  thrusters: createThrusters(shared),
  pressure: createPressure(shared),
  weld: createWeld(shared),
  wiring: createWiring(shared),
  scope: createScope(shared),
};
const director = createDirector({ clock, rig, hud, audio, station, robot, lighting, view, input, games, fx, earth });

input.on((code, down) => {
  if (down && code === 'KeyM') audio.toggleMute();
  return false;
});

const frame = { dt: 0, time: 0, camera: view.camera, size: view.size };
const last = new THREE.Vector3();
createLoop((realDt) => {
  clock.update(realDt);
  frame.dt = clock.dt;
  frame.time = clock.time;
  robot.update(clock.dt, clock.time);
  director.g.speed = clock.dt > 0 ? robot.position.distanceTo(last) / clock.dt / 1.2 : 0;
  last.copy(robot.position);
  director.update(clock.dt);
  station.update(frame);
  rig.update(frame);
  lighting.update();
  earth.update(frame);
  sky.update(frame);
  fx.particles.update(clock.dt, view.size);
  fx.sparks.update(clock.dt);
  audio.update(realDt);
  hud.update(realDt);
  view.render(clock.time);
}).start();

// Handle for the browser console and automated checks.
window.__game = { THREE, view, clock, robot, rig, station, lighting, fx, hud, director, games, audio, bot };
director.run({ startAt: Number(flags.start) || 0 });
