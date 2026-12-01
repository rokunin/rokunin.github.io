// Keyboard routing. Mini-games subscribe while they are active; a key reaches every
// current subscriber. Pointer input is handled by each canvas directly.
export function createInput() {
  const listeners = new Set();
  const held = new Set();

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const code = e.code;
    held.add(code);
    let used = false;
    for (const fn of [...listeners]) used = fn(code, true) || used;
    if (used || code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    held.delete(e.code);
    for (const fn of [...listeners]) fn(e.code, false);
  });
  window.addEventListener('blur', () => held.clear());

  return {
    isHeld: (code) => held.has(code),
    // fn(code, isDown) → return true when the key was consumed. Returns an unsubscribe.
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
