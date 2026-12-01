import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { makeCanvas } from '../textures/canvas.js';

// Pieces shared by the four damage sites.

// A jagged crack as normalised points: t (0..1 along) and offset (−1..1 across).
// The weld mini-game draws exactly this shape, so the screen matches the hull.
export function makeCrack(seed, points = 11) {
  const rand = createRandom(seed);
  const out = [];
  let off = 0;
  for (let i = 0; i < points; i++) {
    const t = i / (points - 1);
    off = THREE.MathUtils.clamp(off + (rand() - 0.5) * 0.9, -0.8, 0.8);
    out.push([t, i === 0 || i === points - 1 ? off * 0.5 : off]);
  }
  return out;
}

// Map a crack onto a surface patch centred at `centre` with axes `along`/`across` (metres).
export function crackTo3D(crack, centre, along, across, length, width) {
  return crack.map(([t, o]) =>
    centre.clone().addScaledVector(along, (t - 0.5) * length).addScaledVector(across, o * width * 0.5));
}

// A flat ribbon following a polyline, lying on a surface with normal `n`, lifted by `lift`.
export function ribbon(points, n, width, lift = 0.002) {
  const pos = [];
  const idx = [];
  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const dir = new THREE.Vector3().subVectors(next, prev).normalize();
    const side = new THREE.Vector3().crossVectors(n, dir).normalize().multiplyScalar(width / 2);
    const p = points[i].clone().addScaledVector(n, lift);
    pos.push(...p.clone().add(side).toArray(), ...p.clone().sub(side).toArray());
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Soft scorch / frost stain texture for decals.
export function stainTexture(inner, outer, seed = 1) {
  const c = makeCanvas(256);
  const g = c.getContext('2d');
  const rand = createRandom(seed);
  for (let i = 0; i < 14; i++) {
    const x = 128 + (rand() - 0.5) * 70;
    const y = 128 + (rand() - 0.5) * 40;
    const r = 40 + rand() * 70;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, inner);
    grd.addColorStop(1, outer);
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function decal(texture, w, h, position, normal, opacity = 1) {
  const mat = new THREE.MeshStandardMaterial({ map: texture, transparent: true, opacity, depthWrite: false, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), mat);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
  mesh.position.copy(position).addScaledVector(normal, 0.003);
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}

// Status lamp on a damaged unit: blinks red while faulty, steady green once repaired.
export function statusLamp(position) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff2a12, emissiveIntensity: 6 });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mat);
  mesh.position.copy(position);
  let ok = false;
  return {
    mesh,
    set(isOk) {
      ok = isOk;
      mat.emissive.set(ok ? 0x2cff5a : 0xff2a12);
    },
    update(time) {
      mat.emissiveIntensity = ok ? 5 : time % 0.8 < 0.4 ? 7 : 0.3;
    },
  };
}

// Molten-then-cooling weld bead along a polyline; `reveal(t)` shows it up to fraction t.
export function weldBead(points, n) {
  const geo = ribbon(points, n, 0.016, 0.004);
  const mat = new THREE.MeshStandardMaterial({ color: 0x5a5650, roughness: 0.45, metalness: 0.8, emissive: 0xff7a20, emissiveIntensity: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  const quads = points.length - 1;
  let heat = 0;
  const api = {
    mesh,
    reveal(t) {
      geo.setDrawRange(0, Math.round(THREE.MathUtils.clamp(t, 0, 1) * quads) * 6);
    },
    heat(h) {
      heat = Math.max(heat, h);
    },
    update(dt) {
      heat = Math.max(0, heat - dt * 0.5);
      mat.emissiveIntensity = heat * 3.5;
    },
  };
  api.reveal(0);
  return api;
}
