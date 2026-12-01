import { PALETTE } from '../../config.js';
import { clamp, formatClock, noise1, random } from '../../core/math.js';
import { circle, fitCanvas, glow, graticule, label } from '../draw.js';

// СИНХРОНИЗАЦИЯ: an oscilloscope with the reference trace and the live one. Two knobs,
// frequency and amplitude, bring the live trace onto the reference; hold the match until
// the lock meter fills. The frequency drifts, so it needs tending. Amplitude above the
// red band for too long overloads the receiver (a mistake).
const F_RANGE = [0.6, 3.4];
const A_RANGE = [0.12, 1.3];
const OVERLOAD = 1.02;

export function createScope({ hud, input, audio, clock, bot }) {
  return {
    async run({ time = 34, hold = 2.2, drift = 0.25, label: title, onMatch, onError, onTimeLow }) {
      const target = { f: 1.1 + random() * 1.4, a: 0.38 + random() * 0.4 };
      const s = {
        f: clamp(target.f + (random() < 0.5 ? -1 : 1) * (0.8 + random() * 0.4), F_RANGE[0], F_RANGE[1]),
        a: clamp(target.a + (random() < 0.5 ? -0.3 : 0.35), A_RANGE[0], A_RANGE[1]),
        lock: 0, over: 0, errors: 0, left: time, result: null, done: 0, drag: null, phase: 0, flash: 0, t: 0,
      };
      let knobs = null;

      const view = {
        draw(canvas, dt) {
          const { g, w, h } = fitCanvas(canvas);
          g.clearRect(0, 0, w, h);
          s.flash = Math.max(0, s.flash - dt * 1.5);
          const sh = h * 0.62;
          const sx = 6;
          const sw = w - 12;
          const mid = sh / 2 + 6;
          const amp = sh * 0.42;
          graticule(g, sx, 6, sw, sh, 10, 8);
          // Overload band.
          g.save();
          g.fillStyle = 'rgba(255, 74, 40, 0.12)';
          g.fillRect(sx, 6, sw, mid - amp * OVERLOAD - 6);
          g.fillRect(sx, mid + amp * OVERLOAD, sw, sh + 6 - mid - amp * OVERLOAD);
          g.restore();
          const trace = (f, a, color, blur, width, dash) => {
            glow(g, color, blur);
            g.lineWidth = width;
            g.setLineDash(dash);
            g.beginPath();
            for (let i = 0; i <= 160; i++) {
              const x = i / 160;
              const y = mid - Math.sin((x * f * 2 + s.phase) * Math.PI * 2) * a * amp;
              i ? g.lineTo(sx + x * sw, y) : g.moveTo(sx + x * sw, y);
            }
            g.stroke();
            g.setLineDash([]);
          };
          trace(target.f, target.a, PALETTE.amberDim, 2, 1.5, [5, 5]);
          const matched = s.lock > 0.05;
          trace(s.f, s.a, s.over > 0 && s.flash > 0 ? PALETTE.alarm : matched ? '#fff0cc' : PALETTE.amber, matched ? 16 : 9, 2.2, []);
          // Lock meter.
          const ly = sh + 16;
          const cells = 12;
          for (let k = 0; k < cells; k++) {
            const on = k < Math.round((s.lock / hold) * cells);
            glow(g, PALETTE.amber, on ? 10 : 0);
            g.lineWidth = 1;
            const cw = (sw * 0.6) / cells;
            if (on) g.fillRect(sx + k * cw + 1, ly, cw - 2, 8);
            else g.strokeRect(sx + k * cw + 1, ly, cw - 2, 8);
          }
          label(g, 'ЗАХВАТ', sx + sw * 0.62, ly + 4, { size: 10, color: PALETTE.amberDim });
          // Knobs.
          const ky = ly + (h - ly) * 0.52;
          const kr = Math.min((h - ly) * 0.3, w * 0.09);
          knobs = [
            { key: 'f', x: w * 0.3, y: ky, r: kr, value: (s.f - F_RANGE[0]) / (F_RANGE[1] - F_RANGE[0]), name: 'ЧАСТОТА' },
            { key: 'a', x: w * 0.7, y: ky, r: kr, value: (s.a - A_RANGE[0]) / (A_RANGE[1] - A_RANGE[0]), name: 'АМПЛИТУДА' },
          ];
          for (const k of knobs) {
            glow(g, PALETTE.amber, s.drag?.key === k.key ? 14 : 6);
            g.lineWidth = 1.5;
            circle(g, k.x, k.y, k.r);
            const ang = Math.PI * 0.75 + k.value * Math.PI * 1.5;
            g.beginPath();
            g.moveTo(k.x + Math.cos(ang) * k.r * 0.3, k.y + Math.sin(ang) * k.r * 0.3);
            g.lineTo(k.x + Math.cos(ang) * k.r * 0.95, k.y + Math.sin(ang) * k.r * 0.95);
            g.stroke();
            for (let i = 0; i <= 10; i++) {
              const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
              g.beginPath();
              g.moveTo(k.x + Math.cos(a) * k.r * 1.12, k.y + Math.sin(a) * k.r * 1.12);
              g.lineTo(k.x + Math.cos(a) * k.r * 1.25, k.y + Math.sin(a) * k.r * 1.25);
              g.stroke();
            }
            label(g, k.name, k.x, k.y + k.r + 14, { size: 10, align: 'center', color: PALETTE.amberDim });
          }
          if (s.result) label(g, s.result === 'ok' ? 'СИНХРОНИЗАЦИЯ ЕСТЬ' : 'СИНХРОНИЗАЦИЯ СОРВАНА', w / 2, mid, { size: 14, align: 'center', color: s.result === 'ok' ? PALETTE.amber : PALETTE.alarm });
        },
        down(p) {
          const k = knobs?.find((kn) => Math.hypot(p.x - kn.x, p.y - kn.y) < kn.r * 1.6);
          if (k) s.drag = { key: k.key, x: p.x, y: p.y };
        },
        move(p) {
          if (!s.drag || s.result) return;
          const delta = (p.x - s.drag.x - (p.y - s.drag.y)) / 160;
          s.drag.x = p.x;
          s.drag.y = p.y;
          nudge(s.drag.key, delta);
        },
        up() {
          s.drag = null;
        },
        wheel(p, dy) {
          const k = knobs?.reduce((best, kn) => (Math.hypot(p.x - kn.x, p.y - kn.y) < Math.hypot(p.x - best.x, p.y - best.y) ? kn : best));
          if (k) nudge(k.key, -dy / 900);
        },
      };
      function nudge(key, delta) {
        if (key === 'f') s.f = clamp(s.f + delta * (F_RANGE[1] - F_RANGE[0]), F_RANGE[0], F_RANGE[1]);
        else s.a = clamp(s.a + delta * (A_RANGE[1] - A_RANGE[0]), A_RANGE[0], A_RANGE[1]);
        audio?.knob();
      }

      hud.setGame(view, { title: 'СИНХРОНИЗАЦИЯ', right: title, hint: hud.hint('РУЧКИ МЫШЬЮ · ← → ↑ ↓', 'ВРАЩАЙТЕ РУЧКИ') });
      const off = input.on((code, down) => ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code) && down);
      audio?.scopeTone(true);
      await new Promise((resolve) => {
        clock.every((dt) => {
          s.t += dt;
          s.phase += dt * 0.6;
          if (!s.result) {
            s.left -= dt;
            if (!s.lowWarned && s.left < 8) {
              s.lowWarned = true;
              onTimeLow?.();
            }
            const keyRate = dt * 0.35;
            if (input.isHeld('ArrowRight')) nudge('f', keyRate);
            if (input.isHeld('ArrowLeft')) nudge('f', -keyRate);
            if (input.isHeld('ArrowUp')) nudge('a', keyRate);
            if (input.isHeld('ArrowDown')) nudge('a', -keyRate);
            s.f = clamp(s.f + noise1(s.t * 0.7, 5) * drift * dt, F_RANGE[0], F_RANGE[1]);
            if (bot?.on) {
              s.f += (target.f - s.f) * Math.min(1, dt * 2.5);
              s.a += (target.a - s.a) * Math.min(1, dt * 2.5);
            }
            const ef = Math.abs(s.f - target.f) / 0.08;
            const ea = Math.abs(s.a - target.a) / 0.07;
            const closeness = clamp(1 - (Math.abs(s.f - target.f) / 1.2 + Math.abs(s.a - target.a) / 0.7) / 2);
            if (ef < 1 && ea < 1) s.lock = Math.min(hold, s.lock + dt);
            else s.lock = Math.max(0, s.lock - dt * 0.8);
            audio?.scopeLevel(closeness, s.lock / hold);
            onMatch?.(Math.max(closeness * 0.85, s.lock / hold));
            if (s.a > OVERLOAD) {
              s.over += dt;
              s.flash = 1;
              if (s.over > 0.7) {
                s.over = 0;
                s.a = target.a + 0.2;
                s.errors++;
                audio?.error();
                onError?.(s.errors);
                if (s.errors >= 2) {
                  s.result = 'fail';
                  s.done = 0.8;
                }
              }
            } else s.over = 0;
            if (s.lock >= hold) {
              s.result = 'ok';
              s.done = 0.8;
              onMatch?.(1);
              audio?.success();
            }
            if (s.left <= 0 && !s.result) {
              s.result = 'fail';
              s.done = 0.6;
            }
          } else s.done -= dt;
          hud.gameFoot(`ОШИБКИ ${s.errors}/2   ВРЕМЯ ${formatClock(s.left)}`, s.errors > 0 || s.left < 8);
          if (s.result && s.done <= 0) {
            resolve();
            return false;
          }
          return true;
        });
      });
      off();
      audio?.scopeTone(false);
      hud.setGame(null);
      return s.result;
    },
  };
}
