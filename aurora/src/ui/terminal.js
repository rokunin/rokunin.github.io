// The console's teletype: lines appear one character at a time behind a block cursor.
// print() resolves when the line has finished typing; the director awaits it.
const MAX_LINES = 9;

export function createTerminal(root, { clock, audio }) {
  const queue = [];
  let typing = null;

  function trim() {
    while (root.children.length > MAX_LINES) root.removeChild(root.firstChild);
  }

  function next() {
    if (typing || !queue.length) return;
    const job = queue.shift();
    const line = document.createElement('div');
    line.className = `line ${job.kind}`;
    const text = document.createElement('span');
    const cursor = document.createElement('span');
    cursor.className = 'cursor';
    line.append(text, cursor);
    root.append(line);
    trim();
    root.querySelectorAll('.cursor').forEach((c) => c !== cursor && c.remove());
    let shown = 0;
    typing = { job, text, cursor, shown, acc: 0 };
  }

  return {
    // kind: '' | 'alarm' | 'dim'. speed in characters per second (Infinity = instant).
    print(str, { kind = '', speed = 55 } = {}) {
      return new Promise((resolve) => {
        queue.push({ str, kind, speed, resolve });
        next();
      });
    },
    clear() {
      root.textContent = '';
      for (const job of queue) job.resolve();
      queue.length = 0;
      if (typing) typing.job.resolve();
      typing = null;
    },
    update() {
      if (!typing) return;
      const { job } = typing;
      typing.acc += clock.dt * job.speed;
      const n = Math.min(job.str.length, Math.floor(typing.acc));
      if (n > typing.shown) {
        typing.shown = n;
        typing.text.textContent = job.str.slice(0, n);
        if (job.str[n - 1] !== ' ') audio?.type();
      }
      if (n >= job.str.length) {
        job.resolve();
        typing = null;
        next();
      }
    },
  };
}
