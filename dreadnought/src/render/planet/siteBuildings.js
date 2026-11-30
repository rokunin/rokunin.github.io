import { COLOURS, LAMP } from './meshParts.js';
import { PADS, ROADS } from './siteLayout.js';

// Support buildings around the apron: tank farm, assembly hall, hangars, control centre,
// scattered sheds, and street lamps. Every facade gets rows of lit windows for scale.

const STREET_LAMP_SPACING = 48;
const STREET_LAMP_HEIGHT = 13;

// Deterministic pseudo-random sequence so the site is identical on every load.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Window rows on the four facades of a box centred on (x, z).
function addWindows(parts, [sx, sy, sz], [x, base, z], rand, spacing = 9) {
  const faces = [
    { len: sx, off: sz / 2 + 0.3, axis: 'x', sign: 1 },
    { len: sx, off: sz / 2 + 0.3, axis: 'x', sign: -1 },
    { len: sz, off: sx / 2 + 0.3, axis: 'z', sign: 1 },
    { len: sz, off: sx / 2 + 0.3, axis: 'z', sign: -1 },
  ];
  for (const face of faces) {
    const cols = Math.max(1, Math.floor(face.len / spacing) - 1);
    const rows = Math.max(1, Math.floor((sy - 4) / 7));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rand() < 0.45) continue; // not every window is lit
        const along = (c - (cols - 1) / 2) * spacing;
        const y = base + 4 + r * 7;
        const pos = face.axis === 'x'
          ? [x + along, y, z + face.sign * face.off]
          : [x + face.sign * face.off, y, z + along];
        const size = face.axis === 'x' ? [3.2, 1.8, 0.3] : [0.3, 1.8, 3.2];
        parts.lamp(pos, size, rand() < 0.8 ? LAMP.warm : LAMP.cool);
      }
    }
  }
}

function building(parts, size, at, colour, rand) {
  parts.box(size, at, colour);
  parts.box([size[0] * 0.3, 4, size[2] * 0.3], [at[0], at[1] + size[1], at[2]], COLOURS.steel);
  addWindows(parts, size, at, rand);
}

function addTankFarm(parts) {
  const { x, z } = PADS.tankFarm;
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const cx = x + i * 48;
      const cz = z + j * 48;
      parts.cylinder(17, 28, [cx, 0, cz], COLOURS.tank, 16);
      parts.cylinder(17.5, 1.5, [cx, 28, cz], COLOURS.steel, 16);
      parts.lamp([cx, 30.5, cz], [1, 1, 1], LAMP.red);
    }
  }
  const s = PADS.spheres;
  for (let i = 0; i < 3; i++) {
    const cx = s.x + (i - 1) * 50;
    for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) parts.box([2, 14, 2], [cx + dx, 0, s.z + dz], COLOURS.steel);
    parts.sphere(16, [cx, 28, s.z], COLOURS.tank);
  }
  // Propellant lines run to the apron.
  parts.beam([x + 150, 3, z - 60], [-1350, 3, 700], 2.4, COLOURS.steel);
  parts.beam([x + 150, 6, z - 50], [-1350, 6, 690], 1.6, COLOURS.white);
}

function addAssemblyHall(parts, rand) {
  const { x, z } = PADS.assembly;
  parts.box([170, 165, 130], [x, 0, z], COLOURS.paleConcrete);
  parts.box([171, 14, 131], [x, 120, z], COLOURS.signalRed);
  parts.box([90, 140, 2], [x, 0, z + 65.5], COLOURS.wall); // the great door
  parts.box([230, 40, 70], [x + 10, 0, z - 105], COLOURS.wall);
  addWindows(parts, [230, 40, 70], [x + 10, 0, z - 105], rand);
  for (let r = 0; r < 18; r++) {
    parts.lamp([x - 86, 10 + r * 8.5, z + (r % 2 ? 30 : -30)], [0.3, 1.8, 3.2], LAMP.warm);
  }
  parts.lamp([x, 166.5, z], [3, 3, 3], LAMP.red);
}

function addHangars(parts, rand) {
  const { x, z } = PADS.hangars;
  for (let i = -1; i <= 1; i++) {
    const cx = x + i * 165;
    parts.box([130, 30, 90], [cx, 0, z], COLOURS.wall);
    parts.vault(130, 45, [cx, 30, z], COLOURS.roof);
    parts.box([100, 26, 1.5], [cx, 0, z + 45.5], COLOURS.darkSteel);
    for (let k = 0; k < 8; k++) parts.lamp([cx - 52 + k * 15, 28, z + 47], [6, 0.6, 0.6], LAMP.cool);
    addWindows(parts, [130, 20, 90], [cx, 0, z], rand, 12);
  }
}

function addControlCentre(parts, rand) {
  const { x, z } = PADS.control;
  building(parts, [120, 22, 70], [x, 0, z], COLOURS.paleConcrete, rand);
  parts.cylinder(4, 70, [x + 70, 0, z + 30], COLOURS.white, 8);
  parts.sphere(9, [x + 70, 78, z + 30], COLOURS.white);
  parts.lamp([x + 70, 88, z + 30], [1.4, 1.4, 1.4], LAMP.red);
}

// Sheds and offices scattered outside the ring road.
function addScatteredBuildings(parts, rand) {
  for (let placed = 0, tries = 0; placed < 34 && tries < 400; tries++) {
    const x = (rand() * 2 - 1) * 2100;
    const z = (rand() * 2 - 1) * 2100;
    if (Math.abs(x) < 1500 && Math.abs(z) < 1000) continue;
    if (Math.hypot(x, z) > 2250) continue;
    const clear = Object.values(PADS).every((p) => Math.abs(x - p.x) > p.hx + 60 || Math.abs(z - p.z) > p.hz + 60);
    if (!clear) continue;
    const size = [20 + rand() * 40, 8 + rand() * 18, 14 + rand() * 30];
    building(parts, size, [x, 0, z], rand() < 0.5 ? COLOURS.wall : COLOURS.paleConcrete, rand);
    placed++;
  }
}

function addStreetLamps(parts) {
  for (const road of ROADS) {
    for (let i = 1; i < road.length; i++) {
      const [x0, z0] = road[i - 1];
      const [x1, z1] = road[i];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const nx = -(z1 - z0) / len;
      const nz = (x1 - x0) / len;
      for (let d = STREET_LAMP_SPACING / 2; d < len; d += STREET_LAMP_SPACING) {
        const x = x0 + ((x1 - x0) * d) / len + nx * 11;
        const z = z0 + ((z1 - z0) * d) / len + nz * 11;
        if (Math.hypot(x, z) > 2300) continue;
        parts.box([0.6, STREET_LAMP_HEIGHT, 0.6], [x, 0, z], COLOURS.steel);
        parts.lamp([x, STREET_LAMP_HEIGHT, z], [1.6, 0.5, 1.6], LAMP.warm);
      }
    }
  }
}

export function addSiteBuildings(parts) {
  const rand = seeded(1977);
  addTankFarm(parts);
  addAssemblyHall(parts, rand);
  addHangars(parts, rand);
  addControlCentre(parts, rand);
  addScatteredBuildings(parts, rand);
  addStreetLamps(parts);
}
