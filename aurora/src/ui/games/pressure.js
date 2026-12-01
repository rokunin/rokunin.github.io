import { PALETTE } from '../../config.js';
import { fitCanvas, glow, label } from '../draw.js';

// ТОЛЧОК: the main pneumatic line charges while a slider runs back and forth over the
// pressure scale. Stop it in the bright window for a clean jump, in the dim one for a hard
// landing; anywhere else the robot is lost. After `passes` round trips the relief valve
// overheats and fires on its own (a miss).
export function createPressure({ hud, input, audio, clock, bot }) {
  return {
    // zone: window centre 0..1; perfect/good: half-widths; speed: round trips per second;
    // uneven: 0..1 makes the slider surge in the middle. onValue(p) drives the crouch.
    async run({ zone, perfect, good, speed, uneven = 0, passes = 3, label: title, onValue }) {
      const s = { phi: 0, p: 0, prevP: 0, result: null, done: 0, flash: 0 };
      const fire = () => {
        if (s.result) return;
        const d = Math.abs(s.p - zone);
        s.result = d <= perfect ? 'clean' : d <= good ? 'hard' : s.p < zone ? 'short' : 'long';
        s.done = 0.55;
        s.flash = 1;
        audio?.valve(s.result === 'clean' ? 1 : 0.6);
      };

      const view = {
        draw(canvas, dt) {
          const { g, w, h } = fitCanvas(canvas);
          g.clearRect(0, 0, w, h);
          s.flash = Math.max(0, s.flash - dt * 2);
          const x0 = w * 0.07;
          const x1 = w * 0.93;
          const bw = x1 - x0;
          const y = h * 0.42;
          const bh = Math.min(44, h * 0.2);
          const X = (v) => x0 + v * bw;
          // Windows: dim (hard landing) and bright (clean).
          g.save();
          glow(g, PALETTE.amber, 0);
          g.globalAlpha = 0.22;
          g.fillRect(X(zone - good), y - bh / 2, (good * 2) * bw, bh);
          g.globalAlpha = 0.75;
          g.shadowBlur = 16;
          g.fillRect(X(zone - perfect), y - bh / 2, perfect * 2 * bw, bh);
          g.restore();
          glow(g, PALETTE.amber, 6);
          g.lineWidth = 1.5;
          g.strokeRect(x0, y - bh / 2, bw, bh);
          for (let i = 0; i <= 20; i++) {
            const tx = X(i / 20);
            const big = i % 4 === 0;
            g.beginPath();
            g.moveTo(tx, y + bh / 2);
            g.lineTo(tx, y + bh / 2 + (big ? 10 : 5));
            g.stroke();
            if (big) label(g, String(i / 2), tx, y + bh / 2 + 20, { size: 10, align: 'center', color: PALETTE.amberDim });
          }
          label(g, 'кгс/см²', x1, y + bh / 2 + 34, { size: 10, align: 'right', color: PALETTE.amberDim });
          label(g, 'ДАВЛЕНИЕ В МАГИСТРАЛИ', x0, y - bh / 2 - 14, { size: 11, color: PALETTE.amberDim });
          // Slider.
          const sx = X(s.p);
          const hot = s.phi > passes * 2 - 1;
          glow(g, hot && Math.floor(s.phi * 8) % 2 ? PALETTE.alarm : '#fff3dc', 14);
          g.lineWidth = 2.5;
          g.beginPath();
          g.moveTo(sx, y - bh / 2 - 8);
          g.lineTo(sx, y + bh / 2 + 4);
          g.stroke();
          g.beginPath();
          g.moveTo(sx - 7, y - bh / 2 - 16);
          g.lineTo(sx + 7, y - bh / 2 - 16);
          g.lineTo(sx, y - bh / 2 - 7);
          g.closePath();
          g.fill();
          const pass = Math.min(passes, Math.floor(s.phi / 2) + 1);
          label(g, `ПРОХОД ${pass}/${passes}`, x1, y - bh / 2 - 14, { size: 11, align: 'right', color: hot ? PALETTE.alarm : PALETTE.amberDim });
          const verdict = { clean: 'ТОЛЧОК В НОРМЕ', hard: 'ТОЛЧОК НЕТОЧНЫЙ', short: 'НЕДОБОР ДАВЛЕНИЯ', long: 'ПЕРЕБОР ДАВЛЕНИЯ', overheat: 'ПЕРЕГРЕВ КЛАПАНА' };
          const msg = s.result ? verdict[s.result] : hot ? 'ПЕРЕГРЕВ КЛАПАНА!' : hud.hint('ПРОБЕЛ — ТОЛЧОК', 'КАСАНИЕ — ТОЛЧОК');
          const bad = s.result && s.result !== 'clean' && s.result !== 'hard';
          label(g, msg, w / 2, h * 0.86, { size: 13, align: 'center', color: bad || (hot && !s.result) ? PALETTE.alarm : PALETTE.amber });
        },
        down() {
          fire();
        },
      };

      hud.setGame(view, { title: 'ТОЛЧОК', right: title, hint: hud.hint('ПРОБЕЛ', 'КАСАНИЕ ШКАЛЫ') });
      hud.gameFoot('');
      const off = input.on((code, down) => {
        if (!down || (code !== 'Space' && code !== 'Enter')) return false;
        fire();
        return true;
      });
      let tick = 0;
      await new Promise((resolve) => {
        clock.every((dt) => {
          if (!s.result) {
            s.phi += dt * speed * 2;
            const k = s.phi % 2;
            let p = k < 1 ? k : 2 - k;
            // Uneven: slow near the ends, a surge through the middle.
            p += uneven * ((0.5 - 0.5 * Math.cos(Math.PI * p)) - p) * 1.0;
            s.p = p;
            onValue?.(p);
            if (bot?.miss && Math.abs(p - zone) > good * 2 && s.phi > 1) fire();
            else if (bot?.on && !bot.miss && (Math.abs(p - zone) < perfect * 0.5 || (s.prevP - zone) * (p - zone) < 0)) {
              s.p = zone;
              fire();
            }
            s.prevP = p;
            tick -= dt;
            if (tick <= 0) {
              audio?.pressureTick(p);
              tick = 0.16 - p * 0.11;
            }
            if (s.phi >= passes * 2) {
              s.result = 'overheat';
              s.done = 0.6;
              audio?.valve(0.3);
            }
          } else {
            s.done -= dt;
            if (s.done <= 0) {
              resolve();
              return false;
            }
          }
          return true;
        });
      });
      off();
      hud.setGame(null);
      return s.result;
    },
  };
}
