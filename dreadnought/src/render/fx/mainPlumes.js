import * as THREE from 'three';
import { SHIP } from '../../config.js';
import { createPlumeSet } from './plumeSet.js';

const LENGTH_RADII = 16; // full-throttle sea-level plume length, in nozzle radii
const LAYERS = [
  { lengthScale: 1.0, radiusScale: 1.12, brightness: 0.55, core: 0 }, // turbulent envelope
  { lengthScale: 0.5, radiusScale: 0.72, brightness: 2.4, core: 1 }, // white-hot core
];

// Main engine plumes, attached to the ship group, exhausting toward ship -X.
export function createMainPlumes(shipGroup) {
  const set = createPlumeSet({
    name: 'fx-main-plumes',
    engines: SHIP.mainEngines,
    exhaustDir: new THREE.Vector3(-1, 0, 0),
    length: LENGTH_RADII,
    layers: LAYERS,
  });
  shipGroup.add(set.group);
  return {
    update(fxTime, state, env) {
      set.update(fxTime, state.mainThrottle, env.air);
    },
  };
}
