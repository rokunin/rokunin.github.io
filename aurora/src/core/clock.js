// Game clock with awaitable helpers. Everything scripted (the director, robot motions,
// camera switches) waits on this clock, so changing `scale` fast-forwards the whole show.
export function createClock() {
  const waiters = new Set();
  const tickers = new Set();
  const clock = {
    time: 0,
    dt: 0,
    scale: 1,

    update(realDt) {
      const dt = realDt * clock.scale;
      clock.dt = dt;
      clock.time += dt;
      for (const t of [...tickers]) {
        if (t(dt) === false) tickers.delete(t);
      }
      for (const w of [...waiters]) {
        if (w.check()) {
          waiters.delete(w);
          w.resolve();
        }
      }
    },

    // Resolves once `seconds` of game time have passed.
    wait(seconds) {
      const end = clock.time + seconds;
      return clock.until(() => clock.time >= end);
    },

    // Resolves on the first frame where `predicate()` is true.
    until(predicate) {
      return new Promise((resolve) => waiters.add({ check: predicate, resolve }));
    },

    // Calls fn(t, dt) every frame with t going 0 → 1 over `seconds`; resolves at the end.
    tween(seconds, fn) {
      return new Promise((resolve) => {
        let elapsed = 0;
        fn(0, 0);
        tickers.add((dt) => {
          elapsed += dt;
          const t = Math.min(1, elapsed / seconds);
          fn(t, dt);
          if (t >= 1) {
            resolve();
            return false;
          }
          return true;
        });
      });
    },

    // Runs fn(dt) every frame until it returns false or the returned stop() is called.
    every(fn) {
      const ticker = (dt) => fn(dt);
      tickers.add(ticker);
      return () => tickers.delete(ticker);
    },

    clear() {
      waiters.clear();
      tickers.clear();
    },
  };
  return clock;
}
