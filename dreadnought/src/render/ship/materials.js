import * as THREE from 'three';
import { createRandom } from './shapes.js';

// Physically based materials for the hull, with one procedurally painted plating texture
// (plates, seams, hatches, grime) reused as albedo, bump and roughness.

const TEX_SIZE = 1024;
const MIN_PLATE_PX = 36; // about 1.7 m at the 48 m tile
const MAX_SPLIT_DEPTH = 6;

// Recursively splits the tile into rectangular plates of a few metres each.
function layoutPlates(rand) {
  const plates = [];
  (function split(x, y, w, h, depth) {
    const done = depth >= MAX_SPLIT_DEPTH || (depth > 2 && rand() < 0.22) || Math.max(w, h) < MIN_PLATE_PX * 2;
    if (done) {
      plates.push([x, y, w, h]);
      return;
    }
    const f = 0.3 + rand() * 0.4;
    if (w >= h) {
      const a = Math.round(w * f);
      split(x, y, a, h, depth + 1);
      split(x + a, y, w - a, h, depth + 1);
    } else {
      const a = Math.round(h * f);
      split(x, y, w, a, depth + 1);
      split(x, y + a, w, h - a, depth + 1);
    }
  })(0, 0, TEX_SIZE, TEX_SIZE, 0);
  return plates;
}

const grey = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;

function paintPlating() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TEX_SIZE;
  const g = canvas.getContext('2d');
  const rand = createRandom(31);
  const plates = layoutPlates(rand);

  for (const [x, y, w, h] of plates) {
    g.fillStyle = grey(192 + rand() * 34);
    g.fillRect(x, y, w, h);
  }
  // Seams between plates.
  g.strokeStyle = grey(72);
  g.lineWidth = 2;
  for (const [x, y, w, h] of plates) g.strokeRect(x, y, w, h);

  // Hatches, vents and access panels.
  for (let i = 0; i < 110; i++) {
    const w = 6 + rand() * 30;
    const h = 4 + rand() * 16;
    const x = rand() * (TEX_SIZE - w);
    const y = rand() * (TEX_SIZE - h);
    g.fillStyle = grey(90 + rand() * 60);
    g.fillRect(x, y, w, h);
    if (rand() < 0.5) {
      g.fillStyle = grey(50);
      for (let k = 2; k < h - 1; k += 3) g.fillRect(x + 1, y + k, w - 2, 1);
    }
  }
  // Faint grime streaks.
  g.globalAlpha = 0.07;
  for (let i = 0; i < 380; i++) {
    g.fillStyle = rand() < 0.6 ? '#000' : '#fff';
    g.fillRect(rand() * TEX_SIZE, rand() * TEX_SIZE, 1 + rand() * 4, 20 + rand() * 180);
  }
  g.globalAlpha = 1;
  return canvas;
}

function canvasTexture(canvas, colorSpace) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

const linear = (r, g, b) => new THREE.Color().setRGB(r, g, b);

export function createShipMaterials() {
  const canvas = paintPlating();
  const albedo = canvasTexture(canvas, THREE.SRGBColorSpace);
  const relief = canvasTexture(canvas, THREE.NoColorSpace);

  // Main armour: mid grey, mostly rough, plate tints come from vertex colours.
  const hull = new THREE.MeshStandardMaterial({
    color: linear(0.36, 0.375, 0.39),
    map: albedo,
    bumpMap: relief,
    bumpScale: 1.2,
    roughnessMap: relief,
    roughness: 0.95,
    metalness: 0.3,
    vertexColors: true,
    flatShading: true,
  });
  // Recesses, trenches, masts and bay interiors.
  const dark = new THREE.MeshStandardMaterial({
    color: linear(0.11, 0.115, 0.125),
    map: albedo,
    roughness: 0.75,
    metalness: 0.5,
    vertexColors: true,
    flatShading: true,
  });
  // Engine bells and heat-stained plating; the vertex colours carry the temper tints.
  const heat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.45,
    vertexColors: true,
    side: THREE.DoubleSide, // bell shells are seen from both sides
  });
  return { hull, dark, heat };
}
