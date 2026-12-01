import * as THREE from 'three';
import { createRandom } from '../../core/math.js';

// Canvas plumbing for the procedural textures. Every painter draws three layers at once:
// albedo (sRGB colour), height (grey, for the normal map) and ORM (R occlusion,
// G roughness, B metalness). Texture space: canvas x is u, canvas y is v (flipY off).

export function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function createLayers(w, h, { albedo = '#888', height = '#808080', orm = 'rgb(255,140,0)' } = {}) {
  const layers = {};
  for (const [name, fill] of Object.entries({ albedo, height, orm })) {
    const canvas = makeCanvas(w, h);
    const g = canvas.getContext('2d', { willReadFrequently: name === 'height' });
    g.fillStyle = fill;
    g.fillRect(0, 0, w, h);
    layers[name] = { canvas, g };
  }
  layers.w = w;
  layers.h = h;
  // Run the same drawing on several layers with a style per layer: each(fn, {albedo: '#fff', height: '#000'}).
  layers.each = (draw, styles) => {
    for (const [name, style] of Object.entries(styles)) {
      if (style == null) continue;
      const { g } = layers[name];
      g.save();
      g.fillStyle = style;
      g.strokeStyle = style;
      draw(g, name);
      g.restore();
    }
  };
  return layers;
}

// Fractal value noise painted by upscaling small random canvases, so a 2k layer costs
// a handful of drawImage calls instead of a per-pixel loop.
export function paintNoise(g, w, h, { seed = 1, scale = 64, octaves = 4, alpha = 0.1, dark = '#000', light = '#fff' }) {
  const rand = createRandom(seed);
  let cell = scale;
  let a = alpha;
  for (let o = 0; o < octaves; o++) {
    const nw = Math.max(2, Math.ceil(w / cell));
    const nh = Math.max(2, Math.ceil(h / cell));
    const small = makeCanvas(nw, nh);
    const sg = small.getContext('2d');
    for (let y = 0; y < nh; y++) {
      for (let x = 0; x < nw; x++) {
        sg.fillStyle = rand() < 0.5 ? dark : light;
        sg.globalAlpha = rand();
        sg.fillRect(x, y, 1, 1);
      }
    }
    g.save();
    g.globalAlpha = a;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(small, 0, 0, nw * cell, nh * cell);
    g.restore();
    cell = Math.max(1, cell / 2);
    a *= 0.6;
  }
}

// Height (grey) → tangent-space normal map. `strength` scales the slopes.
export function heightToNormal(heightCanvas, strength = 2) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = makeCanvas(w, h);
  const og = out.getContext('2d');
  const img = og.createImageData(w, h);
  const dst = img.data;
  const at = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * w + x) * 4;
      dst[i] = (-dx * inv * 0.5 + 0.5) * 255;
      dst[i + 1] = (-dy * inv * 0.5 + 0.5) * 255;
      dst[i + 2] = (inv * 0.5 + 0.5) * 255;
      dst[i + 3] = 255;
    }
  }
  og.putImageData(img, 0, 0);
  return out;
}

export function toTexture(canvas, { srgb = false, repeat = null, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.flipY = false;
  tex.anisotropy = anisotropy;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

// Bakes the three layers into textures for a MeshStandardMaterial.
export function bakeLayers(layers, { normalStrength = 2, repeat = null } = {}) {
  const normal = heightToNormal(layers.height.canvas, normalStrength);
  const orm = toTexture(layers.orm.canvas, { repeat });
  return {
    map: toTexture(layers.albedo.canvas, { srgb: true, repeat }),
    normalMap: toTexture(normal, { repeat }),
    roughnessMap: orm,
    metalnessMap: orm,
    aoMap: orm,
  };
}

export const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
export const grey = (v, a = 1) => rgb(v, v, v, a);
// ORM fill: occlusion, roughness, metalness in 0..1.
export const ormStyle = (ao, rough, metal, a = 1) => rgb(ao * 255, rough * 255, metal * 255, a);
