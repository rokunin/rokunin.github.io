// requestAnimationFrame loop with a clamped frame time so a background tab or a long
// shader compile never produces a huge simulation step.
export function createLoop(frame, maxDt = 1 / 20) {
  let last = 0;
  let running = false;

  function tick(nowMs) {
    if (!running) return;
    const now = nowMs / 1000;
    const dt = Math.min(Math.max(now - last, 0), maxDt);
    last = now;
    frame(dt);
    requestAnimationFrame(tick);
  }

  return {
    start() {
      running = true;
      last = performance.now() / 1000;
      requestAnimationFrame(tick);
    },
    stop() {
      running = false;
    },
  };
}
