import { HULL_STATIONS, hullProfile } from './hull.js';
import { MeshBuilder, loft, stationAt } from './shapes.js';

// Armoured sponsons bulging from the flanks over the trench, each carrying a broadside
// turret. They break up the long flank and give the plan view its stepped outline.

const SPONSON_X = [-300, -60, 180];
const LENGTH = 150;
const RAMP = 30; // length over which a sponson grows out of the hull
const BULGE = 24; // how far a sponson stands proud of the belt

export const SPONSONS = SPONSON_X.map((x) => ({ x, length: LENGTH }));

// Sponson stations sample the hull so each one hugs the belt it grows from.
export function sponsonStations(xc) {
  const xs = [xc - LENGTH / 2, xc - LENGTH / 2 + RAMP, xc + LENGTH / 2 - RAMP, xc + LENGTH / 2];
  return xs.map((x, i) => {
    const s = stationAt(HULL_STATIONS, x);
    const pts = hullProfile(s);
    const y = (f) => s.ky + (s.dy - s.ky) * f;
    return { x, cw: pts[3][0], top: y(0.74), mid: y(0.55), bot: y(0.36), out: i === 0 || i === 3 ? 2 : BULGE };
  });
}

// Starboard sponson section, clockwise seen from the bow; edge 2 is the outer face.
export function sponsonProfile(s) {
  return [
    [s.cw - 14, s.top + 4],
    [s.cw + s.out * 0.55, s.top],
    [s.cw + s.out, s.mid + 5],
    [s.cw + s.out, s.mid - 6],
    [s.cw + s.out * 0.7, s.bot],
    [s.cw - 14, s.bot - 4],
  ];
}
export const SPONSON_FACE_EDGE = 2;

// Where the broadside turret of the sponson at xc stands (starboard side).
export function sponsonMount(xc) {
  const s = stationAt(sponsonStations(xc), xc);
  return { x: xc, y: s.top + 1, z: s.cw + 2 };
}

export function buildSponsons() {
  const half = new MeshBuilder();
  for (const xc of SPONSON_X) {
    loft(half, sponsonStations(xc), sponsonProfile, { step: 30, plate: 12, skipEdge: (i) => i === 5 });
  }
  half.mirrorZ();
  return { hull: [half.toGeometry()] };
}
