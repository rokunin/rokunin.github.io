import { PALETTE } from '../config.js';

// Canvas helpers for the amber vector graphics: crisp at any pixel ratio, glowing lines,
// monospace labels and corner brackets.
export const FONT = '"PT Mono", "Courier New", monospace';

export function fitCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w, h };
}

export function glow(g, color = PALETTE.amber, blur = 8) {
  g.strokeStyle = color;
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = blur;
}

export function label(g, text, x, y, { size = 12, align = 'left', base = 'middle', color = PALETTE.amber, blur = 6 } = {}) {
  g.save();
  glow(g, color, blur);
  g.font = `${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = base;
  g.fillText(text, x, y);
  g.restore();
}

export function brackets(g, x, y, w, h, len = 10) {
  g.beginPath();
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    g.moveTo(cx + dx * len, cy);
    g.lineTo(cx, cy);
    g.lineTo(cx, cy + dy * len);
  }
  g.stroke();
}

export function circle(g, x, y, r, fill = false) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) g.fill();
  else g.stroke();
}

// Faint grid like a graticule on an instrument screen.
export function graticule(g, x, y, w, h, cols, rows) {
  g.save();
  g.strokeStyle = PALETTE.amberFaint;
  g.shadowBlur = 0;
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i <= cols; i++) {
    g.moveTo(x + (w * i) / cols, y);
    g.lineTo(x + (w * i) / cols, y + h);
  }
  for (let j = 0; j <= rows; j++) {
    g.moveTo(x, y + (h * j) / rows);
    g.lineTo(x + w, y + (h * j) / rows);
  }
  g.stroke();
  g.restore();
}
