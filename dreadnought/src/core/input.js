// Keyboard → flight intents. The sim never sees key codes, only this controls object.
// Held keys become axes in {-1, 0, 1}; one-shot keys become queued actions.

const AXES = {
  main: { plus: ['KeyW'], minus: ['KeyS'] },
  lift: { plus: ['KeyR', 'Space'], minus: ['KeyF'] },
  pitch: { plus: ['ArrowUp', 'KeyE'], minus: ['ArrowDown', 'KeyQ'] },
};

const ACTIONS = {
  KeyC: 'camera:next',
  Digit1: 'camera:chase',
  Digit2: 'camera:ground',
  Digit3: 'camera:stern',
  Digit4: 'camera:bridge',
  KeyT: 'warp:next',
  KeyX: 'throttle:cut',
  Backspace: 'restart',
};

export function createInput(target = window) {
  const held = new Set();
  const queue = [];
  const controls = { main: 0, lift: 0, pitch: 0, cutAll: false, fullAll: false };

  const axis = ({ plus, minus }) =>
    (plus.some((c) => held.has(c)) ? 1 : 0) - (minus.some((c) => held.has(c)) ? 1 : 0);

  function refresh() {
    for (const name of Object.keys(AXES)) controls[name] = axis(AXES[name]);
  }

  function onKeyDown(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const isAxisKey = Object.values(AXES).some((a) => [...a.plus, ...a.minus].includes(e.code));
    if (isAxisKey || ACTIONS[e.code]) e.preventDefault();
    if (e.repeat) return;
    held.add(e.code);
    if (ACTIONS[e.code]) queue.push(ACTIONS[e.code]);
    refresh();
  }

  function onKeyUp(e) {
    held.delete(e.code);
    refresh();
  }

  function onBlur() {
    held.clear();
    refresh();
  }

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', onBlur);

  return {
    controls,
    // Queues a one-shot action from another source (on-screen buttons).
    push(action) {
      queue.push(action);
    },
    // Returns and clears the one-shot actions pressed since the last call.
    drainActions() {
      return queue.splice(0, queue.length);
    },
    dispose() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', onBlur);
    },
  };
}
