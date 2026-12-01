// External surveillance cameras. `pos` is the lens, `anchor` the hull point the bracket
// grows from (none for the distant camera on the transport ship). `fov` is the zoom range
// in degrees; `idle` is where the camera looks before it has anything to follow.
export const CAMERAS = {
  KN01: { id: 'КН-01', place: 'ШЛЮЗОВОЙ ОТСЕК', pos: [-16.15, 2.05, 1.75], anchor: [-16.15, 0.6, 0.9], idle: [-13.8, 1.1, 0], fov: [16, 52] },
  KN02: { id: 'КН-02', place: 'БАЗОВЫЙ БЛОК · ОТСЕК 3', pos: [-3.3, 3.05, -1.9], anchor: [-3.3, 1.6, -1.1], idle: [-7.5, 1.45, 0], fov: [14, 52] },
  KN03: { id: 'КН-03', place: 'ФЕРМА СБ-2', pos: [2.55, 1.85, 2.35], anchor: [2.2, 1.45, 1.5], idle: [1.3, 0.3, 6.5], fov: [14, 56] },
  KN04: { id: 'КН-04', place: 'РАДИАТОР · АНТЕННА ОНА', pos: [4.4, 2.75, 3.6], anchor: [4.4, 1.85, 1.0], idle: [7.0, 1.4, 3.0], fov: [14, 60] },
  KN05: { id: 'КН-05', place: 'БОЕВОЙ МОДУЛЬ БО-2', pos: [11.25, 3.15, -1.8], anchor: [11.25, 1.7, -1.0], idle: [15.5, 2.0, 0], fov: [14, 54] },
  KN06: { id: 'КН-06', place: 'ТК «СОЮЗ-Т» · ДАЛЬНИЙ ОБЗОР', pos: [-25, 11, 33], anchor: null, idle: [2.5, -0.5, 3], fov: [26, 42], distant: true },
};
