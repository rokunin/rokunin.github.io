// Every user-facing string of the HUD. Player language is Russian; instrument labels are
// short technical abbreviations.

export const TITLE = {
  name: 'DREADNOUGHT ASCENT',
  subtitle: 'Подъём линкора длиной 1,6 км со стартовой люльки на устойчивую орбиту',
  prompt: 'Нажмите любую клавишу',
  touchPrompt: 'Коснитесь экрана',
};

// Control list shown on the title card and while H is held (mirrors the README table).
export const CONTROLS = [
  ['R / F', 'подъёмные двигатели: больше / меньше (или держать Пробел)'],
  ['W / S', 'маршевые двигатели: больше / меньше'],
  ['↑ / ↓', 'тангаж: нос вверх / вниз (или E / Q)'],
  ['X', 'все двигатели: стоп'],
  ['C, 1–4', 'камера: следующая / сопровождение, земля, корма, мостик'],
  ['Мышь', 'вращение и приближение камеры сопровождения'],
  ['T', 'ускорение времени ×1 / ×2 / ×4'],
  ['Backspace', 'начать заново на стартовой площадке'],
  ['M', 'звук вкл / выкл'],
  ['H', 'держать: показать управление'],
];

// Control list for phones and tablets, shown on the title card instead of the keys.
export const TOUCH_CONTROLS = [
  ['ПОД', 'левый ползунок: подъёмные двигатели'],
  ['МАРШ', 'второй ползунок: маршевые двигатели'],
  ['ТАНГ', 'правый ползунок: тангаж носа'],
  ['СТОП', 'заглушить все двигатели'],
  ['КАМ', 'следующая камера'],
  ['×1', 'ускорение времени ×1 / ×2 / ×4'],
  ['Палец', 'вращать камеру, двумя пальцами — приближать'],
];

// Labels of the on-screen controls.
export const TOUCH = {
  lift: 'ПОД',
  main: 'МАРШ',
  pitch: 'ТАНГ',
  cut: 'СТОП',
  camera: 'КАМ',
  restart: 'ЗАНОВО',
  fullscreen: 'ЭКРАН',
  rotate: 'Поверните устройство горизонтально',
};

export const KEY_REMINDER = 'H — управление';

export const LABELS = {
  altitude: 'ВЫС',
  speed: 'СКР',
  vSpeed: 'ВЕРТ',
  hSpeed: 'ГОР',
  gLoad: 'ПЕРЕГР',
  q: 'СКН',
  density: 'ПЛОТН',
  apoapsis: 'АПО',
  periapsis: 'ПЕРИ',
  time: 'T+',
  warp: 'ВРЕМЯ',
  camera: 'КАМ',
  lift: 'ПОД',
  main: 'МАРШ',
  pitch: 'ТАНГ',
  orbitGroup: 'ОРБИТА',
  flightGroup: 'ПОЛЁТ',
  airGroup: 'СРЕДА',
};

export const UNITS = {
  m: 'м',
  km: 'км',
  mps: 'м/с',
  kmps: 'км/с',
  g: 'g',
  pa: 'Па',
  kpa: 'кПа',
  density: 'кг/м³',
  deg: '°',
};

// Special readouts for values that are not ordinary numbers.
export const SPECIAL = {
  escape: 'УХОД', // apoapsis is Infinity: hyperbolic trajectory
  suborbital: 'СУБОРБ', // periapsis lies below the surface
  none: '—',
  safeMark: 'УСТ', // periapsis above the safe altitude
};

export const CAMERA_NAMES = {
  chase: 'СОПРОВОЖДЕНИЕ',
  ground: 'ЗЕМЛЯ',
  stern: 'КОРМА',
  bridge: 'МОСТИК',
};

export const PHASE_NAMES = {
  PRELAUNCH: 'ПРЕДСТАРТ',
  IGNITION: 'ЗАЖИГАНИЕ',
  LIFTOFF: 'ОТРЫВ',
  ASCENT: 'ВЫВЕДЕНИЕ',
  SPACE: 'КОСМОС',
  ORBIT: 'ОРБИТА',
  CRASHED: 'КАТАСТРОФА',
};

// Labels on the ascent progress strip, bottom to top.
export const STRIP = {
  ground: 'ПОВ',
  cloud: 'ОБЛ',
  edge: 'АТМ',
  orbit: 'ОРБ',
  apo: 'А',
  peri: 'П',
};

// One-line contextual hints, keyed by ui/hints.js.
export const HINTS = {
  prelaunch: 'Удерживайте R, чтобы раскрутить подъёмные двигатели',
  prelaunchSpool: 'Двигатели раскручиваются — держите R до полной тяги',
  ignition: 'Тяга нарастает. Ждите отрыва от люльки',
  liftoffClimb: 'Корабль оторвался. Набирайте высоту на подъёмных двигателях',
  liftoffPitch: 'Поднимите нос на 20–30° (↑)',
  liftoffMain: 'Включите маршевые двигатели (W)',
  liftoffGo: 'Хорошо. Держите нос и набирайте скорость',
  ascentBuild: 'Набирайте горизонтальную скорость: апоцентр должен подняться выше 60 км',
  ascentPitchDown: 'Опускайте нос к горизонту, чтобы разгоняться, а не только набирать высоту',
  ascentCut: 'Апоцентр достаточен. Выключите двигатели (X)',
  ascentCoast: 'Двигатели выключены. Летите по инерции до верхней точки (T — ускорить время)',
  spaceCoast: 'Ждите апоцентра. Ближе к вершине выровняйте нос по горизонту (↓)',
  spaceLevel: 'Выровняйте нос по горизонту (↓) перед довыведением',
  spaceBurn: 'Жгите маршевые (W), пока перицентр не поднимется выше 50 км',
  orbit: 'Устойчивая орбита. Выключите двигатели (X)',
  orbitIdle: 'Устойчивая орбита достигнута. Backspace — новый полёт',
  crashed: 'Корабль потерян. Backspace — начать заново',
  warnSinking: 'ВНИМАНИЕ: корабль проседает к земле — добавьте подъёмную тягу (R)',
  warnFalling: 'ВНИМАНИЕ: апоцентр в атмосфере — корабль падает, нужна тяга (W)',
  warnEscape: 'ВНИМАНИЕ: траектория ухода — выключите двигатели (X)',
};

export const CARDS = {
  orbitKicker: 'STABLE ORBIT',
  orbitTitle: 'Орбита устойчива',
  orbitDetail: (apo, peri, time) => `АПО ${apo} · ПЕРИ ${peri} · ${time}`,
  crashKicker: 'SIGNAL LOST',
  crashTitle: 'Корабль потерян',
  crashDetail: 'Backspace — начать заново на стартовой площадке',
};
