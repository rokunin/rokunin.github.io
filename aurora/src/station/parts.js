import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Geometry builders for the station and a batch that merges everything sharing a
// material into one mesh. Modules are surfaces of revolution around the station X axis.
// Angle θ = 0 is the nadir (−Y), θ = π the zenith (+Y), θ = π/2 starboard (+Z), so a
// painted texture's u = 0.5 column runs along the top of the module.

const tmpV = new THREE.Vector3();

// Revolves a profile [[x, r], ...] around X. Each consecutive pair is its own band, so
// profile corners stay sharp. uv: 'norm' (u = θ/2π, v = arc length / total) or
// 'metres' (both in metres, for tiling materials).
export function revolveX(profile, { segments = 64, uv = 'norm', theta0 = 0, theta1 = Math.PI * 2, lengthScale = null } = {}) {
  const pos = [];
  const nor = [];
  const uvs = [];
  const idx = [];
  let total = 0;
  const lengths = [0];
  for (let i = 1; i < profile.length; i++) {
    total += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
    lengths.push(total);
  }
  const vScale = uv === 'norm' ? 1 / (lengthScale ?? total) : 1;
  for (let b = 0; b < profile.length - 1; b++) {
    const [x0, r0] = profile[b];
    const [x1, r1] = profile[b + 1];
    const dx = x1 - x0;
    const dr = r1 - r0;
    const len = Math.hypot(dx, dr) || 1;
    // Outward normal in the (x, r) plane: perpendicular to the profile direction.
    const nx = -dr / len;
    const nr = dx / len;
    const base = pos.length / 3;
    for (let s = 0; s <= segments; s++) {
      const t = theta0 + ((theta1 - theta0) * s) / segments;
      const cy = -Math.cos(t);
      const cz = Math.sin(t);
      for (const [x, r, l] of [[x0, r0, lengths[b]], [x1, r1, lengths[b + 1]]]) {
        pos.push(x, r * cy, r * cz);
        nor.push(nx, nr * cy, nr * cz);
        if (uv === 'norm') uvs.push(t / (Math.PI * 2), l * vScale);
        else uvs.push(t * Math.max(r0, r1), l);
      }
    }
    for (let s = 0; s < segments; s++) {
      const a = base + s * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

// Flat annulus facing ±X at x, for module end caps and docking rings.
export function discX(x, rInner, rOuter, facing = 1, segments = 64) {
  const geo = new THREE.RingGeometry(rInner, rOuter, segments, 1);
  geo.rotateY(facing > 0 ? Math.PI / 2 : -Math.PI / 2);
  geo.translate(x, 0, 0);
  return planarUV(geo);
}

// Replaces UVs with a planar projection in metres along the dominant normal axis.
export function planarUV(geo, scale = 1) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    let u;
    let v;
    if (ax >= ay && ax >= az) [u, v] = [p.getZ(i), p.getY(i)];
    else if (ay >= az) [u, v] = [p.getX(i), p.getZ(i)];
    else [u, v] = [p.getX(i), p.getY(i)];
    uv[i * 2] = u * scale;
    uv[i * 2 + 1] = v * scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

export function box(w, h, d) {
  return planarUV(new THREE.BoxGeometry(w, h, d));
}

// Cylinder along an arbitrary segment a → b.
export function rod(a, b, radius, radial = 10, radius2 = radius) {
  const dir = tmpV.subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius2, radius, len, radial, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  geo.applyQuaternion(q);
  geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return geo;
}

export function tube(points, radius, { segments = 32, radial = 8, closed = false, tension = 0.5 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', tension);
  return new THREE.TubeGeometry(curve, segments, radius, radial, closed);
}

// A grab handrail: two standoffs and a bar, offset `height` along `normal`.
export function handrail(a, b, normal, height = 0.07, radius = 0.013) {
  const n = normal.clone().normalize();
  const along = new THREE.Vector3().subVectors(b, a).normalize();
  const inset = 0.035;
  const pts = [
    a.clone(),
    a.clone().addScaledVector(n, height * 0.8),
    a.clone().addScaledVector(n, height).addScaledVector(along, inset),
    b.clone().addScaledVector(n, height).addScaledVector(along, -inset),
    b.clone().addScaledVector(n, height * 0.8),
    b.clone(),
  ];
  return tube(pts, radius, { segments: 24, radial: 6, tension: 0.1 });
}

// Collects geometries per material key and merges them into one mesh each.
export function createBatch() {
  const parts = new Map();
  const batch = {
    add(key, geometry, matrix = null) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      if (matrix) g.applyMatrix4(matrix);
      for (const name of Object.keys(g.attributes)) {
        if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      }
      if (!g.attributes.uv) planarUV(g);
      g.clearGroups();
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key).push(g);
      return batch;
    },
    // materials: key → material. Returns a Group with one shadowed mesh per key.
    build(materials, { castShadow = true, receiveShadow = true } = {}) {
      const group = new THREE.Group();
      for (const [key, list] of parts) {
        const material = materials[key];
        if (!material) throw new Error(`station batch: no material "${key}"`);
        const mesh = new THREE.Mesh(mergeGeometries(list, false), material);
        mesh.name = key;
        mesh.castShadow = castShadow && !material.emissiveIntensity;
        mesh.receiveShadow = receiveShadow;
        group.add(mesh);
      }
      parts.clear();
      return group;
    },
  };
  return batch;
}

export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Matrix placing local +Y along `normal` at `position`, with an optional spin about it.
export function frameAt(position, normal, spin = 0) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal.clone().normalize());
  if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));
  return new THREE.Matrix4().compose(position, q, new THREE.Vector3(1, 1, 1));
}

// Point and outward normal on a module surface of radius r at axial x and angle θ.
export function onHull(x, r, theta) {
  const n = new THREE.Vector3(0, -Math.cos(theta), Math.sin(theta));
  return { p: new THREE.Vector3(x, 0, 0).addScaledVector(n, r), n };
}
