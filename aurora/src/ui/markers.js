import * as THREE from 'three';
import { PALETTE } from '../config.js';
import { brackets, circle, fitCanvas, glow, label } from './draw.js';

// Augmented-reality marks drawn over the camera picture: a bracket that follows the robot,
// the jump target reticle with its dotted trajectory, and the blinking damage outline.
const v = new THREE.Vector3();

export function createMarkers(canvas, camera) {
  const state = { robot: null, robotLabel: '', target: null, path: null, damage: null, alarm: false };
  let time = 0;

  function project(p) {
    v.copy(p).project(camera);
    return { x: v.x, y: v.y, behind: v.z > 1 };
  }

  return {
    state,
    set(patch) {
      Object.assign(state, patch);
    },
    clear() {
      Object.assign(state, { robot: null, target: null, path: null, damage: null });
    },
    update(dt) {
      time += dt;
      const { g, w, h } = fitCanvas(canvas);
      g.clearRect(0, 0, w, h);
      const sx = (p) => ((p.x + 1) / 2) * w;
      const sy = (p) => ((1 - p.y) / 2) * h;
      const scale = (point, radius) => {
        const d = point.distanceTo(camera.position);
        return (radius / (d * Math.tan((camera.fov * Math.PI) / 360))) * (h / 2);
      };
      g.lineWidth = 1.5;

      if (state.path) {
        const pts = state.path.map(project);
        glow(g, PALETTE.amber, 6);
        g.setLineDash([4, 6]);
        g.lineDashOffset = -time * 30;
        g.beginPath();
        pts.forEach((p, i) => (i ? g.lineTo(sx(p), sy(p)) : g.moveTo(sx(p), sy(p))));
        g.stroke();
        g.setLineDash([]);
      }

      if (state.target) {
        const p = project(state.target.p);
        if (!p.behind) {
          const r = Math.max(10, scale(state.target.p, 0.22));
          const x = sx(p);
          const y = sy(p);
          glow(g, PALETTE.amber, 8);
          circle(g, x, y, r);
          g.beginPath();
          for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
            g.moveTo(x + Math.cos(a + time) * r * 0.6, y + Math.sin(a + time) * r * 0.6);
            g.lineTo(x + Math.cos(a + time) * r * 1.25, y + Math.sin(a + time) * r * 1.25);
          }
          g.stroke();
          label(g, state.target.label ?? 'ТОЧКА ПРИЗЕМЛЕНИЯ', x + r + 8, y - r * 0.6, { size: 11 });
          if (state.target.distance) label(g, state.target.distance, x + r + 8, y - r * 0.6 + 14, { size: 11, color: PALETTE.amberDim });
        }
      }

      if (state.damage) {
        const p = project(state.damage.p);
        if (!p.behind) {
          const r = Math.max(14, scale(state.damage.p, state.damage.radius ?? 0.3));
          const x = sx(p);
          const y = sy(p);
          const on = time % 0.9 < 0.6;
          const color = state.damage.fixed ? PALETTE.amber : PALETTE.alarm;
          glow(g, color, 10);
          if (on || state.damage.fixed) {
            g.beginPath();
            g.moveTo(x, y - r);
            g.lineTo(x + r, y);
            g.lineTo(x, y + r);
            g.lineTo(x - r, y);
            g.closePath();
            g.stroke();
          }
          label(g, state.damage.label, x + r + 8, y, { size: 11, color });
        }
      }

      if (state.robot) {
        const { center, radius } = state.robot.bounds();
        const p = project(center);
        if (!p.behind) {
          const r = Math.max(14, scale(center, radius));
          const x = sx(p);
          const y = sy(p);
          const color = state.alarm ? PALETTE.alarm : PALETTE.amber;
          glow(g, color, 8);
          brackets(g, x - r, y - r, r * 2, r * 2, Math.min(14, r * 0.5));
          label(g, state.robotLabel, x - r, y - r - 10, { size: 11, color });
          if (state.robotNote) label(g, state.robotNote, x - r, y + r + 12, { size: 10, color: state.alarm ? PALETTE.alarm : PALETTE.amberDim });
        }
      }
    },
  };
}
