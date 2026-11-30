import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLANET } from '../../config.js';

// Collects coloured primitives in pad-local metres and merges them into one geometry, so
// a whole class of structures costs a single draw call. Lamps are collected alongside
// as plain records for the instanced light mesh.

export const COLOURS = {
  concrete: [0.4, 0.39, 0.36],
  paleConcrete: [0.55, 0.54, 0.5],
  steel: [0.22, 0.23, 0.25],
  darkSteel: [0.08, 0.085, 0.09],
  signalRed: [0.55, 0.09, 0.03],
  white: [0.7, 0.7, 0.68],
  tank: [0.74, 0.74, 0.72],
  wall: [0.28, 0.31, 0.34],
  roof: [0.16, 0.17, 0.18],
  rust: [0.32, 0.17, 0.08],
};

export const LAMP = {
  warm: [3.2, 2.2, 1.2],
  cool: [2.2, 2.8, 3.4],
  flood: [9, 8.2, 7],
  red: [5, 0.25, 0.1],
  amber: [4, 2.2, 0.4],
  blue: [0.6, 1.4, 4.5],
};

// Height of the sphere below the pad's tangent plane at horizontal offset (x, z).
export function curvatureDrop(x, z) {
  return (x * x + z * z) / (2 * PLANET.radius);
}

export function createParts() {
  const geometries = [];
  const lamps = [];

  function add(geometry, colour) {
    const count = geometry.attributes.position.count;
    const colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colours.set(colour, i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    geometries.push(geometry);
    return geometry;
  }

  return {
    lamps,
    // Axis-aligned box standing on y = base, centred on (x, z), optionally turned about Y.
    box(size, [x, base, z], colour, turn = 0) {
      const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
      if (turn) g.rotateY(turn);
      g.translate(x, base + size[1] / 2, z);
      return add(g, colour);
    },
    // Thin box from point a to point b (struts, braces, pipes).
    beam(a, b, thickness, colour) {
      const from = new THREE.Vector3(...a);
      const dir = new THREE.Vector3(...b).sub(from);
      const g = new THREE.BoxGeometry(thickness, dir.length(), thickness);
      g.translate(0, dir.length() / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      g.applyQuaternion(q);
      g.translate(from.x, from.y, from.z);
      return add(g, colour);
    },
    cylinder(radius, height, [x, base, z], colour, segments = 12) {
      const g = new THREE.CylinderGeometry(radius, radius, height, segments);
      g.translate(x, base + height / 2, z);
      return add(g, colour);
    },
    sphere(radius, [x, y, z], colour) {
      const g = new THREE.SphereGeometry(radius, 12, 8);
      g.translate(x, y, z);
      return add(g, colour);
    },
    // Half cylinder lying along X: arched hangar roofs.
    vault(length, radius, [x, base, z], colour) {
      const g = new THREE.CylinderGeometry(radius, radius, length, 10, 1, false, 0, Math.PI);
      g.rotateZ(Math.PI / 2);
      g.translate(x, base, z);
      return add(g, colour);
    },
    lamp(position, size, colour, turn = 0) {
      lamps.push({ position, size, colour, turn });
    },
    // One merged geometry, bent onto the planet's curvature.
    build() {
      const merged = mergeGeometries(geometries.map((g) => g.toNonIndexed()));
      geometries.forEach((g) => g.dispose());
      const pos = merged.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) - curvatureDrop(pos.getX(i), pos.getZ(i)));
      merged.computeBoundingSphere();
      return merged;
    },
  };
}
