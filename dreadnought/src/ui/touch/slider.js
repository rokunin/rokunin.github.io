import { el, setText } from '../dom.js';

// A vertical touch slider that sets a target value. The thumb shows the value the player
// asked for; the fill shows what the ship actually does, so the lag of a heavy hull stays
// visible under the finger. Values are in the slider's own units (min..max). With `fill`
// the actual value is also drawn as a bar from the bottom (throttles, not pitch).

// A full-height layer moved down by (1 - unit) of the track; its child sits at its top edge.
function rider(track, cls) {
  const layer = el('div', `tslider-rider ${cls}`, track);
  el('i', '', layer);
  return layer;
}

function placeRider(layer, unit) {
  layer.style.transform = `translateY(${((1 - unit) * 100).toFixed(2)}%)`;
}

export function createSlider(parent, { label, min, max, ticks = [], format, fill: withFill = false }) {
  const root = el('div', 'tslider', parent);
  const track = el('div', 'tslider-track', root);
  const fill = withFill ? el('div', 'tslider-fill', track) : null;
  for (const t of ticks) {
    const tick = el('div', 'tslider-tick', track);
    tick.style.bottom = `${toUnit(t) * 100}%`;
  }
  const actualMark = rider(track, 'tslider-actual');
  const thumb = rider(track, 'tslider-thumb');
  const value = el('div', 'tslider-value', root);
  el('div', 'tslider-label', root, label);

  let pointerId = null;
  let onChange = () => {};

  function toUnit(v) {
    return Math.min(1, Math.max(0, (v - min) / (max - min)));
  }

  function valueAt(clientY) {
    const rect = track.getBoundingClientRect();
    const unit = 1 - (clientY - rect.top) / rect.height;
    return min + Math.min(1, Math.max(0, unit)) * (max - min);
  }

  track.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pointerId = e.pointerId;
    track.setPointerCapture?.(e.pointerId);
    onChange(valueAt(e.clientY));
  });
  track.addEventListener('pointermove', (e) => {
    if (e.pointerId === pointerId) onChange(valueAt(e.clientY));
  });
  const release = (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    track.releasePointerCapture?.(e.pointerId);
  };
  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);

  return {
    get dragging() {
      return pointerId !== null;
    },
    // Called with the new target value whenever the finger moves on the track.
    onChange(fn) {
      onChange = fn;
    },
    show(target, actual) {
      placeRider(thumb, toUnit(target));
      placeRider(actualMark, toUnit(actual));
      if (fill) fill.style.transform = `scaleY(${toUnit(actual).toFixed(4)})`;
      setText(value, format(actual));
    },
  };
}
