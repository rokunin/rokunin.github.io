// Mouse drag and wheel on the canvas, accumulated between frames. The rig reads the
// totals once per frame and hands them to the active camera mode.

const LINE_HEIGHT_PX = 33; // wheel deltas reported in lines are converted to pixels
const PAGE_HEIGHT_PX = 600;

export function createPointerOrbit(canvas) {
  const totals = { dx: 0, dy: 0, wheel: 0 };
  let dragging = false;
  let pointerId = -1;
  let lastX = 0;
  let lastY = 0;

  function onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragging = true;
    pointerId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    if (!dragging || e.pointerId !== pointerId) return;
    totals.dx += e.clientX - lastX;
    totals.dy += e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
  }

  function onPointerUp(e) {
    if (e.pointerId !== pointerId) return;
    dragging = false;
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
