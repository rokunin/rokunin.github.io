import { PALETTE } from '../../config.js';
import { random } from '../../core/math.js';
import { circle, fitCanvas, glow, label } from '../draw.js';

// ОРИЕНТАЦИЯ: the console shows the robot from above; nozzles light up in order with
// their own tones, then the operator repeats the order. First mistake: destabilisation
// and a replay. Second mistake on the same jump: the robot is lost.
const KEYS = { KeyQ: 0, KeyW: 1, KeyA: 2, KeyS: 3, Numpad7: 0, Numpad9: 1, Numpad1: 2, Numpad3: 3 };
const NAMES = ['ПЛ', 'ПП', 'ЗЛ', 'ЗП'];
const LETTERS = ['Q', 'W', 'A', 'S'];

function makeSequence(length) {
  const seq = [];
  while (seq.length < length) {
    const n = Math.floor(random() * 4);
    if (seq.length >= 2 && seq[seq.length - 1] === n && seq[seq.length - 2] === n) continue;
    seq.push(n);
  }
  return seq;
}

export function createThrusters({ hud, input, audio, clock, bot }) {
  return {
    // onFire(i, phase) for the 3D puff; phase 'show' | 'ok'. onError(count) for the wobble.
    async run({ length, interval = 0.62, label: title, onFire, onError }) {
      const seq = makeSequence(length);
      const lit = [0, 0, 0, 0];
      const s = { phase: 'show', step: 0, timer: 0.6, entered: 0, errors: 0, result: null, flash: 0 };
      let layout = null;

      const press = (i) => {
        if (s.phase !== 'input' || s.result) return;
        lit[i] = 1;
        audio?.nozzleTone(i);
        if (seq[s.entered] === i) {
          s.entered++;
          onFire?.(i, 'ok');
          if (s.entered === seq.length) {
            s.phase = 'done';
            s.timer = 0.35;
          }
        } else {
          s.errors++;
          s.flash = 1;
          audio?.error();
          onError?.(s.errors);
          if (s.errors >= 2) {
            s.phase = 'done';
            s.result = 'fail';
            s.timer = 0.5;
          } else {
            s.phase = 'replay';
            s.timer = 1.5;
            s.entered = 0;
          }
        }
      };

      const view = {
        draw(canvas, dt) {
          const { g, w, h } = fitCanvas(canvas);
          g.clearRect(0, 0, w, h);
          for (let i = 0; i < 4; i++) lit[i] = Math.max(0, lit[i] - dt * 3.2);
          s.flash = Math.max(0, s.flash - dt * 1.5);
          const size = Math.min(w, h * 0.86);
          const cx = w / 2;
          const cy = h * 0.46;
          const bw = size * 0.34;
          const bh = size * 0.44;
          const r = size * 0.1;
          const pos = [[cx - bw * 0.95, cy - bh * 0.72], [cx + bw * 0.95, cy - bh * 0.72], [cx - bw * 0.95, cy + bh * 0.72], [cx + bw * 0.95, cy + bh * 0.72]];
          layout = { pos, r: r * 1.5 };
          const alarm = s.flash > 0 && Math.floor(s.flash * 8) % 2 === 0;
          glow(g, alarm ? PALETTE.alarm : PALETTE.amberDim, 4);
          g.lineWidth = 1.5;
          // Body outline, legs and the forward arrow.
          g.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
          g.beginPath();
          for (const [x, y] of pos) {
            g.moveTo(cx + Math.sign(x - cx) * bw * 0.4, cy + Math.sign(y - cy) * bh * 0.38);
            g.lineTo(x, y);
          }
          g.moveTo(cx - bw * 0.18, cy - bh * 0.62);
          g.lineTo(cx, cy - bh * 0.8);
          g.lineTo(cx + bw * 0.18, cy - bh * 0.62);
          g.stroke();
          label(g, 'ВПЕРЁД', cx, cy - bh * 0.92, { size: 10, align: 'center', color: PALETTE.amberDim });
          for (let i = 0; i < 4; i++) {
            const [x, y] = pos[i];
            const on = lit[i];
            g.lineWidth = 2;
            glow(g, PALETTE.amber, 6 + on * 24);
            circle(g, x, y, r);
            if (on > 0.02) {
              g.globalAlpha = on;
              circle(g, x, y, r * 0.82, true);
              g.globalAlpha = 1;
            }
            label(g, NAMES[i], x, y, { size: Math.max(11, r * 0.5), align: 'center', color: on > 0.5 ? '#1a0e00' : PALETTE.amber, blur: on > 0.5 ? 0 : 6 });
            label(g, LETTERS[i], x + (x < cx ? -r - 12 : r + 12), y, { size: 11, align: 'center', color: PALETTE.amberDim });
          }
          // Progress pips.
          const pipW = Math.min(22, (w * 0.7) / seq.length);
          const px0 = cx - (pipW * seq.length) / 2;
          for (let k = 0; k < seq.length; k++) {
            const done = s.phase === 'input' || s.phase === 'done' ? k < s.entered : k < s.step;
            glow(g, PALETTE.amber, done ? 10 : 2);
            g.lineWidth = 1.5;
            if (done) g.fillRect(px0 + k * pipW + 3, h - 22, pipW - 6, 10);
            else g.strokeRect(px0 + k * pipW + 3, h - 22, pipW - 6, 10);
          }
          const msg = s.phase === 'show' ? 'ЗАПОМНИТЕ ПОСЛЕДОВАТЕЛЬНОСТЬ' : s.phase === 'input' ? 'ПОВТОРИТЕ' : s.phase === 'replay' ? 'ДЕСТАБИЛИЗАЦИЯ — ПОВТОР' : s.result ? 'СРЫВ ОРИЕНТАЦИИ' : 'ОРИЕНТАЦИЯ ЗАДАНА';
          label(g, msg, cx, h - 38, { size: 12, align: 'center', color: s.phase === 'replay' || s.result ? PALETTE.alarm : PALETTE.amber });
        },
        down(p) {
          if (!layout) return;
          layout.pos.forEach(([x, y], i) => {
            if (Math.hypot(p.x - x, p.y - y) < layout.r) press(i);
          });
        },
      };

      hud.setGame(view, { title: 'ОРИЕНТАЦИЯ', right: title, hint: hud.hint('КЛАВИШИ  Q W / A S', 'КАСАНИЕ СОПЛА') });
      hud.gameFoot('ОШИБКИ 0/2');
      const off = input.on((code, down) => {
        if (!down || !(code in KEYS)) return false;
        press(KEYS[code]);
        return true;
      });

      await new Promise((resolve) => {
        clock.every((dt) => {
          s.timer -= dt;
          if (bot?.on && s.phase === 'input') {
            s.botT = (s.botT ?? 0.35) - dt;
            if (s.botT <= 0) {
              s.botT = 0.35;
              press(seq[s.entered]);
            }
          }
          hud.gameFoot(`ОШИБКИ ${s.errors}/2`, s.errors > 0);
          if (s.phase === 'show' && s.timer <= 0) {
            if (s.step < seq.length) {
              const i = seq[s.step++];
              lit[i] = 1;
              audio?.nozzleTone(i);
              onFire?.(i, 'show');
              s.timer = interval;
            } else {
              s.phase = 'input';
              audio?.blip(1);
            }
          } else if (s.phase === 'replay' && s.timer <= 0) {
            s.phase = 'show';
            s.step = 0;
            s.timer = 0.2;
          } else if (s.phase === 'done' && s.timer <= 0) {
            resolve();
            return false;
          }
          return true;
        });
      });
      off();
      hud.setGame(null);
      return s.result ?? 'ok';
    },
  };
}
