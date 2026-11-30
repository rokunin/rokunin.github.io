import { PHASE } from '../config.js';

// Pure mixing logic: sim state + env + camera → target level and brightness of every layer.
// No WebAudio here, so it runs in Node. Gains are linear (0..~1), frequencies in Hz.

// Listening positions. air/hull scale the air-borne and structure-borne buses; airLp/hullLp
// scale their low-pass cut-offs (1 = open).
const PERSPECTIVE = {
  chase: { air: 1.0, airLp: 1.0, hull: 0.7, hullLp: 1.0 },
  stern: { air: 1.35, airLp: 1.5, hull: 0.6, hullLp: 1.1 },
  bridge: { air: 0.35, airLp: 0.07, hull: 1.35, hullLp: 1.4 },
  ground: { air: 1.0, airLp: 1.0, hull: 0, hullLp: 1.0 },
};
const GROUND_REF_DISTANCE = 1500; // m; closer than this the ground camera hears full level
const GROUND_LP_DISTANCE = 2500; // m; beyond this the ground camera loses the highs
const AIR_LP_OPEN = 16_000; // Hz; air-bus cut-off in dense air from the chase camera
const AIR_LP_THIN = 500; // Hz; what remains as the air thins out
const HULL_LP_BASE = 220; // Hz; structure-borne sound is always dull
const FOG_DAMP = 0.35; // fraction of air-bus brightness lost inside the cloud deck
const Q_FULL = 20_000; // Pa; airflow rush at full level
const CRACKLE_AIR = 0.4; // relative density at which main-engine crackle is at full level

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : Number.isFinite(v) ? v : lo);
const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// How audible air-borne sound is at this density. Falls off gently, so the roar thins
// out through the upper atmosphere instead of switching off at its edge.
export function airAudibility(air) {
  return clamp(Math.sqrt(clamp(air)) * 1.2);
}

function perspective(cameraMode, cameraDistance) {
  const p = PERSPECTIVE[cameraMode] ?? PERSPECTIVE.chase;
  if (cameraMode !== 'ground') return p;
  const d = Math.max(cameraDistance || 0, 1);
  return {
    ...p,
    air: clamp(GROUND_REF_DISTANCE / Math.max(d, GROUND_REF_DISTANCE)),
    airLp: clamp(GROUND_LP_DISTANCE / d, 0.025, 1),
  };
}

function engineLevels(s) {
  const alive = s.phase !== PHASE.CRASHED;
  const lift = alive ? clamp(s.liftThrottle) : 0;
  const main = alive ? clamp(s.mainThrottle) : 0;
  const spoolGap = alive ? clamp(Math.max(0, s.liftCmd - s.liftThrottle) + Math.max(0, s.mainCmd - s.mainThrottle)) : 0;
  return { lift, main, total: clamp(lift * 0.6 + main * 0.8), spoolGap };
}

export function computeMix({ state: s, env, cameraMode, cameraDistance }) {
  const { lift, main, total, spoolGap } = engineLevels(s);
  const air = clamp(env?.air ?? 0);
  const audible = airAudibility(air);
  const fog = clamp(env?.cloudFog ?? 0);
  const shake = clamp(env?.shake ?? 0);
  const view = perspective(cameraMode, cameraDistance);
  const running = lift + main > 0.01 ? 1 : 0;

  const airBusLp = (AIR_LP_THIN + (AIR_LP_OPEN - AIR_LP_THIN) * audible) * view.airLp * (1 - FOG_DAMP * fog);
  const airBusGain = audible * view.air;
  const grounded = cameraMode === 'ground';

  return {
    // Air-borne bus: everything that reaches the listener through the atmosphere.
    airBusGain,
    airBusLp: clamp(airBusLp, 120, 20_000),
    // Structure-borne bus: what the hull itself carries; survives in vacuum. Seen from the
    // ground there is no hull path, so it rides the air bus instead.
    hullBusGain: grounded ? airBusGain * 0.9 : view.hull,
    hullBusLp: grounded ? clamp(airBusLp, 60, 600) : HULL_LP_BASE * view.hullLp,

    droneGain: 0.06 + 0.5 * total,
    dronePitch: 1 + 0.12 * total,
    droneLp: 80 + 170 * total,
    hullRumbleGain: 0.5 * total,
    hullRumbleLp: 90 + 160 * total,

    liftGain: 0.55 * lift ** 0.8,
    liftLp: 280 + 2400 * lift,
    mainGain: 0.7 * main ** 0.8,
    mainLp: 380 + 3800 * main,
    crackleGain: 0.32 * main * smoothstep(0.02, CRACKLE_AIR, air),

    airflowGain: 0.5 * clamp((s.q || 0) / Q_FULL) ** 0.6,
    airflowFreq: clamp(250 + (s.speed || 0) * 1.2, 250, 3200),

    groanGain: clamp(0.55 * shake + 0.15 * clamp(((s.gLoad || 1) - 1) / 2)),
    whineGain: 0.11 * spoolGap ** 0.7 * running,
    whineFreq: 180 + 900 * Math.max(lift, main),
  };
}
