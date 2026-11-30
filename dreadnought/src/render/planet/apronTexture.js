import * as THREE from 'three';
import { SHIP } from '../../config.js';
import { TRENCH_X, halfBeamAt } from './launchStructures.js';
import { APRON, PADS, ROADS, ROAD_WIDTH, SITE_PLATE_HALF } from './siteLayout.js';

// Paints the site plate: apron concrete panels, flame trenches, scorch, hull outline and
// safety markings, roads and building pads. Transparent where bare ground shows through.

const SIZE = 2048;
const K = SIZE / (2 * SITE_PLATE_HALF); // pixels per metre
const px = (x) => (x + SITE_PLATE_HALF) * K;

// Deterministic jitter for panel tones.
function tone(i, j) {
  const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function rect(ctx, x0, z0, x1, z1, style) {
  ctx.fillStyle = style;
  ctx.fillRect(px(x0), px(z0), (x1 - x0) * K, (z1 - z0) * K);
}

function paintGroundWear(ctx) {
  const g = ctx.createRadialGradient(px(0), px(0), 600 * K, px(0), px(0), 2300 * K);
  g.addColorStop(0, 'rgba(128,116,96,0.55)');
  g.addColorStop(1, 'rgba(128,116,96,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
}

function paintRoads(ctx) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [width, style, dash] of [[ROAD_WIDTH, '#3a3937', []], [0.6, '#c9b25a', [6 * K, 8 * K]]]) {
    ctx.lineWidth = width * K;
    ctx.strokeStyle = style;
    ctx.setLineDash(dash);
    for (const road of ROADS) {
      ctx.beginPath();
      road.forEach(([x, z], i) => (i ? ctx.lineTo(px(x), px(z)) : ctx.moveTo(px(x), px(z))));
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  for (const p of Object.values(PADS)) rect(ctx, p.x - p.hx, p.z - p.hz, p.x + p.hx, p.z + p.hz, '#86837b');
}

function paintApron(ctx) {
  const { x0, x1, z0, z1 } = APRON;
  rect(ctx, x0, z0, x1, z1, '#8e8b83');
  const panel = 25;
  for (let i = 0; i < (x1 - x0) / panel; i++) {
    for (let j = 0; j < (z1 - z0) / panel; j++) {
      const t = tone(i, j);
      ctx.fillStyle = t > 0.5 ? `rgba(255,255,255,${(t - 0.5) * 0.12})` : `rgba(0,0,0,${(0.5 - t) * 0.16})`;
      ctx.fillRect(px(x0 + i * panel), px(z0 + j * panel), panel * K, panel * K);
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = x0; x <= x1; x += panel) { ctx.moveTo(px(x), px(z0)); ctx.lineTo(px(x), px(z1)); }
  for (let z = z0; z <= z1; z += panel) { ctx.moveTo(px(x0), px(z)); ctx.lineTo(px(x1), px(z)); }
  ctx.stroke();
}

function paintBlastScars(ctx) {
  // Soot fans behind the stern and under the hull.
  const fan = ctx.createRadialGradient(px(-900), px(0), 50 * K, px(-900), px(0), 520 * K);
  fan.addColorStop(0, 'rgba(20,18,16,0.85)');
  fan.addColorStop(1, 'rgba(20,18,16,0)');
  ctx.fillStyle = fan;
  ctx.fillRect(0, 0, SIZE, SIZE);
  rect(ctx, -1040, -330, -800, 330, '#24221f');
  for (const x of TRENCH_X) {
    const reach = halfBeamAt(x) * 0.62;
    const soot = ctx.createRadialGradient(px(x), px(0), 10 * K, px(x), px(0), reach * 1.3 * K);
    soot.addColorStop(0, 'rgba(25,22,20,0.6)');
    soot.addColorStop(1, 'rgba(25,22,20,0)');
    ctx.fillStyle = soot;
    ctx.fillRect(0, 0, SIZE, SIZE);
    rect(ctx, x - 20, -reach, x + 20, reach, '#151413');
    rect(ctx, x - 22, -reach, x - 20, reach, '#c8a02a');
    rect(ctx, x + 20, -reach, x + 22, reach, '#c8a02a');
  }
}

function paintMarkings(ctx) {
  // Hull outline and centre line.
  ctx.strokeStyle = 'rgba(235,235,225,0.85)';
  ctx.lineWidth = 2.5 * K;
  ctx.beginPath();
  const half = SHIP.length / 2;
  ctx.moveTo(px(-half), px(-SHIP.halfBeamStern));
  ctx.lineTo(px(half), px(-SHIP.halfBeamBow));
  ctx.lineTo(px(half), px(SHIP.halfBeamBow));
  ctx.lineTo(px(-half), px(SHIP.halfBeamStern));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#d6b23a';
  ctx.setLineDash([30 * K, 20 * K]);
  ctx.beginPath();
  ctx.moveTo(px(APRON.x0 + 20), px(0));
  ctx.lineTo(px(APRON.x1 - 20), px(0));
  ctx.stroke();
  ctx.setLineDash([]);
  // Hazard band around the apron edge.
  const { x0, x1, z0, z1 } = APRON;
  for (let x = x0; x < x1; x += 24) {
    rect(ctx, x, z0, x + 12, z0 + 6, '#c9a62c');
    rect(ctx, x, z1 - 6, x + 12, z1, '#c9a62c');
  }
  // Pad number beyond the bow.
  ctx.save();
  ctx.translate(px(1110), px(0));
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(240,240,232,0.9)';
  ctx.font = `bold ${Math.round(150 * K)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('01', 0, 0);
  ctx.restore();
}

// Fade the plate out before its square edge so roads melt into the terrain.
function fadeEdge(ctx) {
  const g = ctx.createRadialGradient(px(0), px(0), 2050 * K, px(0), px(0), 2380 * K);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.globalCompositeOperation = 'source-over';
}

export function createApronTexture(renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  paintGroundWear(ctx);
  paintRoads(ctx);
  paintApron(ctx);
  paintBlastScars(ctx);
  paintMarkings(ctx);
  fadeEdge(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.flipY = false; // canvas row 0 is z = -SITE_PLATE_HALF, matching the plate's UVs
  return texture;
}
