import * as THREE from 'three';
import { SHIP } from '../../config.js';

// Flickering warm point lights from the exhaust: under the keel for the lift thrusters,
// behind the stern for the main engines. Physical units (candela, inverse-square decay),
// sized for a 1.6 km hull: a keel light gives roughly the sun's strength (3 lux here) at
// about 100 m and a fiery wash out to several hundred metres. The lights always exist (intensity 0 when idle) so the
// scene's light count, and therefore every lit shader, never changes.
const KEEL_INTENSITY = 3.5e4; // candela per keel light at full lift throttle
const STERN_INTENSITY = 1.2e5; // candela at full main throttle
const RANGE = 9000;
const KEEL_DROP = 25; // metres below the keel (lift nozzles start 55 m above the pad)
const FIRE_COLOR = new THREE.Color(1.0, 0.55, 0.25);

const KEEL_SPOTS = [
  [-430, SHIP.keelY - KEEL_DROP, 0],
  [-60, SHIP.keelY - KEEL_DROP, 0],
  [330, SHIP.keelY - KEEL_DROP, 0],
];
const STERN_SPOT = [-800 - 420, 30, 0]; // inside the plume, clear of the pad

export function createEngineLights(shipGroup) {
  const make = (pos) => {
    const light = new THREE.PointLight(FIRE_COLOR, 0, RANGE, 2);
    light.castShadow = false;
    light.position.fromArray(pos);
    shipGroup.add(light);
    return light;
  };
  const keel = KEEL_SPOTS.map(make);
  const stern = make(STERN_SPOT);
  const flicker = (t, seed) => 0.82 + 0.1 * Math.sin(t * 41 + seed) + 0.08 * Math.sin(t * 17.3 + seed * 2.1);

  return {
    update(time, state, groundGlow) {
      // Near the ground the burning dust bounces extra light back up onto the hull.
      const keelLevel = state.liftThrottle * (1 + 0.6 * groundGlow);
      keel.forEach((light, i) => {
        light.intensity = KEEL_INTENSITY * keelLevel * flicker(time, i * 3.7);
      });
      stern.intensity = STERN_INTENSITY * state.mainThrottle * flicker(time, 11);
    },
  };
}
