// Ground plan of the launch complex in pad-local metres (x downrange, z starboard),
// shared by the painted site plate and the buildings standing on it.

export const SITE_PLATE_HALF = 2400; // the painted plate spans ±this in x and z

export const APRON = { x0: -1350, x1: 1350, z0: -820, z1: 820 };

// Concrete pads under building clusters: centre and half extents.
export const PADS = {
  tankFarm: { x: -1760, z: 1160, hx: 150, hz: 150 },
  spheres: { x: -1430, z: 1420, hx: 90, hz: 70 },
  assembly: { x: -1620, z: -1260, hx: 170, hz: 150 },
  hangars: { x: 1620, z: -1250, hx: 270, hz: 120 },
  control: { x: 1160, z: 1160, hx: 120, hz: 90 },
};

export const ROAD_WIDTH = 16;

// Polylines of [x, z] points.
export const ROADS = [
  [[-1430, -910], [1430, -910], [1430, 910], [-1430, 910], [-1430, -910]],
  [[-1430, 910], [-1620, 1010]],
  [[-1430, -910], [-1560, -1110]],
  [[1430, -910], [1560, -1130]],
  [[1430, 910], [1180, 1070]],
  [[1430, 260], [1900, 420], [2400, 560]],
  [[-1430, -180], [-1900, -320], [-2400, -380]],
  [[200, 910], [260, 1500], [120, 2400]],
];
