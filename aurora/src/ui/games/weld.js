import { PALETTE } from '../../config.js';
import { clamp, formatClock } from '../../core/math.js';
import { circle, fitCanvas, glow, graticule, label } from '../draw.js';

// СВАРКА: trace the crack with the torch from the start mark to the end. Leaving the
// line is a mistake; lingering in one spot overheats the seam, also a mistake. The crack
// is the same shape the damage site shows on the hull.
export function createWeld({ hud, audio, clock, bot }) {
  return {
    async run({ crack, time = 26, label: title, onProgress, onError, onTimeLow }) {
      const s = { progress: 0, heat: 0, pressing: false, errors: 0, left: time, result: null, done: 0, pointer: null, stall: 0, lastProgress: 0, msg: '', msgT: 0 };
      let pts = [];
      let lengths = [];
      let total = 1;
      let tol = 16;

      function rebuild(w, h) {
        const x0 = w * 0.1;
        const x1 = w * 0.9;
        const cy = h * 0.48;
        const amp = h * 0.26;
        pts = crack.map(([t, o]) => ({ x: x0 + t * (x1 - x0), y: cy + o * amp }));
        lengths = [0];
        for (let i = 1; i < pts.length; i++) lengths.push(lengths[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
        total = lengths[lengths.length - 1];
        tol = Math.max(15, Math.min(w, h) * 0.07);
      }
      const at = (sNorm) => {
        const d = sNorm * total;
        let i = 1;
        while (i < pts.length - 1 && lengths[i] < d) i++;
        const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
        return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t };
      };
      // Closest point on the crack: normalised arc position and distance in pixels.
      const nearest = (p) => {
        let best = { s: 0, d: Number.POSITIVE_INFINITY };
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1];
          const b = pts[i];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1));
          const d = Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
          if (d < best.d) best = { s: (lengths[i - 1] + t * (lengths[i] - lengths[i - 1])) / total, d };
        }
        return best;
      };
      const mistake = (msg) => {
        s.pressing = false;
        s.errors++;
        s.msg = msg;
        s.msgT = 1.4;
        audio?.error();
        onError?.(s.errors, msg);
        if (s.errors >= 2) {
          s.result = 'fail';
          s.done = 0.6;
        }
      };

      const view = {
        draw(canvas, dt) {
          const { g, w, h } = fitCanvas(canvas);
          if (!pts.length || canvas.dataset.size !== `${w}x${h}`) {
            rebuild(w, h);
            canvas.dataset.size = `${w}x${h}`;
          }
          g.clearRect(0, 0, w, h);
          graticule(g, 0, 0, w, h * 0.86, 10, 6);
          // Crack: dim jagged double line, then the welded part bright.
          g.lineJoin = 'round';
          glow(g, PALETTE.amberDim, 2);
          g.lineWidth = 1;
          for (const off of [-3, 3]) {
            g.beginPath();
            pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y + off) : g.moveTo(p.x, p.y + off)));
            g.stroke();
          }
          g.setLineDash([2, 5]);
          g.beginPath();
          pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
          g.stroke();
          g.setLineDash([]);
          if (s.progress > 0) {
            glow(g, '#ffe2a8', 14);
            g.lineWidth = 5;
            g.beginPath();
            const steps = Math.max(2, Math.ceil(s.progress * 80));
            for (let k = 0; k <= steps; k++) {
              const q = at((k / steps) * s.progress);
              k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y);
            }
            g.stroke();
          }
          // Where to put the torch next.
          const head = at(s.progress);
          glow(g, PALETTE.amber, 10);
          g.lineWidth = 1.5;
          const pulse = 1 + 0.25 * Math.sin(clock.time * 8);
          if (!s.pressing && !s.result) {
            circle(g, head.x, head.y, tol * pulse);
            label(g, s.progress < 0.01 ? 'START' : 'CONTINUE', head.x, head.y - tol - 12, { size: 11, align: 'center' });
          }
          if (s.pointer && s.pressing) {
            glow(g, '#fff4dd', 18);
            circle(g, s.pointer.x, s.pointer.y, 5, true);
            for (let k = 0; k < 4; k++) {
              const a = Math.random() * Math.PI * 2;
              const r = 6 + Math.random() * 16;
              g.fillRect(s.pointer.x + Math.cos(a) * r, s.pointer.y + Math.sin(a) * r, 2, 2);
            }
          }
          // Heat gauge.
          const gx = w - 16;
          const gh = h * 0.6;
          const gy = h * 0.12;
          glow(g, PALETTE.amberDim, 2);
          g.strokeRect(gx - 5, gy, 10, gh);
          glow(g, s.heat > 0.7 ? PALETTE.alarm : PALETTE.amber, 8);
          g.fillRect(gx - 3, gy + gh * (1 - s.heat), 6, gh * s.heat);
          label(g, 'T°', gx, gy - 10, { size: 10, align: 'center', color: PALETTE.amberDim });
          s.msgT = Math.max(0, s.msgT - dt);
          const msg = s.result === 'ok' ? 'SEAM DONE' : s.result ? 'WELD FAILED' : s.msgT > 0 ? s.msg : hud.hint('TRACE THE CRACK WITH THE MOUSE', 'TRACE THE CRACK WITH A FINGER');
          label(g, msg, w / 2, h * 0.93, { size: 12, align: 'center', color: s.msgT > 0 || s.result === 'fail' ? PALETTE.alarm : PALETTE.amber });
        },
        down(p) {
          if (s.result) return;
          const head = at(s.progress);
          if (Math.hypot(p.x - head.x, p.y - head.y) <= tol * 1.6) {
            s.pressing = true;
            s.pointer = p;
            audio?.weld(true);
          } else {
            s.msg = 'START FROM THE MARK';
            s.msgT = 1;
          }
        },
        move(p) {
          s.pointer = p;
          if (!s.pressing || s.result) return;
          const n = nearest(p);
          if (n.d > tol) {
            audio?.weld(false);
            mistake('OFF THE SEAM');
            return;
          }
          if (n.s > s.progress && n.s - s.progress < 0.18) s.progress = n.s;
          if (s.progress >= 0.985) {
            s.progress = 1;
            s.pressing = false;
            s.result = 'ok';
            s.done = 0.7;
            audio?.weld(false);
            audio?.success();
          }
        },
        up() {
          s.pressing = false;
          audio?.weld(false);
        },
      };

      hud.setGame(view, { title: 'WELDING', right: title, hint: hud.hint('MOUSE', 'TOUCH') });
      await new Promise((resolve) => {
        clock.every((dt) => {
          if (!s.result && bot?.on) {
            s.pressing = true;
            s.progress = Math.min(1, s.progress + dt * 0.14);
            s.lastProgress = s.progress;
            s.stall = 0;
            s.pointer = pts.length ? at(s.progress) : null;
            if (s.progress >= 1) {
              s.pressing = false;
              s.result = 'ok';
              s.done = 0.7;
            }
          }
          if (!s.result) {
            s.left -= dt;
            if (!s.lowWarned && s.left < 8) {
              s.lowWarned = true;
              onTimeLow?.();
            }
            // Stalling with the torch lit overheats the seam.
            s.stall += dt;
            if (s.progress - s.lastProgress > 0.012) {
              s.lastProgress = s.progress;
              s.stall = 0;
            }
            if (s.pressing && s.stall > 0.35) s.heat += dt * 0.95;
            else s.heat = Math.max(0, s.heat - dt * 0.7);
            if (s.heat >= 1) {
              s.heat = 0.35;
              audio?.weld(false);
              mistake('SEAM OVERHEATED');
            }
            if (s.left <= 0) {
              s.result = 'fail';
              s.done = 0.6;
              audio?.weld(false);
            }
          } else {
            s.done -= dt;
          }
          hud.gameFoot(`ERRORS ${s.errors}/2   TIME ${formatClock(s.left)}`, s.errors > 0 || s.left < 8);
          onProgress?.(s.progress, s.pressing && !s.result);
          if (s.result && s.done <= 0) {
            resolve();
            return false;
          }
          return true;
        });
      });
      hud.setGame(null);
      return s.result;
    },
  };
}
