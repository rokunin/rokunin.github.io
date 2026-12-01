import { GAME } from '../config.js';
import { formatClock } from '../core/math.js';

// Per-sortie bookkeeping: robots in reserve, repairs done, the operator's record.
export function createSession() {
  const s = {
    robotIndex: 0,
    lost: 0,
    fixed: 0,
    clean: 0,
    hard: 0,
    errors: 0,
    started: 0,
    damage: ['', '', '', ''],
    get robotName() {
      return GAME.names[s.robotIndex];
    },
    get robotDecal() {
      return GAME.decals[s.robotIndex];
    },
    get robotsLeft() {
      return GAME.robots - s.lost;
    },
    robotList() {
      return GAME.names.map((name, i) => ({
        name,
        state: i < s.lost ? 'lost' : i === s.robotIndex ? 'on active' : '',
      }));
    },
    reset(time) {
      Object.assign(s, { robotIndex: 0, lost: 0, fixed: 0, clean: 0, hard: 0, errors: 0, started: time, damage: ['', '', '', ''] });
    },
    // Five-point school grade for the final report.
    report(time) {
      let grade = '3 (SATISFACTORY)';
      if (s.lost === 0 && s.errors <= 2 && s.hard <= 1) grade = '5 (EXCELLENT)';
      else if (s.lost <= 1 && s.errors <= 5) grade = '4 (GOOD)';
      return { fixed: s.fixed, clean: s.clean, hard: s.hard, errors: s.errors, lost: s.lost, time: formatClock(time - s.started), grade };
    },
  };
  return s;
}
