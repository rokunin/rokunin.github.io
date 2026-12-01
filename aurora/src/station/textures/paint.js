import { createRandom } from '../../core/math.js';
import { bakeLayers, createLayers, grey, ormStyle, paintNoise, rgb } from './canvas.js';

// Painted hull skin: enamel panels with seams and rivets, access hatches, stencilled
// markings, red stars, hazard stripes, and wear (scuffs, chipped paint, scratches, plume
// stains). Sizes are given in metres; `size` is the physical [around, along] extent the
// texture covers, so markings keep their real proportions.
export const STENCIL_FONT = '"PT Sans Narrow", "Arial Narrow", sans-serif';

export function paintHull(opts) {
  const { px = 2048, size, seed = 1, base = [214, 214, 206], panel = [1.3, 1.1], wear = 1 } = opts;
  const ppm = px / size[0]; // pixels per metre, same on both axes
  const w = px;
  const h = Math.max(64, Math.round(size[1] * ppm));
  const rand = createRandom(seed);
  const L = createLayers(w, h, { albedo: rgb(...base), height: grey(128), orm: ormStyle(1, 0.52, 0) });
  const m = (metres) => metres * ppm;

  // Large-scale tint and gloss variation.
  paintNoise(L.albedo.g, w, h, { seed, scale: m(1.5), octaves: 4, alpha: 0.07 });
  paintNoise(L.orm.g, w, h, { seed: seed + 1, scale: m(0.8), octaves: 3, alpha: 0.12, dark: 'rgb(255,90,0)', light: 'rgb(255,190,0)' });
  paintNoise(L.height.g, w, h, { seed: seed + 2, scale: m(0.4), octaves: 3, alpha: 0.05 });

  // Panels, each slightly different in shade, outlined by seams with rivet rows.
  const cols = Math.max(1, Math.round(size[0] / panel[0]));
  const rows = Math.max(1, Math.round(size[1] / panel[1]));
  const pw = w / cols;
  const ph = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * pw + (r % 2) * pw * 0.5 * (opts.stagger ? 1 : 0);
      const shade = (rand() - 0.5) * 16;
      L.albedo.g.fillStyle = rgb(base[0] + shade, base[1] + shade, base[2] + shade * 0.9, 0.55);
      L.albedo.g.fillRect(x + 2, r * ph + 2, pw - 4, ph - 4);
      L.orm.g.fillStyle = ormStyle(1, 0.45 + rand() * 0.15, 0, 0.5);
      L.orm.g.fillRect(x + 2, r * ph + 2, pw - 4, ph - 4);
    }
  }
  const seam = Math.max(1.5, m(0.006));
  const drawSeams = (g, name) => {
    g.lineWidth = name === 'height' ? seam * 1.6 : seam;
    for (let c = 0; c <= cols; c++) g.strokeRect(c * pw, -10, 0, h + 20);
    for (let r = 0; r <= rows; r++) g.strokeRect(-10, r * ph, w + 20, 0);
  };
  L.each(drawSeams, { albedo: rgb(base[0] * 0.55, base[1] * 0.55, base[2] * 0.55, 0.8), height: grey(40), orm: ormStyle(0.55, 0.7, 0) });
  const rivet = Math.max(1.2, m(0.007));
  const pitch = m(0.09);
  L.each((g) => {
    for (let c = 0; c <= cols; c++) for (let y = pitch / 2; y < h; y += pitch) dot(g, c * pw + seam * 2.2, y, rivet);
    for (let r = 0; r <= rows; r++) for (let x = pitch / 2; x < w; x += pitch) dot(g, x, r * ph + seam * 2.2, rivet);
  }, { height: grey(205), albedo: rgb(base[0] * 0.8, base[1] * 0.8, base[2] * 0.8, 0.6) });

  // Access hatches with screw heads.
  for (let i = 0; i < (opts.hatches ?? 14); i++) {
    const hw = m(0.15 + rand() * 0.35);
    const hh = m(0.1 + rand() * 0.25);
    const x = rand() * (w - hw);
    const y = rand() * (h - hh);
    L.each((g, name) => {
      g.lineWidth = name === 'height' ? seam * 1.4 : seam;
      g.strokeRect(x, y, hw, hh);
    }, { albedo: rgb(base[0] * 0.6, base[1] * 0.6, base[2] * 0.6, 0.7), height: grey(60), orm: ormStyle(0.7, 0.6, 0) });
    L.each((g) => {
      for (const [sx, sy] of [[0.12, 0.15], [0.88, 0.15], [0.12, 0.85], [0.88, 0.85]]) dot(g, x + hw * sx, y + hh * sy, rivet * 1.2);
    }, { height: grey(190), albedo: grey(120, 0.7) });
  }

  for (const band of opts.bands ?? []) {
    L.albedo.g.fillStyle = band.color;
    L.albedo.g.fillRect(0, m(band.v0), w, m(band.v1 - band.v0));
  }
  for (const s of opts.stripes ?? []) hazard(L, m(s.u0 * size[0]), m(s.v0), m((s.u1 - s.u0) * size[0]), m(s.v1 - s.v0), m(0.07));
  for (const s of opts.stars ?? []) star(L.albedo.g, s.u * w, m(s.v), m(s.size), s.rot ?? 0);
  for (const s of opts.stencils ?? []) stencil(L, s, w, m);

  if (wear > 0) weather(L, w, h, m, rand, wear, base, opts.plumes ?? []);
  return bakeLayers(L, { normalStrength: opts.normalStrength ?? 3 });
}

function dot(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function hazard(L, x, y, w, h, stripe) {
  const g = L.albedo.g;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = '#d9a81c';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#1b1a17';
  for (let s = -h; s < w + h; s += stripe * 2) {
    g.beginPath();
    g.moveTo(x + s, y);
    g.lineTo(x + s + stripe, y);
    g.lineTo(x + s + stripe - h, y + h);
    g.lineTo(x + s - h, y + h);
    g.fill();
  }
  g.restore();
}

export function star(g, cx, cy, size, rot = 0) {
  const path = (r) => {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.4 : r;
      g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath();
  };
  g.save();
  path(size * 0.55);
  g.fillStyle = '#e8c57a';
  g.fill();
  path(size * 0.49);
  g.fillStyle = '#b81d18';
  g.fill();
  g.restore();
}

// Stencilled lettering: { text, u (0..1 around), v (m along), size (m), color, rot, align }.
function stencil(L, s, w, m) {
  const g = L.albedo.g;
  g.save();
  g.translate(s.u * w, m(s.v));
  g.rotate(s.rot ?? 0);
  g.font = `bold ${m(s.size)}px ${STENCIL_FONT}`;
  g.textAlign = s.align ?? 'center';
  g.textBaseline = 'middle';
  g.fillStyle = s.color ?? '#1d1d1f';
  if (s.spacing) g.letterSpacing = `${m(s.spacing)}px`;
  g.fillText(s.text, 0, 0);
  g.restore();
}

// Space wear: scuffed patches, chipped paint showing metal, scratches and plume stains.
function weather(L, w, h, m, rand, amount, base, plumes) {
  const { albedo, orm } = L;
  for (let i = 0; i < 90 * amount; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = m(0.01 + rand() * 0.03);
    albedo.g.fillStyle = rgb(150 + rand() * 30, 150 + rand() * 30, 150 + rand() * 30, 0.9);
    orm.g.fillStyle = ormStyle(1, 0.32, 0.85);
    for (const g of [albedo.g, orm.g]) {
      g.beginPath();
      g.ellipse(x, y, r, r * (0.4 + rand()), rand() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (let i = 0; i < 160 * amount; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = m(0.05 + rand() * 0.4);
    const a = rand() * Math.PI;
    for (const [g, style] of [[albedo.g, rgb(base[0] * 1.03, base[1] * 1.03, base[2] * 1.05, 0.5)], [orm.g, ormStyle(1, 0.3, 0.4, 0.6)]]) {
      g.strokeStyle = style;
      g.lineWidth = Math.max(1, m(0.0025));
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
  }
  albedo.g.save();
  for (let i = 0; i < 26 * amount; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const grd = albedo.g.createRadialGradient(x, y, 0, x, y, m(0.3 + rand() * 0.6));
    grd.addColorStop(0, 'rgba(70,62,50,0.10)');
    grd.addColorStop(1, 'rgba(70,62,50,0)');
    albedo.g.fillStyle = grd;
    albedo.g.fillRect(x - m(1), y - m(1), m(2), m(2));
  }
  for (const p of plumes) {
    const x = p.u * w;
    const y = m(p.v);
    const grd = albedo.g.createRadialGradient(x, y, 0, x, y, m(p.r ?? 0.7));
    grd.addColorStop(0, 'rgba(92,70,40,0.55)');
    grd.addColorStop(0.5, 'rgba(110,86,52,0.22)');
    grd.addColorStop(1, 'rgba(110,86,52,0)');
    albedo.g.fillStyle = grd;
    albedo.g.fillRect(x - m(2), y - m(2), m(4), m(4));
  }
  albedo.g.restore();
}
