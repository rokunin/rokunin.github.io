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
    <tr><td>Устранено повреждений</td><td>${s.fixed} из 4</td></tr>
    <tr><td>Прыжков: чистых / жёстких</td><td>${s.clean} / ${s.hard}</td></tr>
    <tr><td>Ошибок оператора</td><td>${s.errors}</td></tr>
    <tr><td>Потеряно роботов</td><td>${s.lost}</td></tr>
    <tr><td>Время вылазки</td><td>${s.time}</td></tr>
  </table>`;

export function createScreens(root) {
  return {
    title({ touch, onGesture }) {
      const screen = sheet(root, '', `
        <h2>СИСТЕМА ДИСТАНЦИОННОГО РЕМОНТА</h2>
        <h1>АВРОРА</h1>
        <h2>ОРБИТАЛЬНАЯ СТАНЦИЯ · ВЫСОТА 360 КМ</h2>
        <p>Станция получила повреждения. Экипаж в спускаемом аппарате. Выпустите ремонтных роботов
        на внешнюю поверхность и ведите их по камерам наружного наблюдения.</p>
        <p class="dim">${touch
          ? 'Сопла — касание схемы. Толчок — касание шкалы. Ремонт — пальцем на экране пульта.'
          : 'Сопла — Q W / A S. Толчок — ПРОБЕЛ. Ремонт — мышью на экране пульта.'}
        Запас: 3 робота. Лучше играть со звуком${touch ? '' : ' (M — выключить)'}.</p>
        <p><button>ВКЛЮЧИТЬ ПУЛЬТ</button></p>`);
      screen.classList.add('show');
      return waitButton(screen, onGesture).then(() => screen.remove());
    },
    finale(stats) {
      const screen = sheet(root, '', `
        <h2>ВСЕ ПОВРЕЖДЕНИЯ УСТРАНЕНЫ</h2>
        <h1>АВРОРА</h1>
        <h2>ГЕРМЕТИЧНОСТЬ ВОССТАНОВЛЕНА · СТАНЦИЯ В НОРМЕ</h2>
        ${statRows(stats)}
        <div class="grade">ОЦЕНКА ОПЕРАТОРА: ${stats.grade}</div>
        <p><button>НОВАЯ ВЫЛАЗКА</button></p>`);
      screen.classList.add('show');
      return waitButton(screen).then(() => screen.remove());
    },
    defeat(stats) {
      const screen = sheet(root, 'alarm', `
        <h2>СВЯЗЬ С ПОСЛЕДНИМ РОБОТОМ ПОТЕРЯНА</h2>
        <h1>АВРОРА</h1>
        <h2>РЕМОНТНЫЙ РЕСУРС ИСЧЕРПАН · СТАНЦИЯ ПОД УГРОЗОЙ</h2>
        ${statRows(stats)}
        <p><button>ПОВТОРИТЬ ВЫЛАЗКУ</button></p>`);
      screen.classList.add('show');
      return waitButton(screen).then(() => screen.remove());
    },
  };
}
