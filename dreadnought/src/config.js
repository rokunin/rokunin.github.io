// Single source of truth for every tunable number. Units are SI (metres, seconds, radians)
// unless a name says otherwise. No module hard-codes a dimension that lives here.

const deg = Math.PI / 180;

export const PLANET = {
  radius: 400_000, // small, dense world: orbit is reachable in about two minutes
  surfaceGravity: 9.81,
  get mu() {
    return this.surfaceGravity * this.radius * this.radius;
  },
};

export const ATMOSPHERE = {
  height: 45_000, // above this the air is treated as vacuum
  scaleHeight: 6_500,
  cloudAltitude: 5_500,
  cloudThickness: 900,
  seaLevelDensity: 1.2,
};

export const ORBIT = {
  safePeriapsis: 50_000, // periapsis above this altitude counts as a stable orbit
};

// Ship frame: +X bow, +Y dorsal (up), +Z starboard. Origin at the centre of the hull.
export const SHIP = {
  length: 1600, // x from -800 (stern) to +800 (bow)
  halfBeamStern: 420,
  halfBeamBow: 60,
  keelY: -70,
  deckY: 60,
  towerTopY: 230,
  restHeight: 125, // altitude of the ship origin while it sits in the launch cradle
  bridge: [-400, 215, 0], // eye point of the bridge camera, looking toward +X

  // Exhaust leaves along -X.
  mainEngines: [
    { pos: [-800, 0, 0], radius: 70 },
    { pos: [-800, 10, 170], radius: 48 },
    { pos: [-800, 10, -170], radius: 48 },
    { pos: [-800, 5, 310], radius: 36 },
    { pos: [-800, 5, -310], radius: 36 },
  ],
  // Exhaust leaves along -Y.
  liftEngines: [
    { pos: [-500, -70, 190], radius: 28 },
    { pos: [-500, -70, -190], radius: 28 },
    { pos: [-200, -70, 155], radius: 28 },
    { pos: [-200, -70, -155], radius: 28 },
    { pos: [150, -70, 110], radius: 24 },
    { pos: [150, -70, -110], radius: 24 },
    { pos: [450, -70, 75], radius: 20 },
    { pos: [450, -70, -75], radius: 20 },
  ],
};

export const FLIGHT = {
  mainAccel: 30, // m/s^2 at full main throttle, along the bow
  liftAccel: 11.5, // m/s^2 at full lift throttle, along the dorsal axis
  mainSpool: 4.5, // seconds for actual thrust to follow the command (time constant)
  liftSpool: 3.5,
  throttleRate: 0.35, // command change per second while a key is held
  pitchCmdRate: 5 * deg, // commanded pitch change per second while a key is held
  pitchMin: -20 * deg,
  pitchMax: 90 * deg,
  pitchMaxRate: 3.5 * deg, // the hull never turns faster than this
  pitchMaxAccel: 1.2 * deg,
  dragCoeff: 4e-5, // a_drag = dragCoeff * density * v^2
  crashSpeed: 15, // touching the ground faster than this ends the run
  timeWarps: [1, 2, 4],
};

export const SIM = {
  step: 1 / 120,
  maxFrameTime: 0.1,
};

export const RENDER = {
  fov: 55,
  near: 1,
  far: 2_000_000,
  // Direction toward the sun in the world frame (normalised by env.js).
  sunDir: [0.55, 0.45, 0.7],
  bloom: { strength: 0.45, radius: 0.6, threshold: 1.2 },
  exposure: 1.0,
  // Render cost per device class; core/device.js picks one at startup.
  quality: {
    desktop: { maxPixelRatio: 2, shadowMapSize: 4096, msaaSamples: 4 },
    mobile: { maxPixelRatio: 1.25, shadowMapSize: 2048, msaaSamples: 2 },
  },
};

export const PHASE = Object.freeze({
  PRELAUNCH: 'PRELAUNCH',
  IGNITION: 'IGNITION',
  LIFTOFF: 'LIFTOFF',
  ASCENT: 'ASCENT',
  SPACE: 'SPACE',
  ORBIT: 'ORBIT',
  CRASHED: 'CRASHED',
});

export const CAMERA_MODES = Object.freeze(['chase', 'ground', 'stern', 'bridge']);
