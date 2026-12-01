import { PALETTE } from '../../config.js';
import { formatClock, random } from '../../core/math.js';
import { fitCanvas, glow, label } from '../draw.js';

// КОММУТАЦИЯ: rotate wiring tiles to carry current from the source on the left to the
// load on the right. Current flows the moment a path exists; routing it onto a hull
// ground terminal is a short circuit (a mistake), and the offending tile flips back.
const N = 1;
const E = 2;
const S = 4;
const W = 8;
const DIRS = [[N, 0, -1, S], [E, 1, 0, W], [S, 0, 1, N], [W, -1, 0, E]];
const SHAPES = [N | S, N | E, N | E | S];
const rot = (m, k) => ((m << k) | (m >> (4 - k))) & 15;

function generate(cols, rows) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const src = Math.floor(random() * rows);
    const dst = Math.floor(random() * rows);
    // Random self-avoiding walk from the source cell to the load cell.
    const path = [[0, src]];
    const seen = new Set([`0,${src}`]);
    let ok = false;
    for (let guard = 0; guard < 80; guard++) {
      const [x, y] = path[path.length - 1];
      if (x === cols - 1 && y === dst) {
        ok = true;
        break;
      }
      const moves = DIRS.filter(([, dx, dy]) => {
        const nx = x + dx;
        const ny = y + dy;
        return nx >= 0 && nx < cols && ny >= 0 && ny < rows && !seen.has(`${nx},${ny}`) && (dx >= 0 || random() < 0.25);
      });
      if (!moves.length) break;
      const [, dx, dy] = moves[Math.floor(random() * moves.length)];
      path.push([x + dx, y + dy]);
      seen.add(`${x + dx},${y + dy}`);
    }
    if (!ok || path.length < cols + 1) continue;
    const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => rot(SHAPES[Math.floor(random() * 3)], Math.floor(random() * 4))));
    const dirTo = (a, b) => DIRS.find(([, dx, dy]) => a[0] + dx === b[0] && a[1] + dy === b[1])[0];
    path.forEach((c, i) => {
      const inDir = i === 0 ? W : dirTo(c, path[i - 1]);
      const outDir = i === path.length - 1 ? E : dirTo(c, path[i + 1]);
      grid[c[1]][c[0]] = inDir | outDir;
    });
    const onPath = new Set(path.map(([x, y]) => `${x},${y}`));
    const solved = grid.map((r) => [...r]);
    // Ground terminals on the top and bottom edges next to cells off the solution.
    const grounds = [];
    for (let x = 0; x < cols; x++) {
      if (!onPath.has(`${x},0`) && random() < 0.5) grounds.push({ x, y: 0, dir: N });
      if (!onPath.has(`${x},${rows - 1}`) && random() < 0.5) grounds.push({ x, y: rows - 1, dir: S });
    }
    if (grounds.length < 2) continue;
    const turns = grid.map((r) => r.map(() => Math.floor(random() * 4)));
    const tiles = grid.map((r, y) => r.map((m, x) => ({ mask: rot(m, turns[y][x]), angle: 0 })));
    const puzzle = { cols, rows, src, dst, tiles, grounds, solved, onPath };
    const f = flow(puzzle);
    if (!f.short && !f.solved && f.lit.size < 3) return puzzle;
  }
  return null;
}

// Cells reached by current from the source; short if a lit cell opens onto a ground.
function flow(pz) {
  const lit = new Set();
  const first = pz.tiles[pz.src][0];
  if (!(first.mask & W)) return { lit, short: false, solved: false };
  const stack = [[0, pz.src]];
  lit.add(`0,${pz.src}`);
  while (stack.length) {
    const [x, y] = stack.pop();
    const m = pz.tiles[y][x].mask;
    for (const [d, dx, dy, opp] of DIRS) {
      if (!(m & d)) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= pz.cols || ny >= pz.rows) continue;
      if (!(pz.tiles[ny][nx].mask & opp) || lit.has(`${nx},${ny}`)) continue;
      lit.add(`${nx},${ny}`);
      stack.push([nx, ny]);
    }
  }
  const short = pz.grounds.find((g) => lit.has(`${g.x},${g.y}`) && pz.tiles[g.y][g.x].mask & g.dir);
  const last = pz.tiles[pz.dst][pz.cols - 1];
  return { lit, short, solved: !short && lit.has(`${pz.cols - 1},${pz.dst}`) && !!(last.mask & E) };
}

export function createWiring({ hud, input, audio, clock, bot }) {
  return {
    async run({ cols = 4, rows = 3, time = 32, label: title, onProgress, onShort, onTimeLow }) {
      const pz = generate(cols, rows);
      const s = { errors: 0, left: time, result: null, done: 0, cursor: [0, pz.src], f: flow(pz), undo: null, flash: 0 };
      let geom = null;

      const turn = (x, y, back = false) => {
        if (s.result) return;
        const t = pz.tiles[y][x];
        t.mask = rot(t.mask, back ? 3 : 1);
        t.angle += back ? Math.PI / 2 : -Math.PI / 2;
        audio?.click();
        s.f = flow(pz);
        onProgress?.(s.f.lit.size / (cols * rows), s.f.solved);
        if (s.f.short) {
          s.errors++;
          s.flash = 1;
          audio?.zap();
          onShort?.(s.errors);
          if (s.errors >= 2) {
            s.result = 'fail';
            s.done = 0.8;
          } else s.undo = { x, y, t: 0.45 };
        } else if (s.f.solved) {
          s.result = 'ok';
          s.done = 0.8;
          audio?.success();
        }
      };

      const view = {
        draw(canvas, dt) {
          const { g, w, h } = fitCanvas(canvas);
          g.clearRect(0, 0, w, h);
          s.flash = Math.max(0, s.flash - dt * 1.6);
          const cell = Math.min((w * 0.78) / cols, (h * 0.74) / rows);
          const ox = (w - cell * cols) / 2;
          const oy = (h * 0.86 - cell * rows) / 2 + 4;
          geom = { cell, ox, oy };
          for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
              const t = pz.tiles[y][x];
              t.angle *= 1 - Math.min(1, dt * 18);
              const cx = ox + (x + 0.5) * cell;
              const cy = oy + (y + 0.5) * cell;
              const on = s.f.lit.has(`${x},${y}`);
              const sel = s.cursor[0] === x && s.cursor[1] === y;
              glow(g, PALETTE.amberFaint, 0);
              g.lineWidth = 1;
              g.strokeStyle = sel ? PALETTE.amberDim : PALETTE.amberFaint;
              g.strokeRect(cx - cell / 2 + 2, cy - cell / 2 + 2, cell - 4, cell - 4);
              g.save();
              g.translate(cx, cy);
              g.rotate(t.angle);
              const color = on ? (s.f.short && s.flash > 0 ? PALETTE.alarm : '#ffe0a0') : PALETTE.amberDim;
              glow(g, color, on ? 12 : 2);
              g.lineWidth = on ? 5 : 3;
              g.lineCap = 'round';
              g.beginPath();
              for (const [d, dx, dy] of DIRS) {
                if (!(t.mask & d)) continue;
                g.moveTo(0, 0);
                g.lineTo((dx * cell) / 2, (dy * cell) / 2);
              }
              g.stroke();
              g.fillRect(-4, -4, 8, 8);
              g.restore();
            }
          }
          label(g, 'ИСТ', ox - 8, oy + (pz.src + 0.5) * cell, { size: 11, align: 'right' });
          label(g, 'НАГР', ox + cols * cell + 8, oy + (pz.dst + 0.5) * cell, { size: 11, align: 'left', color: s.f.solved ? '#ffe0a0' : PALETTE.amber });
          for (const gr of pz.grounds) {
            const gx = ox + (gr.x + 0.5) * cell;
            const gy = gr.dir === N ? oy - 8 : oy + rows * cell + 8;
            label(g, '⏚', gx, gy, { size: 14, align: 'center', color: PALETTE.alarm, blur: 8 });
          }
          label(g, 'КОРПУС ⏚ — НЕ ПОДАВАТЬ', w / 2, h * 0.95, { size: 10, align: 'center', color: PALETTE.amberDim });
        },
        down(p) {
          if (!geom) return;
          const x = Math.floor((p.x - geom.ox) / geom.cell);
          const y = Math.floor((p.y - geom.oy) / geom.cell);
          if (x >= 0 && y >= 0 && x < cols && y < rows) {
            s.cursor = [x, y];
            turn(x, y);
          }
        },
      };

      hud.setGame(view, { title: 'КОММУТАЦИЯ', right: title, hint: hud.hint('МЫШЬ · СТРЕЛКИ + ПРОБЕЛ', 'КАСАНИЕ ПЛИТКИ') });
      const off = input.on((code, down) => {
        if (!down) return false;
        const [cx, cy] = s.cursor;
        const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (moves[code]) {
          s.cursor = [Math.max(0, Math.min(cols - 1, cx + moves[code][0])), Math.max(0, Math.min(rows - 1, cy + moves[code][1]))];
          return true;
        }
        if (code === 'Space' || code === 'Enter') {
          turn(cx, cy);
          return true;
        }
        return false;
      });
      await new Promise((resolve) => {
        clock.every((dt) => {
          if (s.undo) {
            s.undo.t -= dt;
            if (s.undo.t <= 0) {
              const { x, y } = s.undo;
              s.undo = null;
              turn(x, y, true);
            }
          }
          if (!s.result && bot?.on && s.left < time - 1.2) {
            for (const key of pz.onPath) {
              const [x, y] = key.split(',').map(Number);
              pz.tiles[y][x].mask = pz.solved[y][x];
            }
            s.f = flow(pz);
            onProgress?.(1, s.f.solved);
            if (s.f.solved) {
              s.result = 'ok';
              s.done = 0.8;
            }
          }
          if (!s.result) {
            s.left -= dt;
            if (!s.lowWarned && s.left < 8) {
              s.lowWarned = true;
              onTimeLow?.();
            }
            if (s.left <= 0) {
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
      hud.setGame(null);
      return s.result;
    },
  };
}
