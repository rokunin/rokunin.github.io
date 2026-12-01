import { RENDER } from '../config.js';

// What kind of device the game runs on, decided once at startup. A coarse primary pointer
// (a finger) means a phone or tablet: lighter render profile and touch-first hints.
const media = (query) => globalThis.matchMedia?.(query).matches ?? false;
const params = new URLSearchParams(location.search);

export const isTouchDevice = media('(pointer: coarse)');
const forced = params.get('quality');
export const quality = RENDER.quality[forced] ?? (isTouchDevice ? RENDER.quality.mobile : RENDER.quality.desktop);

// Debug switches from the URL: ?debug shows a free camera, ?fast skips the intro.
export const flags = {
  debug: params.has('debug'),
  fast: params.has('fast'),
  start: params.get('start'),
};

// Portrait layout puts the console below the camera feed instead of on the right.
export const isPortrait = () => window.innerHeight > window.innerWidth * 1.05;
