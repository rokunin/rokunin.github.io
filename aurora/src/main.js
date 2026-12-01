import * as THREE from 'three';
import { createCameraRig } from './cameras/rig.js';
import { SUN_DIR } from './config.js';
import { createClock } from './core/clock.js';
import { createLoop } from './core/loop.js';
import { createParticles } from './render/fx/particles.js';
import { createSparks } from './render/fx/sparks.js';
import { createLighting } from './render/lighting.js';
import { createRenderer } from './render/renderer.js';
import { createEarth } from './render/space/earth.js';
import { createSky } from './render/space/sky.js';
import { createRobot } from './robot/robot.js';
import { createStation } from './station/index.js';

// Composition root (bootstrap version for render checks).
await Promise.all([
  document.fonts.load('bold 40px "PT Sans Narrow"'),
  document.fonts.load('20px "PT Mono"'),
]).catch(() => {});

const canvas = document.getElementById('view');
const view = createRenderer(canvas);
const clock = createClock();
const sunDir = new THREE.Vector3(...SUN_DIR).normalize();
const ctx = { scene: view.scene, camera: view.camera, renderer: view.renderer, size: view.size };

const earth = createEarth(ctx, sunDir);
const sky = createSky(ctx, sunDir);
const lighting = createLighting(ctx, sunDir);
const fx = { particles: createParticles(ctx), sparks: createSparks(ctx) };
const station = createStation(ctx, fx);
const robot = createRobot({ scene: view.scene, clock, fx, audio: null });
const rig = createCameraRig(ctx, station.mats);

robot.place(new THREE.Vector3(-13.4, 1.1, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0));
rig.frame({ point: () => robot.bounds().center, radius: 0.35, fill: 0.14 });
rig.setLive('KN01');

const frame = { dt: 0, time: 0, camera: view.camera, size: view.size };
createLoop((realDt) => {
  clock.update(realDt);
  frame.dt = clock.dt;
  frame.time = clock.time;
  robot.update(clock.dt, clock.time);
  station.update(frame);
  rig.update(frame);
  lighting.focus.copy(robot.position);
  lighting.update();
  earth.update(frame);
  sky.update(frame);
  fx.particles.update(clock.dt, view.size);
  fx.sparks.update(clock.dt);
  view.render(clock.time);
}).start();

window.__game = { THREE, view, clock, robot, rig, station, lighting, fx };
