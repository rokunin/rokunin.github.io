import * as THREE from 'three';
import { patchAtmosphere } from './aerialPatch.js';
import { curvatureDrop } from './meshParts.js';

// Every lamp, window and beacon of the complex as one instanced, unlit, HDR-bright box.
// Values above 1 bloom a little; aerial perspective still dims distant ones.

export function createSiteLights(lamps, planetUniforms) {
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
  patchAtmosphere(material, planetUniforms);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, lamps.length);
  mesh.name = 'LaunchSiteLights';

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const colour = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  lamps.forEach((lamp, i) => {
    const [x, y, z] = lamp.position;
    position.set(x, y - curvatureDrop(x, z), z);
    rotation.setFromAxisAngle(up, lamp.turn || 0);
    scale.set(...lamp.size);
    mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
    mesh.setColorAt(i, colour.setRGB(...lamp.colour));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}
