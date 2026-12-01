// Tunable numbers that are not part of the station layout (see station/layout.js) or the
// route (see game/route.js). Units are metres, seconds and radians.

export const SUN_DIR = [-0.34, 0.72, 0.6]; // toward the sun, station frame (normalised at use)

export const ORBIT = {
  earthRadius: 6371, // km
  altitude: 360, // km
  period: 5520, // s, one revolution
  backdropDistance: 120, // render distance of the scaled Earth centre... in metres
};

export const RENDER = {
  fov: 48,
  near: 0.03,
  far: 400,
  exposure: 1.05,
  bloom: { strength: 0.6, radius: 0.5, threshold: 1.35 },
  // Render cost per device class; core/device.js picks one at startup (?quality=low|mobile|desktop).
  quality: {
    desktop: { name: 'desktop', maxPixelRatio: 2, shadowMapSize: 4096, msaa: 4, texture: 2048, bloom: true },
    mobile: { name: 'mobile', maxPixelRatio: 1.5, shadowMapSize: 2048, msaa: 0, texture: 1024, bloom: true },
    low: { name: 'low', maxPixelRatio: 1, shadowMapSize: 1024, msaa: 0, texture: 1024, bloom: false },
  },
};

export const ROBOT = {
  bodyHeight: 0.17, // hip plane above the surface while standing
  walkSpeed: 0.95,
  turnRate: 3.2, // rad/s
  stepThreshold: 0.11, // a foot steps when it drifts this far from home
  stepTime: 0.14,
  stepHeight: 0.07,
  upperLeg: 0.17,
  lowerLeg: 0.21,
  jumpSpeed: 2.4, // m/s along the arc
};

export const GAME = {
  robots: 3,
  names: ['REM-1', 'REM-2', 'REM-3'],
  decals: ['РЕМ-1', 'РЕМ-2', 'РЕМ-3'], // stencilled on the robots themselves
  fastForward: 3, // time scale while a reserve robot runs back to the failure point
  skipScale: 9,
};

// Colours of the operator overlay. Amber phosphor, red-orange alarms.
export const PALETTE = {
  amber: '#ffb33c',
  amberDim: 'rgba(255, 179, 60, 0.42)',
  amberFaint: 'rgba(255, 179, 60, 0.16)',
  alarm: '#ff4a28',
  white: '#ffe9c8',
};
