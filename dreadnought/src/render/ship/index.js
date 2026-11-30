import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createEngines } from './engines.js';
import { buildGreebles } from './greebles.js';
import { buildHull } from './hull.js';
import { createLights } from './lights.js';
import { createShipMaterials } from './materials.js';
import { buildSponsons } from './sponsons.js';
import { buildSuperstructure } from './superstructure.js';
import { createWindows } from './windows.js';

// The dreadnought: a 1.6 km armoured wedge with a forked prow, built procedurally.
// Ship frame: +X bow, +Y dorsal, +Z starboard, origin at hull centre, 1 unit = 1 m.

const VIBRATION = 0.0006; // radians at full thrust: felt in the frame, never seen as motion

// Static geometry is merged per material so the whole hull costs a handful of draw calls.
// `detail` uses the hull material but casts no shadow (small greebles).
const LAYERS = [
  { key: 'hull', material: 'hull', castShadow: true },
  { key: 'dark', material: 'dark', castShadow: true },
  { key: 'detail', material: 'hull', castShadow: false },
];

function addMergedLayers(group, parts, materials) {
  for (const { key, material, castShadow } of LAYERS) {
    const geometries = parts.flatMap((part) => part[key] ?? []);
    if (!geometries.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(geometries), materials[material]);
    mesh.name = `ship-${key}`;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

export function createShip({ scene }) {
  const group = new THREE.Group();
  group.name = 'dreadnought';
  const materials = createShipMaterials();
  const parts = [buildHull(), buildSponsons(), buildSuperstructure(), buildGreebles(materials)];
  addMergedLayers(group, parts, materials);
  for (const part of parts) for (const mesh of part.meshes ?? []) group.add(mesh);

  const engines = createEngines(materials);
  const windows = createWindows();
  const lights = createLights();
  group.add(...engines.meshes, windows.mesh, ...lights.meshes);
  scene.add(group);

  return {
    group,
    update(frame) {
      const { state, time } = frame;
      // Barely perceptible structural hum, growing with thrust.
      const thrust = Math.max(state.mainThrottle, 0.8 * state.liftThrottle);
      const a = VIBRATION * thrust;
      group.rotation.x = a * (0.6 * Math.sin(time * 13.1) + 0.4 * Math.sin(time * 7.3 + 1));
      group.rotation.y = a * 0.5 * Math.sin(time * 11.7 + 2);
      group.rotation.z = state.heading + a * 0.4 * Math.sin(time * 9.1);
      engines.update(frame);
      windows.update(frame);
      lights.update(frame);
    },
  };
}
