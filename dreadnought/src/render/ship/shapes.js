import * as THREE from 'three';

// Geometry kit shared by the ship modules: a flat-shaded triangle builder with per-plate
// tints and planar UVs, a station loft for hull-like forms, and a tapered block.

export const UV_TILE = 48; // metres of surface covered by one repeat of the plating texture
export const PORT_SEGMENTS = 24; // polygon count of every round engine opening

// Deterministic PRNG so the ship is identical on every load.
export function createRandom(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const tintRandom = createRandom(7);

// Slightly varied grey so neighbouring plates never read as one flat sheet.
export function plateTint(base = 1, spread = 0.18) {
  const v = base * (1 - spread / 2 + tintRandom() * spread);
  const warm = (tintRandom() - 0.5) * 0.05;
  return [v * (1 + warm), v, v * (1 - warm)];
}

const ab = new THREE.Vector3();
const ac = new THREE.Vector3();
const normal = new THREE.Vector3();
const outward = new THREE.Vector3();
const vertex = new THREE.Vector3();

// Collects triangles (points are [x, y, z] arrays) into one non-indexed geometry.
export class MeshBuilder {
  constructor() {
    this.positions = [];
    this.uvs = [];
    this.colors = [];
  }

  // Adds a triangle; with `inside` given it is wound so its normal points away from that point.
  tri(a, b, c, inside = null, tint = plateTint()) {
    ab.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    ac.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    normal.crossVectors(ab, ac);
    if (normal.lengthSq() < 1e-6) return;
    if (inside) {
      outward.set(
        (a[0] + b[0] + c[0]) / 3 - inside[0],
        (a[1] + b[1] + c[1]) / 3 - inside[1],
        (a[2] + b[2] + c[2]) / 3 - inside[2],
      );
      if (normal.dot(outward) < 0) [b, c] = [c, b];
    }
    // Planar UVs projected along the dominant normal axis keep the plate scale constant.
    const nx = Math.abs(normal.x);
    const ny = Math.abs(normal.y);
    const nz = Math.abs(normal.z);
    const [iu, iv] = nx >= ny && nx >= nz ? [2, 1] : ny >= nz ? [0, 2] : [0, 1];
    for (const p of [a, b, c]) {
      this.positions.push(p[0], p[1], p[2]);
      this.uvs.push(p[iu] / UV_TILE, p[iv] / UV_TILE);
      this.colors.push(tint[0], tint[1], tint[2]);
    }
  }

  quad(a, b, c, d, inside, tint = plateTint()) {
    this.tri(a, b, c, inside, tint);
    this.tri(a, c, d, inside, tint);
  }

  // Appends a three.js geometry transformed by `matrix`, keeping its winding.
  addGeometry(geometry, matrix = null, tint = plateTint()) {
    const source = geometry.index ? geometry.toNonIndexed() : geometry;
    const attr = source.attributes.position;
    const points = [];
    for (let i = 0; i < attr.count; i++) {
      vertex.fromBufferAttribute(attr, i);
      if (matrix) vertex.applyMatrix4(matrix);
      points.push([vertex.x, vertex.y, vertex.z]);
    }
    for (let i = 0; i + 2 < points.length; i += 3) this.tri(points[i], points[i + 1], points[i + 2], null, tint);
  }

  // Duplicates everything built so far onto the port side (z → -z, winding reversed).
  mirrorZ() {
    const { positions: p, uvs: u, colors: c } = this;
    const count = p.length;
    for (let t = 0; t < count; t += 9) {
      for (const k of [0, 2, 1]) {
        const i = t + k * 3;
        const j = (t / 3 + k) * 2;
        p.push(p[i], p[i + 1], -p[i + 2]);
        u.push(u[j], u[j + 1]);
        c.push(c[i], c[i + 1], c[i + 2]);
      }
    }
  }

  get triangleCount() {
    return this.positions.length / 9;
  }

  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.computeVertexNormals(); // non-indexed: one normal per face, i.e. flat facets
    g.computeBoundingSphere();
    return g;
  }
}

// Interpolates every numeric field of a station table (sorted by x) at x.
export function stationAt(stations, x) {
  if (x <= stations[0].x) return { ...stations[0], x };
  for (let i = 1; i < stations.length; i++) {
    const b = stations[i];
    if (x > b.x) continue;
    const a = stations[i - 1];
    const t = (x - a.x) / (b.x - a.x);
    const s = {};
    for (const k in a) s[k] = a[k] + (b[k] - a[k]) * t;
    return s;
  }
  return { ...stations[stations.length - 1], x };
}

// Section positions: every station plus evenly spaced extras roughly `step` apart.
function sampleXs(stations, step) {
  const xs = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i].x;
    const b = stations[i + 1].x;
    const n = Math.max(1, Math.round((b - a) / step));
    for (let k = 0; k < n; k++) xs.push(a + ((b - a) * k) / n);
  }
  xs.push(stations[stations.length - 1].x);
  return xs;
}

const lerp2 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const to3 = (x, p) => [x, p[1], p[0]]; // profile points are [z, y]

function centroid2(points) {
  let z = 0;
  let y = 0;
  for (const p of points) {
    z += p[0];
    y += p[1];
  }
  return [z / points.length, y / points.length];
}

// Lofts a closed cross-section along +X. `profile(station)` returns [z, y] points running
// clockwise when seen from the bow (z right, y up), so every quad's winding faces outward
// even across concave notches. Each edge is cut into plates about `plate` metres wide with
// their own tint; `shade(edge)` darkens whole edges such as trench walls.
export function loft(builder, stations, profile, options = {}) {
  const { step = 40, plate = 40, skipEdge = null, capStart = true, capEnd = true, shade = () => 1 } = options;
  const sections = sampleXs(stations, step).map((x) => ({ x, pts: profile(stationAt(stations, x)) }));
  for (let s = 0; s < sections.length - 1; s++) {
    const A = sections[s];
    const B = sections[s + 1];
    const n = A.pts.length;
    for (let i = 0; i < n; i++) {
      if (skipEdge?.(i, A.x, B.x)) continue;
      const j = (i + 1) % n;
      const len = Math.max(Math.hypot(A.pts[j][0] - A.pts[i][0], A.pts[j][1] - A.pts[i][1]), 1);
      const segs = Math.max(1, Math.round(len / plate));
      for (let k = 0; k < segs; k++) {
        const t0 = k / segs;
        const t1 = (k + 1) / segs;
        builder.quad(
          to3(A.x, lerp2(A.pts[i], A.pts[j], t0)),
          to3(A.x, lerp2(A.pts[i], A.pts[j], t1)),
          to3(B.x, lerp2(B.pts[i], B.pts[j], t1)),
          to3(B.x, lerp2(B.pts[i], B.pts[j], t0)),
          null,
          plateTint(shade(i)),
        );
      }
    }
  }
  if (capStart) capSection(builder, sections[0], 1);
  if (capEnd) capSection(builder, sections[sections.length - 1], -1);
}

// Closes a loft end with a fan; `inward` is the x direction pointing into the solid.
function capSection(builder, { x, pts }, inward) {
  const c = centroid2(pts);
  const centre = to3(x, c);
  const inside = [x + inward, c[1], c[0]];
  const t = plateTint();
  pts.forEach((p, i) => builder.tri(centre, to3(x, p), to3(x, pts[(i + 1) % pts.length]), inside, t));
}

// Tapered block standing on y0: base sx × sz centred on (cx, cz), top scaled by `taper`.
export function block(builder, cx, y0, cz, sx, h, sz, taper = 1, tint = plateTint(), bottom = false) {
  const hx = sx / 2;
  const hz = sz / 2;
  const tx = hx * taper;
  const tz = hz * taper;
  const y1 = y0 + h;
  const b = [[cx - hx, y0, cz - hz], [cx + hx, y0, cz - hz], [cx + hx, y0, cz + hz], [cx - hx, y0, cz + hz]];
  const t = [[cx - tx, y1, cz - tz], [cx + tx, y1, cz - tz], [cx + tx, y1, cz + tz], [cx - tx, y1, cz + tz]];
  const inside = [cx, y0 + h / 2, cz];
  builder.quad(t[0], t[1], t[2], t[3], inside, tint);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    builder.quad(b[i], b[j], t[j], t[i], inside, tint);
  }
  if (bottom) builder.quad(b[0], b[1], b[2], b[3], inside, tint);
}

// Point on a lofted surface: profile edge `edge` at fraction t, at hull station x.
export function surfacePoint(stations, profile, x, edge, t) {
  const pts = profile(stationAt(stations, x));
  const p = lerp2(pts[edge], pts[(edge + 1) % pts.length], t);
  return new THREE.Vector3(x, p[1], p[0]);
}
