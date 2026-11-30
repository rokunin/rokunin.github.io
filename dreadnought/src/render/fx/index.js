import * as THREE from 'three';
import { createAeroFx } from './aeroFx.js';
import { createEngineLights } from './engineLights.js';
import { createGroundBlast } from './groundBlast.js';
import { createLiftPlumes } from './liftPlumes.js';
import { createMainPlumes } from './mainPlumes.js';
import { createPadFrame } from './padFrame.js';
import { createScorch } from './scorch.js';
import { createTrail } from './trail.js';

// The fire: engine plumes, ground blast, scorch, ascent trail, engine light and Max-Q
// effects. Effects run on their own clock (real time × time warp), so smoke keeps pace with
// the sim under warp, and they restart cleanly when the sim does.
const MAX_SIM_DT = 0.4; // the loop caps a frame at 0.1 s, times the largest warp

export function createFx({ scene, ship }) {
  ship.group.updateMatrixWorld();
  const pad = createPadFrame(scene);
  const mainPlumes = createMainPlumes(ship.group);
  const liftPlumes = createLiftPlumes(ship.group);
  const groundBlast = createGroundBlast(pad);
  const scorch = createScorch(pad, liftPlumes.impacts.length);
  const trail = createTrail(scene);
  const lights = createEngineLights(ship.group);
  const aero = createAeroFx(ship.group);
  const shading = createSmokeShading();
  let fxTime = 0;
  let lastSimTime = 0;

  function restartIfSimReset(state) {
    if (state.t + 0.5 < lastSimTime) {
      groundBlast.clear();
      scorch.clear();
      trail.clear();
    }
    lastSimTime = state.t;
  }

  return {
    update(frame) {
      const { state, env, camera } = frame;
      const simDt = Math.min(frame.dt * frame.timeWarp, MAX_SIM_DT);
      fxTime += simDt;
      restartIfSimReset(state);
      ship.group.updateMatrixWorld();
      pad.update(env);
      shading.prepare(camera, env);

      mainPlumes.update(fxTime, state, env);
      liftPlumes.update(fxTime, state, env, pad);
      groundBlast.update(frame, liftPlumes.impacts, fxTime, shading);
      scorch.update(liftPlumes.impacts, simDt, fxTime);
      trail.update(frame, fxTime, shading);
      lights.update(fxTime, state, groundBlast.glow);
      aero.update(fxTime, state, env);
    },
  };
}

// Per-frame lighting inputs shared by every particle pool: the sun in view space
// and sky ambient that fades with the air.
function createSmokeShading() {
  const sunView = new THREE.Vector3();
  const ambient = new THREE.Color();
  return {
    prepare(camera, env) {
      camera.updateMatrixWorld();
      sunView.copy(env.sunDir).transformDirection(camera.matrixWorldInverse);
      ambient.setRGB(0.05 + 0.3 * env.air, 0.05 + 0.36 * env.air, 0.06 + 0.46 * env.air);
    },
    apply(uniforms, time) {
      uniforms.uTime.value = time;
      uniforms.uSunView.value.copy(sunView);
      uniforms.uAmbient.value.copy(ambient);
    },
  };
}
