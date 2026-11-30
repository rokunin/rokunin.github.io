import { createAudio } from './audio/index.js';
import { CAMERA_MODES, FLIGHT } from './config.js';
import { createEnv, updateEnv } from './core/env.js';
import { createInput } from './core/input.js';
import { createLoop } from './core/loop.js';
import { createCameraRig } from './render/camera/index.js';
import { createFx } from './render/fx/index.js';
import { createLighting } from './render/lighting.js';
import { createPlanet } from './render/planet/index.js';
import { createRenderer } from './render/renderer.js';
import { createShip } from './render/ship/index.js';
import { createSim } from './sim/index.js';
import { createHud } from './ui/hud.js';
import { createTouchControls } from './ui/touch/index.js';

// Composition root: builds every system once, then runs sim → env → systems → draw.
const canvas = document.getElementById('view');
const view = createRenderer(canvas);
const sim = createSim();
const input = createInput();
const env = createEnv();
const touch = createTouchControls({ push: input.push });
const ctx = { scene: view.scene, camera: view.camera, renderer: view.renderer, canvas };

const ship = createShip(ctx);
ctx.ship = ship;
const rig = createCameraRig(ctx);
// Update order matters: the ship is posed first, the camera follows it, and only
// then do the systems that depend on the camera position run.
const systems = [
  ship,
  rig,
  createLighting(ctx),
  createPlanet(ctx),
  createFx(ctx),
  createHud({ ...ctx, root: document.getElementById('hud') }),
  createAudio(ctx),
  touch,
];

let warpIndex = 0;
const frame = { dt: 0, time: 0, state: sim.state, env, camera: view.camera, cameraMode: rig.mode, timeWarp: 1 };

function handleAction(action) {
  const [group, arg] = action.split(':');
  if (group === 'camera') arg === 'next' ? rig.nextMode() : CAMERA_MODES.includes(arg) && rig.setMode(arg);
  else if (group === 'warp') warpIndex = (warpIndex + 1) % FLIGHT.timeWarps.length;
  else if (group === 'throttle') {
    input.controls[arg === 'cut' ? 'cutAll' : 'fullAll'] = true;
    touch.clearTargets();
  } else if (action === 'restart') {
    sim.reset();
    touch.clearTargets();
  }
}

function simulate(dt) {
  touch.apply(input.controls, sim.state);
  sim.step(input.controls, dt);
  input.controls.cutAll = false;
  input.controls.fullAll = false;
}

function render(dt, time) {
  input.drainActions().forEach(handleAction);
  frame.dt = dt;
  frame.time = time;
  frame.state = sim.state;
  frame.cameraMode = rig.mode;
  frame.timeWarp = FLIGHT.timeWarps[warpIndex];
  updateEnv(env, sim.state);
  for (const system of systems) system.update(frame);
  view.render();
}

createLoop({ simulate, render, getTimeScale: () => FLIGHT.timeWarps[warpIndex] }).start();

// Handle for the browser console and for automated checks.
window.__game = { sim, frame, rig, view };
