import * as THREE from 'three';
import { patchAtmosphere } from './aerialPatch.js';
import { createApronTexture } from './apronTexture.js';
import { addBlastWorks, addCradle, addGantries, addMasts } from './launchStructures.js';
import { createParts, curvatureDrop } from './meshParts.js';
import { addSiteBuildings } from './siteBuildings.js';
import { createSiteLights } from './siteLights.js';
import { SITE_PLATE_HALF } from './siteLayout.js';

// The launch complex in pad-local coordinates: painted site plate, merged structures and
// instanced lamps. Three draw calls (plus the structures' shadow pass).

const PLATE_SEGMENTS = 96;
const PLATE_LIFT = 0.35; // metres above the terrain, enough for the log depth buffer

// Square plate wrapped onto the sphere, its UVs matching the canvas rows (z) and columns (x).
function createPlate(renderer, planetUniforms) {
  const geometry = new THREE.PlaneGeometry(2 * SITE_PLATE_HALF, 2 * SITE_PLATE_HALF, PLATE_SEGMENTS, PLATE_SEGMENTS);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, PLATE_LIFT - curvatureDrop(x, z));
    uv.setXY(i, (x + SITE_PLATE_HALF) / (2 * SITE_PLATE_HALF), (z + SITE_PLATE_HALF) / (2 * SITE_PLATE_HALF));
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    map: createApronTexture(renderer),
    transparent: true,
    roughness: 0.92,
    metalness: 0,
    depthWrite: false,
  });
  patchAtmosphere(material, planetUniforms);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'LaunchSitePlate';
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

function createStructures(parts, planetUniforms) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.72,
    metalness: 0.2,
  });
  patchAtmosphere(material, planetUniforms);
  const mesh = new THREE.Mesh(parts.build(), material);
  mesh.name = 'LaunchSiteStructures';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createLaunchComplex(renderer, planetUniforms) {
  const parts = createParts();
  addCradle(parts);
  addBlastWorks(parts);
  addGantries(parts);
  addMasts(parts);
  addSiteBuildings(parts);

  const group = new THREE.Group();
  group.name = 'LaunchComplex';
  group.add(createPlate(renderer, planetUniforms));
  group.add(createStructures(parts, planetUniforms));
  group.add(createSiteLights(parts.lamps, planetUniforms));
  return group;
}
