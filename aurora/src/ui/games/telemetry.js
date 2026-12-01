import { PALETTE } from '../../config.js';
import { circle, fitCanvas, glow, graticule, label } from '../draw.js';

// What the console shows between tasks: the robot's telemetry. Foot contacts light up as
// the magnets grip, so you can watch it walk from the console too.
export function createTelemetry(getInfo) {
  let t = 0;
  return {
    draw(canvas, dt) {
      t += dt;
      const info = getInfo();
      const { g, w, h } = fitCanvas(canvas);
      g.clearRect(0, 0, w, h);
      graticule(g, 0, 0, w, h, 12, 8);
      const cx = w * 0.3;
      const cy = h * 0.5;
      const s = Math.min(w * 0.4, h * 0.8);
      glow(g, PALETTE.amberDim, 3);
      g.lineWidth = 1.5;
      g.strokeRect(cx - s * 0.17, cy - s * 0.22, s * 0.34, s * 0.44);
      const feet = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      feet.forEach(([fx, fy], i) => {
        const x = cx + fx * s * 0.36;
        const y = cy + fy * s * 0.36;
        g.beginPath();
        g.moveTo(cx + fx * s * 0.15, cy + fy * s * 0.2);
        g.lineTo(x, y);
        g.stroke();
        const on = info.contacts?.[i];
        glow(g, on ? PALETTE.amber : PALETTE.amberDim, on ? 12 : 2);
        circle(g, x, y, s * 0.06, !!on);
        glow(g, PALETTE.amberDim, 3);
      });
      const tx = w * 0.58;
      const rows = [
        ['ОБЪЕКТ', info.name],
        ['СЦЕПЛЕНИЕ', `${info.contacts?.filter(Boolean).length ?? 0}/4`],
        ['ДАВЛЕНИЕ', `${info.pressure.toFixed(1)} кгс/см²`],
        ['ЗАРЯД', `${Math.round(info.charge)} %`],
        ['ДО ЦЕЛИ', info.distance != null ? `${info.distance.toFixed(1)} м` : '—'],
        ['РЕЖИМ', info.mode],
      ];
      const lh = Math.min(22, h / 7.5);
      rows.forEach(([k, v], i) => {
        const y = h * 0.14 + i * lh;
        label(g, k, tx, y, { size: Math.min(12, lh * 0.6), color: PALETTE.amberDim });
        label(g, v, w - 8, y, { size: Math.min(12, lh * 0.6), align: 'right', color: i === 5 && info.alarm ? PALETTE.alarm : PALETTE.amber });
      });
      // Heartbeat strip along the bottom.
      glow(g, PALETTE.amber, 6);
      g.lineWidth = 1.2;
      g.beginPath();
      for (let i = 0; i <= 80; i++) {
        const x = tx + ((w - 8 - tx) * i) / 80;
        const ph = (i / 80) * 6 - t * 2;
        const beat = Math.exp(-(((ph % 2) - 1) ** 2) * 30) * (Math.floor(ph) % 2 ? 1 : -0.4);
        const y = h * 0.86 - beat * h * 0.08;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    },
  };
}
