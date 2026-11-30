import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

// The launch pad's local frame: origin at the pad surface point, +Y along the surface normal.
// Render space has a floating origin, so anything left behind in the world stores its
// positions here and its root object is re-placed at env.padPos every frame.
export function createPadFrame(scene) {
  const root = new THREE.Group();
  root.name = 'fx-pad-root';
  scene.add(root);
  const toLocal = new THREE.Quaternion();

  return {
    root,
    update(env) {
      root.position.copy(env.padPos);
      root.quaternion.setFromUnitVectors(UP, env.padUp);
      toLocal.copy(root.quaternion).invert();
      root.updateMatrixWorld();
    },
    // Render-space point → pad-local point (written into out).
    pointToLocal(point, out) {
      return out.copy(point).sub(root.position).applyQuaternion(toLocal);
    },
    // Render-space direction → pad-local direction (written into out).
    dirToLocal(dir, out) {
      return out.copy(dir).applyQuaternion(toLocal);
    },
  };
}
