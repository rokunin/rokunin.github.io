import { defaultVideo, lighting, readVideo, type Video } from './videoSettings.ts';

const storageKey = 'carproto.graphics.v1';
const effects = {
  wet: 'Wet concrete', mirror: 'Live reflections', rain: 'Rain & ripples',
  lamps: 'Floodlights', beams: 'Light shafts', ao: 'Contact shadows',
  ink: 'Outlines', paint: 'Buggy paint',
} as const;

export function videoMenu(mobile: boolean, apply: (v: Video) => void) {
  const defaults = defaultVideo(mobile, matchMedia('(prefers-reduced-motion: reduce)').matches);
  let raw: string | null = null;
  try { raw = localStorage.getItem(storageKey); } catch { /* private browsing */ }
  const v = readVideo(raw, defaults);
  const toggle = document.createElement('button');
  toggle.id = 'videoBtn';
  toggle.title = 'Graphics (V)';
  toggle.setAttribute('aria-label', toggle.title);
  toggle.setAttribute('aria-controls', 'videoMenu');
  toggle.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <path d="M2 5h4m5 0h11M2 12h11m5 0h4M2 19h6m5 0h9"/><circle cx="8.5" cy="5" r="2.5"/><circle cx="15.5" cy="12" r="2.5"/><circle cx="10.5" cy="19" r="2.5"/></svg><span>Graphics <kbd>V</kbd></span>`;
  const panel = document.createElement('section');
  panel.id = 'videoMenu';
  panel.setAttribute('aria-label', 'Graphics');
  panel.hidden = true;
  panel.innerHTML = `<header>GRAPHICS <button data-close aria-label="Close graphics">×</button></header>
    <div class="vTabs"><button data-on="1">LAB 03</button><button data-on="0">Classic</button></div>
    <fieldset><legend>Lighting</legend>
      <div class="vTabs">${lighting.map(k => `<button data-mode="${k}">${k}</button>`).join('')}</div>
      <div class="vRows">${Object.entries(effects).map(([id, name]) => `<button role="switch" aria-checked="false" data-fx="${id}">${name}<i></i></button>`).join('')}</div>
    </fieldset>
    <footer><button data-lite>Low GPU</button><button data-reset>Reset</button><span><kbd>B</kbd> Compare</span></footer>`;
  document.body.append(toggle, panel);
  const buttons = panel.querySelectorAll('button');
  function refresh(save = true) {
    panel.querySelector('fieldset').disabled = !v.enabled;
    for (const b of buttons) {
      const { mode, on, fx } = b.dataset;
      if (on) b.setAttribute('aria-pressed', String(v.enabled === (on === '1')));
      if (mode) b.setAttribute('aria-pressed', String(mode === v.mode));
      if (fx) {
        b.disabled = fx === 'mirror' && !v.wet;
        b.setAttribute('aria-checked', String(!b.disabled && v[fx as keyof typeof effects]));
        b.title = b.disabled ? 'Enable wet concrete first' : '';
      }
    }
    if (save) {
      try { localStorage.setItem(storageKey, JSON.stringify(v)); } catch { /* session only */ }
    }
    apply(v);
  }
  function show(open: boolean) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) document.getElementById('volBox')?.classList.remove('on');
  }
  for (const el of [panel, toggle]) {
    for (const name of ['wheel', 'mousedown', 'pointerdown', 'touchstart', 'click']) {
      el.addEventListener(name, e => e.stopPropagation());
    }
    // A keyboard-activated control must not also trigger the car's jump.
    el.addEventListener('keydown', e => {
      if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
    });
  }
  toggle.onclick = () => { toggle.blur(); show(!!panel.hidden); };
  for (const b of buttons) b.onclick = () => {
    b.blur();
    const { mode, on, fx, lite, reset, close } = b.dataset;
    if (close != null) return show(false);
    if (on) v.enabled = on === '1';
    if (mode) v.mode = mode as Video['mode'];
    if (fx) {
      const key = fx as keyof typeof effects;
      v[key] = !v[key];
    }
    if (lite != null) Object.assign(v, { enabled: true, mirror: false, ao: false, beams: false });
    if (reset != null) Object.assign(v, defaults);
    refresh();
  };
  addEventListener('pointerdown', () => show(false));
  addEventListener('keydown', e => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement)?.matches?.('input,textarea,[contenteditable]')) return;
    if (e.code === 'KeyV') show(!!panel.hidden);
    if (e.code === 'Escape') show(false);
    if (e.code === 'KeyB') { v.enabled = !v.enabled; refresh(); }
  });
  show(false);
  refresh(false);
}
