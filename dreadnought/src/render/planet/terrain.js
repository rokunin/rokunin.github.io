import * as THREE from 'three';
import { PLANET } from '../../config.js';
import { patchAtmosphere } from './aerialPatch.js';
import { terrainColour, terrainHeight } from './terrainHeight.js';

// Low-poly launch-site terrain: a grid whose cells grow from ~20 m at the pad to ~1 km at
// the rim, wrapped exactly onto the planet sphere. Vertices are relative to the pad point,
// so the mesh is placed at env.padPos (the parent group handles that).

export const PATCH_RADIUS = 40000;
const GRID = 240; // cells per side
const LINEAR_SHARE = 0.06; // fraction of the half-size covered by the evenly spaced core
const HALF_SIZE = PATCH_RADIUS * 1.02;

// Grid coordinate u in [-1, 1] to metres: fine near the pad, coarse toward the rim.
function gridToMetres(u) {
  return HALF_SIZE * (LINEAR_SHARE * u + (1 - LINEAR_SHARE) * u * u * u);
}

// Arc-length coordinates (x, z) and height to a point on the sphere relative to the pad.
function sphereToLocal(x, z, height, out) {
  const rho = Math.hypot(x, z);
  const theta = rho / PLANET.radius;
  const r = PLANET.radius + height;
  const s = rho > 0 ? Math.sin(theta) / rho : 1 / PLANET.radius;
  out[0] = r * s * x;
  out[1] = r * Math.cos(theta) - PLANET.radius;
  out[2] = r * s * z;
  return out;
}

function buildGeometry() {
  const n = GRID + 1;
  const positions = new Float32Array(n * n * 3);
  const colours = new Float32Array(n * n * 3);
  const overrides = new Float32Array(n * n);
  const heights = new Float32Array(n * n);
  const coords = new Float32Array(n);
  for (let i = 0; i < n; i++) coords[i] = gridToMetres((i / GRID) * 2 - 1);

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) heights[j * n + i] = terrainHeight(coords[i], coords[j]);
  }

  const p = [0, 0, 0];
  const colour = { r: 0, g: 0, b: 0, weight: 0 };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const x = coords[i];
      const z = coords[j];
      const h = heights[k];
      const slope = localSlope(heights, coords, i, j, n);
      sphereToLocal(x, z, h, p);
      positions.set(p, k * 3);
      terrainColour(x, z, h, slope, colour);
      colours[k * 3] = colour.r;
      colours[k * 3 + 1] = colour.g;
      colours[k * 3 + 2] = colour.b;
      overrides[k] = colour.weight;
    }
  }

  const index = [];
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const a = j * n + i;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      // Alternate the diagonal so the low-poly facets do not line up into stripes.
      if ((i + j) % 2) index.push(a, c, b, b, c, d);
      else index.push(a, c, d, a, d, b);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute('aOverride', new THREE.BufferAttribute(overrides, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

// Rise over run from central differences on the height grid.
function localSlope(heights, coords, i, j, n) {
  const i0 = Math.max(i - 1, 0);
  const i1 = Math.min(i + 1, n - 1);
  const j0 = Math.max(j - 1, 0);
  const j1 = Math.min(j + 1, n - 1);
  const dx = (heights[j * n + i1] - heights[j * n + i0]) / (coords[i1] - coords[i0]);
  const dz = (heights[j1 * n + i] - heights[j0 * n + i]) / (coords[j1] - coords[j0]);
  return Math.hypot(dx, dz);
}

export function createTerrain(planetUniforms) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.95,
    metalness: 0,
  });
  patchAtmosphere(material, planetUniforms, { surface: true, dissolve: true });
  const mesh = new THREE.Mesh(buildGeometry(), material);
  mesh.name = 'LaunchSiteTerrain';
  mesh.receiveShadow = true;
  return mesh;
}
