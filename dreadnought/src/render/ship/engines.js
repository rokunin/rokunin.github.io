import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHIP } from '../../config.js';
import { STERN_FACE_X } from './hull.js';
import { PORT_SEGMENTS } from './shapes.js';

// Main-engine bells on the stern and lift ports flush in the keel. Bell exteriors and the
// plating around them carry temper colours; the interiors glow with throttle.

const BELL_SEGMENTS = 32;
const BELL_STEPS = 10;
const BELL_SINK = -1; // throats stand just proud of the stern face, which would hide them
const LIFT_DEPTH = 1.2; // lift port depth, in port radii
const IDLE_GLOW = 0.012; // embers only, so a cold bell reads as a dark cavity
const MAIN_PEAK = 3;
const LIFT_PEAK = 2.5;

const HOT = new THREE.Color(1.0, 0.86, 0.66);
const WARM = new THREE.Color(1.0, 0.4, 0.1);
// Temper tints from the hot lip outward, ending at the plain hull grey.
const TEMPER = [
  new THREE.Color(0.08, 0.07, 0.07),
  new THREE.Color(0.42, 0.28, 0.16),
  new THREE.Color(0.24, 0.24, 0.4),
  new THREE.Color(0.3, 0.31, 0.32),
];

function sampleRamp(ramp, t, out) {
  const f = THREE.MathUtils.clamp(t, 0, 1) * (ramp.length - 1);
  const i = Math.min(Math.floor(f), ramp.length - 2);
  return out.copy(ramp[i]).lerp(ramp[i + 1], f - i);
}

// Bell contour from throat (y = 0) to exit (y = length): fast flare, then nearly straight.
function bellGeometry(length, radius, throatFraction) {
  const pts = [];
  for (let i = 0; i <= BELL_STEPS; i++) {
    const t = i / BELL_STEPS;
    pts.push(new THREE.Vector2(radius * (throatFraction + (1 - throatFraction) * Math.sqrt(t)), length * t));
  }
  return new THREE.LatheGeometry(pts, BELL_SEGMENTS);
}

// Writes a colour attribute from each vertex's local position, then bakes `matrix` in.
function finish(geometry, colorAt, matrix) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    colorAt(pos.getX(i), pos.getY(i), pos.getZ(i), c);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.applyMatrix4(matrix);
  return g;
}

// Heat-stained ring of plating around an opening, lying in its local XY plane.
function stainRing(radius, matrix) {
  const ring = new THREE.RingGeometry(radius * 0.9, radius * 1.65, PORT_SEGMENTS, 3);
  return finish(ring, (x, y, z, c) => sampleRamp(TEMPER, (Math.hypot(x, y) / radius - 0.9) / 0.75, c), matrix);
}

function glowColor(t, c) {
  return c.copy(HOT).multiplyScalar(1.4).lerp(WARM.clone().multiplyScalar(0.45), Math.pow(t, 0.6));
}

// Glowing interior cone plus a white-hot throat disc, in local bell space.
function glowParts(length, radius, throatFraction, matrix) {
  const cone = finish(bellGeometry(length, radius, throatFraction), (x, y, z, c) => glowColor(y / length, c), matrix);
  const disc = new THREE.CircleGeometry(radius * throatFraction * 1.02, BELL_SEGMENTS).rotateX(-Math.PI / 2);
  disc.deleteAttribute('uv');
  cone.deleteAttribute('uv');
  return [cone, finish(disc, (x, y, z, c) => c.copy(HOT).multiplyScalar(1.8), matrix)];
}

function buildMainEngines(heat, glow) {
  const toStern = new THREE.Matrix4().makeRotationZ(Math.PI / 2); // bell axis +Y → exhaust -X
  for (const { pos, radius } of SHIP.mainEngines) {
    const length = STERN_FACE_X - pos[0] + BELL_SINK; // exit exactly at pos
    const place = new THREE.Matrix4().makeTranslation(pos[0] + length, pos[1], pos[2]).multiply(toStern);
    const shell = finish(bellGeometry(length, radius * 1.04, 0.5), (x, y, z, c) => sampleRamp(TEMPER, 0.25 + 0.6 * (1 - y / length), c), place);
    shell.deleteAttribute('uv');
    heat.push(shell);
    glow.push(...glowParts(length - 0.5, radius, 0.46, place));
    const face = new THREE.Matrix4().makeTranslation(STERN_FACE_X - 0.3, pos[1], pos[2]).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2));
    const ring = stainRing(radius * 1.08, face);
    ring.deleteAttribute('uv');
    heat.push(ring);
  }
}

function buildLiftPorts(heat, glow) {
  for (const { pos, radius } of SHIP.liftEngines) {
    const depth = radius * LIFT_DEPTH;
    // Bell axis +Y flipped to point down, exit flush with the keel at pos.y.
    const place = new THREE.Matrix4().makeTranslation(pos[0], pos[1] + depth, pos[2]).multiply(new THREE.Matrix4().makeRotationX(Math.PI));
    glow.push(...glowParts(depth, radius, 0.5, place));
    const keel = new THREE.Matrix4().makeTranslation(pos[0], pos[1] - 0.25, pos[2]).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    const ring = stainRing(radius, keel);
    ring.deleteAttribute('uv');
    heat.push(ring);
  }
}

function glowMesh(parts) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  mesh.castShadow = mesh.receiveShadow = false;
  return mesh;
}

export function createEngines(materials) {
  const heat = [];
  const mainParts = [];
  const liftParts = [];
  buildMainEngines(heat, mainParts);
  buildLiftPorts(heat, liftParts);
  const heatMesh = new THREE.Mesh(mergeGeometries(heat), materials.heat);
  heatMesh.castShadow = heatMesh.receiveShadow = true;
  const mainGlow = glowMesh(mainParts);
  const liftGlow = glowMesh(liftParts);

  return {
    meshes: [heatMesh, mainGlow, liftGlow],
    update({ state, time }) {
      // Two incommensurate sines give an uneven, living flicker.
      const flicker = (phase) => 1 + 0.06 * Math.sin(time * 31 + phase) + 0.04 * Math.sin(time * 57.3 + phase * 2.1);
      mainGlow.material.color.setScalar(IDLE_GLOW + state.mainThrottle * MAIN_PEAK * flicker(0));
      liftGlow.material.color.setScalar(IDLE_GLOW + state.liftThrottle * LIFT_PEAK * flicker(1.7));
    },
  };
}
