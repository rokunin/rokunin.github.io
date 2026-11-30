import { CAMERA_MODES } from '../../config.js';

// STUB — replaced by the camera agent.
export function createCameraRig({ camera }) {
  const rig = {
    mode: CAMERA_MODES[0],
    setMode(name) { rig.mode = name; },
    nextMode() { rig.mode = CAMERA_MODES[(CAMERA_MODES.indexOf(rig.mode) + 1) % CAMERA_MODES.length]; },
    addTrauma() {},
    update({ env }) {
      camera.position.set(-1800, 500, 2200);
      camera.up.copy(env.up);
      camera.lookAt(0, 0, 0);
    },
  };
  return rig;
}
