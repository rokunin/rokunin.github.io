import * as THREE from 'three';
import { createPlumeGeometry, createPlumeMaterial } from './plumeMaterial.js';
import { RENDER_ORDER } from './renderOrder.js';

const NO_GROUND = 1e5;

// One family of exhaust plumes (every nozzle of one engine bank) drawn as two instanced
// layers: a wide turbulent envelope and a tight white-hot core. Two draw calls per bank.
// engines: [{ pos: [x, y, z], radius }], exhaustDir: ship-frame unit vector.
export function createPlumeSet({ name, engines, exhaustDir, length, layers }) {
  const group = new THREE.Group();
  group.name = name;
  const geometry = createPlumeGeometry();
  const ground = new THREE.InstancedBufferAttribute(new Float32Array(engines.length).fill(NO_GROUND), 1);
  ground.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aGround', ground);

  const materials = layers.map(createPlumeMaterial);
  for (const material of materials) {
    material.uniforms.uLength.value = length;
    const mesh = new THREE.InstancedMesh(geometry, material, engines.length);
    mesh.frustumCulled = false; // the shell is reshaped in the vertex shader
    mesh.renderOrder = RENDER_ORDER.plumes;
    placeInstances(mesh, engines, exhaustDir);
    group.add(mesh);
  }

  return {
    group,
    // Distance from each nozzle to the ground along its exhaust axis, metres (Infinity: none).
    setGroundDistance(index, metres) {
      const value = Number.isFinite(metres) ? Math.max(0.2, metres / engines[index].radius) : NO_GROUND;
      if (ground.array[index] !== value) {
        ground.array[index] = value;
        ground.needsUpdate = true;
      }
    },
    update(time, throttle, air) {
      for (const material of materials) {
        material.uniforms.uTime.value = time;
        material.uniforms.uThrottle.value = throttle;
        material.uniforms.uAir.value = air;
      }
      group.visible = throttle > 0.002;
    },
  };
}

function placeInstances(mesh, engines, exhaustDir) {
  const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), exhaustDir);
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  engines.forEach((engine, i) => {
    scale.setScalar(engine.radius);
    matrix.compose(new THREE.Vector3(...engine.pos), rotation, scale);
    mesh.setMatrixAt(i, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
}
