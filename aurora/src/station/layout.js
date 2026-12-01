// Station frame: +X from the airlock toward the combat module, +Y zenith (away from the
// Earth), +Z starboard. Metres. The route in game/route.js walks on these surfaces, so
// geometry and route both read their numbers from here.

export const MODULES = {
  airlock: { x0: -17, x1: -12, r: 1.1 },
  cone1: { x0: -12, x1: -11.2 },
  forward: { x0: -11.2, x1: -4, r: 1.45 },
  cone2: { x0: -4, x1: -2.5 },
  main: { x0: -2.5, x1: 7, r: 2.075 },
  aft: { x0: 7.4, x1: 9.2, r: 1.6 },
  adapter: { x0: 9.2, x1: 10.4, r: 0.8 },
  combat: { x0: 10.4, x1: 22.6, r: 2.0, coneIn: 0.8, coneOut: 1.0 },
};

export const HATCH = { x: -14.2, size: 0.62, depth: 0.7 };

// Starboard truss carrying solar array SB-2; a walkway plate runs along its top.
export const TRUSS = { x: 1.3, half: 0.3, z0: 1.9, z1: 12.4, topY: 0.3 };
export const ARRAY = { z0: 12.8, z1: 25.5, width: 3.6, tilt: 0.38 };

// Radiator panel off the starboard side of the main block.
export const RADIATOR = { x0: 3.6, x1: 6.6, z0: 2.25, z1: 8.9, y: 0, thick: 0.05 };

// High-gain antenna on the aft section: mast, service platform and gimbal-mounted dish.
export const ANTENNA = {
  base: [8.3, 1.6, 0],
  platform: { x: 8.3, y: 2.6, z: 1.0, half: 0.5 },
  gimbal: [8.3, 3.05, 0.2],
  dish: 0.85, // radius
};

// Damage sites (surface point the robot repairs).
export const DAMAGE = {
  breach: [-6.42, 1.45, 0],
  cable: [TRUSS.x + TRUSS.half + 0.02, TRUSS.topY - 0.06, 8.62],
  antenna: [8.3, 2.78, 0.5],
  coolant: [15.88, 2.0, 0],
};
