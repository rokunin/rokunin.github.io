import * as THREE from 'three';
import { SHIP } from '../../config.js';
import { HULL_EDGE, HULL_STATIONS, hullProfile } from './hull.js';
import { stationAt } from './shapes.js';

// Navigation lights (red port, green starboard, white masthead and stern) that blink
// slowly, and rows of running lights under the keel with a pulse travelling to the bow.

const K = SHIP.keelY;
const NAV_RADIUS = 3.2;
const NAV_PERIOD = 2.6; // seconds per blink cycle
const NAV_ON = 0.5; // seconds lit per cycle
const NAV_PEAK = 40;
const NAV_REST = 0.4;
const RED = new THREE.Color(1, 0.06, 0.03);
const GREEN = new THREE.Color(0.05, 1, 0.25);
const WHITE = new THREE.Color(1, 0.95, 0.9);
const RUNNING = { pitch: 36, from: -730, to: 470, strakeEnd: 280, base: 3, pulse: 9, speed: 260, width: 70 };
const AMBER = new THREE.Color(1, 0.7, 0.4);

// Side light at hull station x, on the armour belt, for the given side (+1 starboard).
function beltLight(x, side, t = 0.45) {
  const pts = hullProfile(stationAt(HULL_STATIONS, x));
  const [top, bottom] = [pts[HULL_EDGE.belt], pts[HULL_EDGE.belt + 1]];
  const y = top[1] + (bottom[1] - top[1]) * t;
  return [x, y, side * (top[0] + NAV_RADIUS)];
}

function navLights() {
  const lights = [];
  for (const side of [1, -1]) {
    const color = side > 0 ? GREEN : RED;
    for (const [x, phase] of [[796, 0], [0, 0.9], [-560, 1.6]]) lights.push({ pos: beltLight(x, side), color, phase });
  }
  lights.push(
    { pos: [-566, SHIP.towerTopY, -258], color: WHITE, phase: 0.3 },
    { pos: [-800, SHIP.deckY + 50, 0], color: WHITE, phase: 1.3 },
    { pos: [SHIP.bridge[0] - 40, SHIP.towerTopY, 0], color: RED, phase: 2.0 },
  );
  return lights;
}

function runningLights() {
  const out = [];
  for (let x = RUNNING.from; x <= RUNNING.to; x += RUNNING.pitch) {
    const kw = stationAt(HULL_STATIONS, x).kw;
    out.push([x, K - 0.4, kw - 5], [x, K - 0.4, -(kw - 5)]);
    if (x < RUNNING.strakeEnd) out.push([x, K - 10.4, 15], [x, K - 10.4, -15]);
  }
  return out;
}

function instancedLights(geometry, positions, scale) {
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffffff }), positions.length);
  const m = new THREE.Matrix4();
  positions.forEach((p, i) => {
    mesh.setMatrixAt(i, m.makeScale(...scale).setPosition(...p));
    mesh.setColorAt(i, WHITE);
  });
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.computeBoundingSphere();
  return mesh;
}

export function createLights() {
  const nav = navLights();
  const navMesh = instancedLights(new THREE.IcosahedronGeometry(1, 1), nav.map((l) => l.pos), [NAV_RADIUS, NAV_RADIUS, NAV_RADIUS]);
  const running = runningLights();
  const runMesh = instancedLights(new THREE.BoxGeometry(1, 1, 1), running, [2.2, 0.8, 2.2]);
  const c = new THREE.Color();

  return {
    meshes: [navMesh, runMesh],
    update({ time }) {
      nav.forEach((light, i) => {
        const phase = (time + light.phase) % NAV_PERIOD;
        // Quick rise, slower fade, like an incandescent beacon.
        const on = phase < NAV_ON ? Math.sin((phase / NAV_ON) * Math.PI) : 0;
        navMesh.setColorAt(i, c.copy(light.color).multiplyScalar(NAV_REST + on * NAV_PEAK));
      });
      navMesh.instanceColor.needsUpdate = true;

      const head = RUNNING.from + ((time * RUNNING.speed) % (RUNNING.to - RUNNING.from + 400));
      running.forEach((pos, i) => {
        const d = (head - pos[0]) / RUNNING.width;
        const pulse = d > 0 ? Math.exp(-d * d) : Math.exp(-4 * d * d);
        runMesh.setColorAt(i, c.copy(AMBER).multiplyScalar(RUNNING.base + RUNNING.pulse * pulse));
      });
      runMesh.instanceColor.needsUpdate = true;
    },
  };
}
