import { createRandom } from '../../core/math.js';
import { bakeLayers, createLayers, grey, ormStyle, paintNoise, rgb } from './canvas.js';

// Tiling surface textures: quilted thermal blankets, crinkled gold foil, solar cells,
// radiator ribs and machined metal. Features near an edge are drawn on the far side too,
// so the tiles repeat without seams.
function wrapped(w, h, x, y, r, fn) {
  for (const ox of [-w, 0, w]) {
    for (const oy of [-h, 0, h]) {
      if (x + ox > -r && x + ox < w + r && y + oy > -r && y + oy < h + r) fn(x + ox, y + oy);
    }
  }
}

// Off-white multilayer insulation blanket, quilted in a diamond stitch pattern.
export function paintBlanket({ px = 512, seed = 3, tone = [206, 204, 196], cells = 4 } = {}) {
  const L = createLayers(px, px, { albedo: rgb(...tone), height: grey(120), orm: ormStyle(1, 0.88, 0) });
  const rand = createRandom(seed);
  const s = px / cells;
  // Puffy cells: a dome in every diamond between the stitch lines (x ± y = k·s), whose
  // centres sit on the half grid where a + b is odd.
  for (let b = -1; b <= cells * 2 + 1; b++) {
    for (let a = -1; a <= cells * 2 + 1; a++) {
      if ((a + b) % 2 === 0) continue;
      const cx = (a * s) / 2;
      const cy = (b * s) / 2;
      const grd = L.height.g.createRadialGradient(cx, cy, 0, cx, cy, s * 0.5);
      grd.addColorStop(0, grey(205));
      grd.addColorStop(1, grey(110, 0));
      L.height.g.fillStyle = grd;
      L.height.g.fillRect(cx - s, cy - s, s * 2, s * 2);
      const shade = (rand() - 0.5) * 14;
      L.albedo.g.fillStyle = rgb(tone[0] + shade, tone[1] + shade, tone[2] + shade, 0.35);
      L.albedo.g.beginPath();
      L.albedo.g.arc(cx, cy, s * 0.3, 0, Math.PI * 2);
      L.albedo.g.fill();
    }
  }
  // Stitch lines along both diagonals, dashed like real thread.
  L.each((g, name) => {
    g.lineWidth = name === 'height' ? 3 : 1.4;
    g.setLineDash([5, 4]);
    for (let k = -cells * 2; k <= cells * 2; k++) {
      g.beginPath();
      g.moveTo(k * s, 0);
      g.lineTo(k * s + px, px * 0.5 * 2);
      g.moveTo(k * s, 0);
      g.lineTo(k * s - px, px * 0.5 * 2);
      g.stroke();
    }
  }, { height: grey(30), albedo: grey(150, 0.8), orm: ormStyle(0.6, 0.9, 0) });
  paintNoise(L.albedo.g, px, px, { seed, scale: 8, octaves: 3, alpha: 0.06 });
  paintNoise(L.height.g, px, px, { seed: seed + 5, scale: 4, octaves: 2, alpha: 0.08 });
  return bakeLayers(L, { normalStrength: 2.2, repeat: [1, 1] });
}

// Gold (or silver) aluminised foil, crumpled into facets with sharp creases.
export function paintFoil({ px = 512, seed = 5, tint = [235, 178, 82] } = {}) {
  const L = createLayers(px, px, { albedo: rgb(...tint), height: grey(128), orm: ormStyle(1, 0.28, 1) });
  const rand = createRandom(seed);
  for (let i = 0; i < 520; i++) {
    const x = rand() * px;
    const y = rand() * px;
    const r = 6 + rand() * 40;
    const n = 3 + Math.floor(rand() * 3);
    const pts = Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2 + rand() * 0.8;
      return [Math.cos(a) * r * (0.5 + rand()), Math.sin(a) * r * (0.5 + rand())];
    });
    const level = 70 + rand() * 120;
    const tone = 0.82 + rand() * 0.3;
    wrapped(px, px, x, y, r * 1.6, (wx, wy) => {
      for (const [g, style] of [
        [L.height.g, grey(level, 0.5)],
        [L.albedo.g, rgb(tint[0] * tone, tint[1] * tone, tint[2] * tone, 0.45)],
        [L.orm.g, ormStyle(1, 0.12 + rand() * 0.35, 1, 0.5)],
      ]) {
        g.fillStyle = style;
        g.beginPath();
        for (const [dx, dy] of pts) g.lineTo(wx + dx, wy + dy);
        g.closePath();
        g.fill();
      }
    });
  }
  L.height.g.lineWidth = 1.2;
  for (let i = 0; i < 160; i++) {
    const x = rand() * px;
    const y = rand() * px;
    const a = rand() * Math.PI;
    const len = 20 + rand() * 90;
    L.height.g.strokeStyle = grey(rand() < 0.5 ? 40 : 220, 0.7);
    wrapped(px, px, x, y, len, (wx, wy) => {
      L.height.g.beginPath();
      L.height.g.moveTo(wx, wy);
      L.height.g.lineTo(wx + Math.cos(a) * len, wy + Math.sin(a) * len);
      L.height.g.stroke();
    });
  }
  return bakeLayers(L, { normalStrength: 5, repeat: [1, 1] });
}

// Photovoltaic blanket: dark blue cells with silver fingers and bus bars on a white grid.
export function paintSolar({ px = 512, cells = [4, 4], seed = 9 } = {}) {
  const L = createLayers(px, px, { albedo: rgb(196, 198, 202), height: grey(140), orm: ormStyle(1, 0.5, 0.2) });
  const rand = createRandom(seed);
  const cw = px / cells[0];
  const ch = px / cells[1];
  const gap = Math.max(2, px * 0.008);
  for (let j = 0; j < cells[1]; j++) {
    for (let i = 0; i < cells[0]; i++) {
      const x = i * cw + gap;
      const y = j * ch + gap;
      const tone = rand() * 10;
      L.albedo.g.fillStyle = rgb(14 + tone, 24 + tone, 62 + tone * 2);
      L.albedo.g.fillRect(x, y, cw - gap * 2, ch - gap * 2);
      L.orm.g.fillStyle = ormStyle(1, 0.16 + rand() * 0.06, 0.35);
      L.orm.g.fillRect(x, y, cw - gap * 2, ch - gap * 2);
      L.height.g.fillStyle = grey(120);
      L.height.g.fillRect(x, y, cw - gap * 2, ch - gap * 2);
      L.each((g) => {
        for (let f = y + 4; f < y + ch - gap * 2; f += ch / 18) g.fillRect(x, f, cw - gap * 2, 1);
        g.fillRect(x + (cw - gap * 2) * 0.33, y, 2.5, ch - gap * 2);
        g.fillRect(x + (cw - gap * 2) * 0.66, y, 2.5, ch - gap * 2);
      }, { albedo: rgb(150, 155, 165, 0.75), orm: ormStyle(1, 0.3, 1) });
    }
  }
  return bakeLayers(L, { normalStrength: 1.2, repeat: [1, 1] });
}

// White radiator panel with coolant channels running along it.
export function paintRadiator({ px = 512, ribs = 16, seed = 11 } = {}) {
  const L = createLayers(px, px, { albedo: rgb(222, 222, 216), height: grey(120), orm: ormStyle(1, 0.62, 0) });
  const step = px / ribs;
  L.each((g, name) => {
    for (let i = 0; i < ribs; i++) {
      const x = i * step + step * 0.5;
      if (name === 'height') {
        const grd = g.createLinearGradient(x - step * 0.25, 0, x + step * 0.25, 0);
        grd.addColorStop(0, grey(120));
        grd.addColorStop(0.5, grey(210));
        grd.addColorStop(1, grey(120));
        g.fillStyle = grd;
      }
      g.fillRect(x - step * 0.25, 0, step * 0.5, px);
    }
  }, { height: grey(200), albedo: rgb(200, 200, 194, 0.6) });
  paintNoise(L.albedo.g, px, px, { seed, scale: 64, octaves: 3, alpha: 0.08 });
  return bakeLayers(L, { normalStrength: 2.5, repeat: [1, 1] });
}

// Machined or anodised metal with fine brushing; tinted by the material colour.
export function paintMetal({ px = 256, seed = 13 } = {}) {
  const L = createLayers(px, px, { albedo: grey(200), height: grey(128), orm: ormStyle(1, 0.4, 1) });
  const rand = createRandom(seed);
  for (let i = 0; i < 900; i++) {
    const y = rand() * px;
    const v = 150 + rand() * 105;
    L.albedo.g.fillStyle = grey(v, 0.12);
    L.albedo.g.fillRect(0, y, px, 1);
    L.orm.g.fillStyle = ormStyle(1, 0.3 + rand() * 0.25, 1, 0.15);
    L.orm.g.fillRect(0, y, px, 1);
  }
  paintNoise(L.albedo.g, px, px, { seed, scale: 32, octaves: 3, alpha: 0.12 });
  return bakeLayers(L, { normalStrength: 0.6, repeat: [1, 1] });
}
