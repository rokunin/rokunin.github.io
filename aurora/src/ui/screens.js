// Full-screen pages: the title (which also unlocks audio with the first tap), the
// defeat report and the final report with the operator's grade.
function sheet(root, cls, inner) {
  const screen = document.createElement('div');
  screen.className = 'screen';
  screen.innerHTML = `<div class="sheet ${cls}">${inner}</div>`;
  root.append(screen);
  return screen;
}

function waitButton(screen, onGesture) {
  return new Promise((resolve) => {
    const btn = screen.querySelector('button');
    btn.focus({ preventScroll: true });
    const go = () => {
      onGesture?.();
      window.removeEventListener('keydown', key);
      screen.classList.remove('show');
      resolve();
    };
    const key = (e) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        go();
      }
    };
    btn.onclick = go;
    window.addEventListener('keydown', key);
  });
}

const statRows = (s) => `
  <table>
    <tr><td>Damage repaired</td><td>${s.fixed} of 4</td></tr>
    <tr><td>Jumps: clean / hard</td><td>${s.clean} / ${s.hard}</td></tr>
    <tr><td>Operator errors</td><td>${s.errors}</td></tr>
    <tr><td>Robots lost</td><td>${s.lost}</td></tr>
    <tr><td>Sortie time</td><td>${s.time}</td></tr>
  </table>`;

export function createScreens(root) {
  return {
    title({ touch, onGesture }) {
      const screen = sheet(root, '', `
        <h2>REMOTE REPAIR SYSTEM</h2>
        <h1>AURORA</h1>
        <h2>ORBITAL STATION · ALTITUDE 360 KM</h2>
        <p>Something hit the station. You come to alone in the control module: the hull is
        breached, the air is leaking out, and Earth is not answering. Send the repair robots out
        through the service hatch and guide them across the hull through the external cameras.</p>
        <p class="dim">${touch
          ? 'Nozzles: tap the diagram. Push: tap the bar. Repairs: use your finger on the console screen.'
          : 'Nozzles: Q W / A S. Push: SPACE. Repairs: use the mouse on the console screen.'}
        Three robots in the airlock. Best played with sound${touch ? '' : ' (M to mute)'}.</p>
        <p><button>POWER UP THE CONSOLE</button></p>`);
      screen.classList.add('show');
      return waitButton(screen, onGesture).then(() => screen.remove());
    },
    finale(stats) {
      const screen = sheet(root, '', `
        <h2>ALL DAMAGE REPAIRED · STATION NOMINAL</h2>
        <h1>AURORA</h1>
        <h2>GROUND CONTACT: AUTOMATED MESSAGE ONLY</h2>
        ${statRows(stats)}
        <div class="grade">OPERATOR GRADE: ${stats.grade}</div>
        <p><button>NEW SORTIE</button></p>`);
      screen.classList.add('show');
      return waitButton(screen).then(() => screen.remove());
    },
    defeat(stats) {
      const screen = sheet(root, 'alarm', `
        <h2>LINK TO THE LAST ROBOT LOST</h2>
        <h1>AURORA</h1>
        <h2>REPAIR RESOURCES EXHAUSTED · STATION IN DANGER</h2>
        ${statRows(stats)}
        <p><button>TRY AGAIN</button></p>`);
      screen.classList.add('show');
      return waitButton(screen).then(() => screen.remove());
    },
  };
}
