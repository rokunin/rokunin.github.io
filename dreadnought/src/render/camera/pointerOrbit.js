// Mouse or one-finger drag and wheel or two-finger pinch on the canvas, accumulated
// between frames. The rig reads the totals once per frame and hands them to the active
// camera mode. A pinch is reported as wheel pixels so every mode zooms the same way.

const LINE_HEIGHT_PX = 33; // wheel deltas reported in lines are converted to pixels
const PAGE_HEIGHT_PX = 600;
const PINCH_TO_WHEEL = 3; // wheel pixels per pixel of change in finger spread

export function createPointerOrbit(canvas) {
  const totals = { dx: 0, dy: 0, wheel: 0 };
  const pointers = new Map(); // pointerId -> { x, y }
  let lastSpread = 0;

  function spread() {
    const [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) lastSpread = spread();
    canvas.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (pointers.size === 1) {
      totals.dx += e.clientX - p.x;
      totals.dy += e.clientY - p.y;
    }
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 2) {
      const now = spread();
      totals.wheel -= (now - lastSpread) * PINCH_TO_WHEEL;
      lastSpread = now;
    }
  }

  function onPointerUp(e) {
    if (!pointers.delete(e.pointerId)) return;
    canvas.releasePointerCapture?.(e.pointerId);
  }

  function onWheel(e) {
    e.preventDefault();
    const scale = e.deltaMode === 1 ? LINE_HEIGHT_PX : e.deltaMode === 2 ? PAGE_HEIGHT_PX : 1;
    totals.wheel += e.deltaY * scale;
  }

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  return {
    totals,
    // Zeroes the accumulated deltas once the frame has consumed them.
    clear() {
      totals.dx = 0;
      totals.dy = 0;
      totals.wheel = 0;
    },
    dispose() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
    },
  };
}
