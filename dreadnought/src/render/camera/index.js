import * as THREE from 'three';
import { CAMERA_MODES } from '../../config.js';
import { createBridgeMode } from './modes/bridge.js';
import { createChaseMode } from './modes/chase.js';
import { createGroundMode } from './modes/ground.js';
import { createSternMode } from './modes/stern.js';
import { createPointerOrbit } from './pointerOrbit.js';
import { blendPose, createPose, keepAboveSurface, localVertical, smoothstep } from './pose.js';
import { createShake } from './shake.js';

// Camera rig: owns the camera modes, routes pointer input to the active one, blends
// between ship-relative modes, layers shake on top and writes the final camera pose.
// Each mode exposes compute(frame, pose, dt) → false when it can no longer hold the shot.

const BLEND_SECONDS = 1.1; // switch time between ship-relative modes
const MAX_DT = 0.1; // a stalled tab must not fling the springs
const MIN_ALTITUDE = 3; // the camera never goes closer to the surface than this
const CUT_MODES = new Set(['ground']); // switching to or from these is a hard cut

export function createCameraRig(ctx) {
  const { camera, canvas } = ctx;
  const pointer = createPointerOrbit(canvas);
  const shake = createShake();
  const modes = {
    chase: createChaseMode(),
    ground: createGroundMode(),
    stern: createSternMode(),
    bridge: createBridgeMode(),
  };

  const activePose = createPose();
  const previousPose = createPose();
  const finalPose = createPose();
  const cleanPose = createPose(); // last blended pose before shake
  // Stand-in outgoing mode for a switch made mid-blend: holds the view as it was.
  const frozen = {
    compute(frame, pose) {
      blendPose(pose, cleanPose, cleanPose, 1);
      return true;
    },
  };
  const _up = new THREE.Vector3();

  let previous = null; // mode being blended out, null when not blending
  let blend = 1;
  let needsReset = true;

  // Routes this frame's drag and wheel to the active mode.
  function routePointer(mode) {
    const { dx, dy, wheel } = pointer.totals;
    if ((dx || dy) && mode.drag) mode.drag(dx, dy);
    if (wheel && mode.wheel) mode.wheel(wheel);
    pointer.clear();
  }

  // Computes the active mode, falling back to chase when it loses the ship.
  function computeActive(frame, dt) {
    let mode = modes[rig.mode];
    if (needsReset) mode.reset(frame, activePose);
    needsReset = false;
    if (mode.compute(frame, activePose, dt)) return mode;
    rig.setMode('chase');
    mode = modes.chase;
    mode.reset(frame, activePose);
    needsReset = false;
    mode.compute(frame, activePose, dt);
    return mode;
  }

  // Mixes the outgoing mode in while a blend is running; result lands in finalPose.
  function resolveBlend(frame, dt) {
    if (!previous) return blendPose(finalPose, activePose, activePose, 1);
    previous.compute(frame, previousPose, dt);
    blend = Math.min(1, blend + dt / BLEND_SECONDS);
    blendPose(finalPose, previousPose, activePose, smoothstep(blend));
    if (blend >= 1) previous = null;
    return finalPose;
  }

  function applyToCamera(pose, env) {
    camera.position.copy(pose.position);
    camera.quaternion.copy(pose.quaternion);
    camera.up.copy(localVertical(_up, pose.position, env.planetCenter));
    if (camera.fov !== pose.fov || camera.near !== pose.near) {
      camera.fov = pose.fov;
      camera.near = pose.near;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  const rig = {
    mode: CAMERA_MODES[0],

    setMode(name) {
      if (!modes[name] || name === rig.mode) return;
      const cut = CUT_MODES.has(name) || CUT_MODES.has(rig.mode);
      if (cut) {
        previous = null;
        blend = 1;
      } else {
        // Blend out of the live mode, or out of the frozen view when a blend is still running.
        previous = previous ? frozen : modes[rig.mode];
        blend = 0;
      }
      rig.mode = name;
      needsReset = true;
    },

    nextMode() {
      rig.setMode(CAMERA_MODES[(CAMERA_MODES.indexOf(rig.mode) + 1) % CAMERA_MODES.length]);
    },

    addTrauma(amount) {
      shake.addTrauma(amount);
    },

    update(frame) {
      const dt = Math.min(Math.max(frame.dt, 0), MAX_DT);
      routePointer(modes[rig.mode]);
      const mode = computeActive(frame, dt);
      const pose = resolveBlend(frame, dt);
      blendPose(cleanPose, pose, pose, 1);

      frame.env.shake = shake.update(frame, dt, mode.shakeScale(frame));
      shake.apply(pose, mode.translateAmp);
      keepAboveSurface(pose.position, frame.env.planetCenter, MIN_ALTITUDE);
      applyToCamera(pose, frame.env);
      frame.cameraMode = rig.mode;
    },

    dispose() {
      pointer.dispose();
    },
  };
  return rig;
}
