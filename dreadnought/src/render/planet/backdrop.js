import * as THREE from 'three';
import { backdropFrag, backdropVert } from './backdropFrag.glsl.js';

// One full-screen triangle drawn before everything else: sky, planet, clouds, sun, stars.
export function createBackdrop(scene, planetUniforms) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));

  const uniforms = {
    ...planetUniforms,
    uPlInvProj: { value: new THREE.Matrix4() },
    uPlCamRot: { value: new THREE.Matrix3() },
  };
  const material = new THREE.ShaderMaterial({
    name: 'PlanetBackdrop',
    uniforms,
    vertexShader: backdropVert,
    fragmentShader: backdropFrag,
    depthTest: false,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  scene.add(mesh);

  return {
    update(camera) {
      camera.updateMatrixWorld();
      uniforms.uPlInvProj.value.copy(camera.projectionMatrixInverse);
      uniforms.uPlCamRot.value.setFromMatrix4(camera.matrixWorld);
    },
  };
}
