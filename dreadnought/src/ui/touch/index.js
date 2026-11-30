import { FLIGHT } from '../../config.js';
import { isTouchDevice } from '../../core/device.js';
import { el, setClass, setText } from '../dom.js';
import { TOUCH } from '../strings.js';
import { createSlider } from './slider.js';

// On-screen flight controls for phones and tablets: two throttle sliders under the left
// thumb, a pitch slider under the right, and a row of action buttons. A slider sets a
// TARGET; every sim step the matching axis is held toward it, exactly as a player would
// hold a key, so the flight model and its throttle lag stay the same as on a keyboard.

const DEG = 180 / Math.PI;
const AXES = [
  { axis: 'lift', cmd: 'liftCmd', actual: 'liftThrottle', tolerance: 0.004 },
  { axis: 'main', cmd: 'mainCmd', actual: 'mainThrottle', tolerance: 0.004 },
  { axis: 'pitch', cmd: 'pitchCmd', actual: 'pitch', tolerance: 0.1 / DEG },
];

const percent = (v) => `${Math.round(v * 100)}`;
const degrees = (rad) => `${Math.round(rad * DEG)}°`;

function buildSliders(root) {
  const left = el('div', 'touch-left', root);
  const right = el('div', 'touch-right', root);
  const throttle = { min: 0, max: 1, ticks: [0.25, 0.5, 0.75], format: percent, fill: true };
  return {
    lift: createSlider(left, { ...throttle, label: TOUCH.lift }),
    main: createSlider(left, { ...throttle, label: TOUCH.main }),
    pitch: createSlider(right, {
      label: TOUCH.pitch,
      min: FLIGHT.pitchMin,
      max: FLIGHT.pitchMax,
      ticks: [0, 30 / DEG, 60 / DEG],
      format: (rad) => degrees(rad),
    }),
  };
}

function requestFullscreen() {
  const page = document.documentElement;
  const enter = page.requestFullscreen ?? page.webkitRequestFullscreen;
  if (!enter) return;
  Promise.resolve(enter.call(page))
    .then(() => screen.orientation?.lock?.('landscape'))
    .catch(() => {});
}

function buildButtons(root, push) {
  const row = el('div', 'touch-buttons', root);
  const button = (text, onPress, cls = '') => {
    const b = el('button', `tbtn ${cls}`, row, text);
    b.type = 'button';
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onPress();
    });
    return b;
  };
  const buttons = {
    cut: button(TOUCH.cut, () => push('throttle:cut'), 'tbtn-warn'),
    camera: button(TOUCH.camera, () => push('camera:next')),
    warp: button('×1', () => push('warp:next')),
    restart: button(TOUCH.restart, () => push('restart')),
  };
  const page = document.documentElement;
  if (page.requestFullscreen || page.webkitRequestFullscreen) button(TOUCH.fullscreen, requestFullscreen);
  return buttons;
}

export function createTouchControls({ push }) {
  const root = el('div', 'touch', document.body);
  el('div', 'touch-rotate', root, TOUCH.rotate);
  const sliders = buildSliders(root);
  const buttons = buildButtons(root, push);
  // Target per axis while the player is steering toward it; null hands the axis back.
  const targets = { lift: null, main: null, pitch: null };
  for (const name of Object.keys(targets)) sliders[name].onChange((v) => (targets[name] = v));

  let enabled = isTouchDevice;
  setClass(document.body, 'is-touch', enabled);
  // A touch-screen laptop or a misreported device: switch on at the first finger.
  window.addEventListener('pointerdown', (e) => {
    if (enabled || e.pointerType !== 'touch') return;
    enabled = true;
    setClass(document.body, 'is-touch', true);
  });

  return {
    // Engines cut or ship restarted: drop any target so the sliders stop pulling.
    clearTargets() {
      targets.lift = targets.main = targets.pitch = null;
    },

    // Per sim step: hold each axis toward its target, the way a finger holds a key.
    apply(controls, state) {
      if (!enabled) return;
      for (const { axis, cmd, tolerance } of AXES) {
        const target = targets[axis];
        if (target === null) continue;
        const error = target - state[cmd];
        controls[axis] = error > tolerance ? 1 : error < -tolerance ? -1 : 0;
        if (controls[axis] === 0 && !sliders[axis].dragging) targets[axis] = null;
      }
    },

    update(frame) {
      if (!enabled || !frame.state) return;
      const s = frame.state;
      for (const { axis, cmd, actual } of AXES) sliders[axis].show(targets[axis] ?? s[cmd], s[actual]);
      setText(buttons.warp, `×${frame.timeWarp}`);
    },
  };
}
