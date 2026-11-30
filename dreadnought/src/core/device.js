import { RENDER } from '../config.js';

// What kind of device the game runs on, decided once at startup. A coarse primary pointer
// (a finger) means a phone or tablet: on-screen controls and the lighter render profile.
const media = (query) => globalThis.matchMedia?.(query).matches ?? false;

export const isTouchDevice = media('(pointer: coarse)');

export const quality = isTouchDevice ? RENDER.quality.mobile : RENDER.quality.desktop;
