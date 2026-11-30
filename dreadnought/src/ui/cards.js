import { PHASE } from '../config.js';
import { isTouchDevice } from '../core/device.js';
import { el, setClass, setText } from './dom.js';
import { formatApoapsis, formatClock, formatPeriapsis, joinValue } from './format.js';
import { CARDS, CONTROLS, KEY_REMINDER, LABELS, TITLE, TOUCH_CONTROLS } from './strings.js';

// Full-screen moments: the title card (until the first key press), the controls overlay
// (while H is held), the "stable orbit" card and the crash card. Visibility is driven by
// classes; the fades themselves live in hud.css.

const ORBIT_CARD_SECONDS = 9; // how long the orbit card stays before it fades
const HELP_KEY = 'KeyH';

function buildControlList(parent, entries = CONTROLS) {
  const list = el('dl', 'controls', parent);
  for (const [keys, action] of entries) {
    el('dt', '', list, keys);
    el('dd', '', list, action);
  }
  return list;
}

function buildTitle(parent) {
  const card = el('div', 'card card-title is-on', parent);
  el('div', 'card-kicker', card, TITLE.subtitle);
  el('h1', 'card-name', card, TITLE.name);
  el('div', 'card-rule', card);
  buildControlList(card, isTouchDevice ? TOUCH_CONTROLS : CONTROLS);
  el('div', 'card-prompt', card, isTouchDevice ? TITLE.touchPrompt : TITLE.prompt);
  return card;
}

function buildHelp(parent) {
  const help = el('div', 'card card-help', parent);
  buildControlList(help);
  return help;
}

function buildMomentCard(parent, cls, kicker, title) {
  const card = el('div', `card card-moment ${cls}`, parent);
  el('div', 'card-kicker', card, kicker);
  el('div', 'card-big', card, title);
  el('div', 'card-rule', card);
  const detail = el('div', 'card-detail', card);
  return { card, detail };
}

export function createCards(parent) {
  const title = buildTitle(parent);
  const help = buildHelp(parent);
  const reminder = el('div', 'key-reminder', parent, KEY_REMINDER);
  const orbit = buildMomentCard(parent, 'card-orbit', CARDS.orbitKicker, CARDS.orbitTitle);
  const crash = buildMomentCard(parent, 'card-crash', CARDS.crashKicker, CARDS.crashTitle);
  setText(crash.detail, CARDS.crashDetail);

  let titleOpen = true;
  let helpHeld = false;
  let lastPhase = null;
  let orbitTimer = 0;

  function dismissTitle() {
    if (!titleOpen) return;
    titleOpen = false;
    setClass(title, 'is-on', false);
  }

  window.addEventListener('keydown', (e) => {
    dismissTitle();
    if (e.code === HELP_KEY) helpHeld = true;
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === HELP_KEY) helpHeld = false;
  });
  window.addEventListener('blur', () => (helpHeld = false));
  window.addEventListener('pointerdown', dismissTitle);

  function onPhaseChange(state) {
    if (state.phase === PHASE.ORBIT) {
      orbitTimer = ORBIT_CARD_SECONDS;
      const apo = joinValue(formatApoapsis(state.apoapsis));
      const peri = joinValue(formatPeriapsis(state.periapsis));
      setText(orbit.detail, CARDS.orbitDetail(apo, peri, `${LABELS.time}${formatClock(state.t)}`));
    } else {
      orbitTimer = 0;
    }
  }

  return {
    get titleOpen() {
      return titleOpen;
    },
    update(state, dt) {
      if (state.phase !== lastPhase) {
        if (lastPhase !== null) onPhaseChange(state);
        lastPhase = state.phase;
      }
      orbitTimer = Math.max(0, orbitTimer - dt);
      setClass(orbit.card, 'is-on', orbitTimer > 0);
      setClass(crash.card, 'is-on', state.phase === PHASE.CRASHED);
      setClass(help, 'is-on', helpHeld && !titleOpen);
      setClass(reminder, 'is-on', !titleOpen && !helpHeld);
    },
  };
}
