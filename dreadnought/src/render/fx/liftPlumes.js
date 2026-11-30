import * as THREE from 'three';
import { SHIP } from '../../config.js';
import { createPlumeSet } from './plumeSet.js';

const LENGTH_RADII = 30; // full-throttle sea-level plume length, in nozzle radii
const BLAST_REACH = 1500; // beyond this nozzle-to-ground distance the ground feels nothing
const LAYERS = [
  { lengthScale: 1.0, radiusScale: 1.15, brightness: 1.3, core: 0 },
  { lengthScale: 0.45, radiusScale: 0.7, brightness: 4.5, core: 1 },
];

// Lift thruster plumes under the keel (exhaust toward ship -Y). Also works out where each
// plume meets the ground, in the pad frame, for the ground blast, scorch and lights:
// impacts[i] = { point (pad-local), distance (m along the axis), strength 0..1 }.
export function createLiftPlumes(shipGroup) {
  const engines = SHIP.liftEngines;
  const set = createPlumeSet({
    name: 'fx-lift-plumes',
    engines,
    exhaustDir: new THREE.Vector3(0, -1, 0),
    length: LENGTH_RADII,
    layers: LAYERS,
  });
  shipGroup.add(set.group);

  const impacts = engines.map((e) => ({ point: new THREE.Vector3(), distance: Infinity, strength: 0, radius: e.radius }));
  const nozzle = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const localAxis = new THREE.Vector3();

  function traceImpacts(throttle, pad) {
    axis.set(0, -1, 0).transformDirection(shipGroup.matrixWorld);
    pad.dirToLocal(axis, localAxis);
    engines.forEach((engine, i) => {
      const impact = impacts[i];
      nozzle.fromArray(engine.pos).applyMatrix4(shipGroup.matrixWorld);
      pad.pointToLocal(nozzle, impact.point);
      const height = impact.point.y;
      const t = localAxis.y < -0.05 ? height / -localAxis.y : Infinity;
      impact.distance = t > 0 ? t : Infinity;
      if (Number.isFinite(impact.distance)) impact.point.addScaledVector(localAxis, impact.distance);
      const reach = 1 - THREE.MathUtils.smoothstep(impact.distance, 150, BLAST_REACH);
      impact.strength = throttle * reach;
      set.setGroundDistance(i, impact.distance);
    });
  }

  return {
    impacts,
    update(fxTime, state, env, pad) {
      traceImpacts(state.liftThrottle, pad);
      set.update(fxTime, state.liftThrottle, env.air);
    },
  };
}
