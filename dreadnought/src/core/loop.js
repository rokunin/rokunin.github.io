import { SIM } from '../config.js';

// Semi-fixed timestep: the simulation always advances in SIM.step slices so that
// the flight model is deterministic, while rendering runs once per animation frame.
export function createLoop({ simulate, render, getTimeScale = () => 1 }) {
  let last = 0;
  let accumulator = 0;
  let elapsed = 0;
  let running = false;

  function tick(nowMs) {
    if (!running) return;
    const now = nowMs / 1000;
    const dt = Math.min(now - last, SIM.maxFrameTime);
    last = now;
    elapsed += dt;
    accumulator += dt * getTimeScale();
    while (accumulator >= SIM.step) {
      simulate(SIM.step);
      accumulator -= SIM.step;
    }
    render(dt, elapsed);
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
