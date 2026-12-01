import { GAME } from '../config.js';
import { isPortrait, isTouchDevice } from '../core/device.js';
import { createMarkers } from './markers.js';
import { createScreens } from './screens.js';
import { createTerminal } from './terminal.js';

// The operator overlay. Owns the DOM, the layout (console on the right, or below in
// portrait), the camera OSD, the status strip, the console with its teletype and the
// mini-game canvas, banners and full-screen pages.
const html = /* html */ `
  <canvas class="markers"></canvas>
  <div class="osd">
    <div class="osd-tl"><span class="cam-id">CAM-01</span><span class="cam-place"></span></div>
    <div class="osd-tr"><span class="rec">● REC</span> <span class="clock"></span><br><span class="zoom"></span></div>
    <div class="osd-bl"></div>
    <div class="osd-center"></div>
  </div>
  <div class="status">
    <div class="group robots"><span class="label">ROBOTS</span></div>
    <div class="group damage"><span class="label">DAMAGE</span></div>
  </div>
  <div class="banner"></div>
  <div class="panel hidden">
    <div class="panel-head"><span>AURORA-RM REMOTE REPAIR CONSOLE</span><span><span class="star">★</span> MODEL 11F-RM</span></div>
    <div class="term"></div>
    <div class="game">
      <div class="game-title"><span class="gt-left"></span><span class="gt-right"></span></div>
      <canvas class="game-canvas"></canvas>
      <div class="game-foot"><span class="gf-left"></span><span class="gf-right"></span></div>
    </div>
  </div>
  <button class="skip">FAST FORWARD ▸▸</button>
  <div class="crt"></div>
`;

export function createHud(root, { camera, clock, audio, rig }) {
  root.innerHTML = html;
  const $ = (sel) => root.querySelector(sel);
  const terminal = createTerminal($('.term'), { clock, audio });
  const markers = createMarkers($('.markers'), camera);
  const screens = createScreens(root, { audio });
  const gameCanvas = $('.game-canvas');
  let active = null;
  let idle = null;
  let idleOpts = {};
  let bannerTimer = 0;
  let portrait = null;
  const start = new Date(1986, 2, 14, 21, 47, 0).getTime();

  // Pointer input on the mini-game canvas goes to whichever game is running.
  const local = (e) => {
    const r = gameCanvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };
  for (const [type, handler] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'up'], ['pointerleave', 'up']]) {
    gameCanvas.addEventListener(type, (e) => {
      if (!active?.[handler]) return;
      if (type === 'pointerdown') gameCanvas.setPointerCapture?.(e.pointerId);
      active[handler](local(e), e);
      e.preventDefault();
    });
  }
  gameCanvas.addEventListener('wheel', (e) => {
    if (active?.wheel) {
      active.wheel(local(e), e.deltaY);
      e.preventDefault();
    }
  }, { passive: false });

  function layout() {
    const p = isPortrait();
    if (p === portrait) return;
    portrait = p;
    root.classList.toggle('portrait', p);
    root.classList.toggle('landscape', !p);
    // Where the camera puts its subject so the console does not cover it.
    if (p) rig.offset.set(0, 0.42);
    else rig.offset.set(-0.36, 0.04);
  }
  layout();
  window.addEventListener('resize', layout);

  const hud = {
    terminal,
    markers,
    screens,
    get portrait() {
      return portrait;
    },
    osd: {
      set(def) {
        $('.cam-id').textContent = def.id;
        $('.cam-place').textContent = def.place;
      },
      center(text, sub = '') {
        $('.osd-center').innerHTML = text ? `${text}${sub ? `<span class="sub">${sub}</span>` : ''}` : '';
      },
      rec(on) {
        $('.rec').classList.toggle('off', !on);
      },
    },
    status: {
      robots(list) {
        const g = $('.status .robots');
        g.querySelectorAll('.chip').forEach((c) => c.remove());
        for (const r of list) {
          const chip = document.createElement('span');
          chip.className = `chip ${r.state}`;
          chip.textContent = r.name.replace('REM-', 'R');
          g.append(chip);
        }
      },
      damage(list) {
        const g = $('.status .damage');
        g.querySelectorAll('.chip').forEach((c) => c.remove());
        list.forEach((d, i) => {
          const chip = document.createElement('span');
          chip.className = `chip ${d}`;
          chip.textContent = d === 'done' ? '✓' : String(i + 1);
          g.append(chip);
        });
      },
    },
    panel(show) {
      $('.panel').classList.toggle('hidden', !show);
    },
    // Hands the mini-game area to `game` ({draw, down, move, up, wheel}); null frees it.
    setGame(game, opts = {}) {
      if (!game && idle) {
        game = idle;
        opts = idleOpts;
      }
      const { title = '', right = '', hint = '' } = opts;
      active = game;
      $('.gt-left').textContent = title;
      $('.gt-right').textContent = right;
      $('.gf-left').textContent = '';
      $('.gf-right').textContent = hint;
    },
    // The view shown whenever no mini-game is running.
    setIdle(view, opts = {}) {
      idle = view;
      idleOpts = opts;
      if (!active || active === idle) hud.setGame(null);
    },
    gameFoot(left, warn = false) {
      const el = $('.gf-left');
      el.textContent = left;
      el.classList.toggle('warn', warn);
    },
    gameTitleRight(text) {
      $('.gt-right').textContent = text;
    },
    banner(text, { alarm = false, duration = 1.6 } = {}) {
      const el = $('.banner');
      el.textContent = text;
      el.classList.toggle('alarm', alarm);
      el.classList.add('show');
      bannerTimer = duration;
    },
    skipButton(show, onClick) {
      const el = $('.skip');
      el.classList.toggle('show', show);
      el.onclick = show ? onClick : null;
    },
    hint: (desktop, touch) => (isTouchDevice ? touch : desktop),
    update(dt) {
      terminal.update();
      markers.update(dt);
      const now = new Date(start + clock.time * 1000);
      $('.clock').textContent = `OBT ${now.toTimeString().slice(0, 8)}`;
      const live = rig.live;
      $('.zoom').textContent = `ZOOM ×${(live.def.fov[1] / live.fov).toFixed(1)}`;
      const az = ((((live.yaw * 180) / Math.PI) % 360) + 360) % 360;
      $('.osd-bl').textContent = `AZ ${az.toFixed(0).padStart(3, '0')}°  EL ${((live.pitch * 180) / Math.PI).toFixed(0)}°  SIG ▮▮▮▮▯`;
      if (bannerTimer > 0) {
        bannerTimer -= dt;
        if (bannerTimer <= 0) $('.banner').classList.remove('show');
      }
      if (active?.draw) {
        const r = gameCanvas.getBoundingClientRect();
        if (r.width > 4 && r.height > 4) active.draw(gameCanvas, dt);
      }
    },
  };
  hud.status.robots(GAME.names.map((name) => ({ name, state: '' })));
  return hud;
}
