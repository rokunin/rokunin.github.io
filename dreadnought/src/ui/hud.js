import { PHASE } from '../config.js';
import { createCards } from './cards.js';
import { el, setClass, setText } from './dom.js';
import { createPitchGauge, createThrottleGauge } from './gauges.js';
import { hintFor } from './hints.js';
import { createInstruments } from './instruments.js';
import { createProgressStrip } from './progressStrip.js';
import { HINTS, LABELS, PHASE_NAMES } from './strings.js';

// Flight-deck overlay. The DOM is built once; marks move by transform every frame and the
// text is refreshed at TEXT_HZ, writing only strings that changed. Reads frame.state and
// frame.env only.

const TEXT_HZ = 12;
const SHAKE_PX = 4; // peak HUD offset at env.shake = 1
const SHAKE_DEG = 0.12; // peak HUD roll at env.shake = 1
const SHAKE_EPSILON = 0.002;

function buildBanner(parent) {
  const banner = el('div', 'banner', parent);
  const phase = el('div', 'banner-phase', banner);
  const hint = el('div', 'banner-hint', banner);
  return { banner, phase, hint };
}

function buildGauges(parent) {
  const cluster = el('div', 'gauges', parent);
  return {
    lift: createThrottleGauge(cluster, LABELS.lift),
    main: createThrottleGauge(cluster, LABELS.main),
    pitch: createPitchGauge(cluster, LABELS.pitch),
  };
}

// Smooth pseudo-random tremble from a few incommensurate sines.
function shakeTransform(shake, time) {
  const x = (Math.sin(time * 37.1) + Math.sin(time * 23.3 + 1.7)) * 0.5;
  const y = (Math.sin(time * 41.7 + 0.6) + Math.sin(time * 19.9 + 2.9)) * 0.5;
  const r = Math.sin(time * 13.3 + 0.4);
  const k = shake * shake;
  return `translate(${(x * SHAKE_PX * k).toFixed(2)}px, ${(y * SHAKE_PX * k).toFixed(2)}px) rotate(${(r * SHAKE_DEG * k).toFixed(3)}deg)`;
}

export function createHud(ctx) {
  const root = ctx.root;
  root.classList.add('hud');
  const deck = el('div', 'deck', root); // everything that trembles with the hull
  const banner = buildBanner(deck);
  const instruments = createInstruments(deck);
  const strip = createProgressStrip(deck);
  const gauges = buildGauges(deck);
  const cards = createCards(root);

  let textClock = Infinity; // forces a text refresh on the first frame
  let shaking = false;

  function refreshText(frame) {
    const s = frame.state;
    instruments.refresh(s, frame);
    gauges.lift.refreshText(s.liftCmd, s.liftThrottle);
    gauges.main.refreshText(s.mainCmd, s.mainThrottle);
    gauges.pitch.refreshText(s.pitchCmd, s.pitch);
    setText(banner.phase, PHASE_NAMES[s.phase] ?? s.phase ?? '');
    const hint = hintFor(s);
    setText(banner.hint, HINTS[hint.key] ?? '');
    setClass(banner.hint, 'is-warn', hint.warn);
    setClass(banner.banner, 'is-orbit', s.phase === PHASE.ORBIT);
  }

  function applyShake(frame) {
    const shake = frame.env?.shake ?? 0;
    if (shake > SHAKE_EPSILON) {
      deck.style.transform = shakeTransform(Math.min(1, shake), frame.time);
      shaking = true;
    } else if (shaking) {
      deck.style.transform = '';
      shaking = false;
    }
  }

  return {
    update(frame) {
      const s = frame.state;
      if (!s) return;
      gauges.lift.moveMarks(s.liftCmd, s.liftThrottle);
      gauges.main.moveMarks(s.mainCmd, s.mainThrottle);
      gauges.pitch.moveMarks(s.pitchCmd, s.pitch);
      strip.update(s);
      applyShake(frame);
      cards.update(s, frame.dt);
      setClass(deck, 'is-dim', cards.titleOpen);

      textClock += frame.dt;
      if (textClock >= 1 / TEXT_HZ) {
        textClock = 0;
        refreshText(frame);
      }
    },
  };
}
