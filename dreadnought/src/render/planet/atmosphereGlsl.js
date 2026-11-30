import { ATMOSPHERE, PLANET } from '../../config.js';

// Single-scattering atmosphere (Rayleigh + ozone + Mie) evaluated along camera rays.
// Every ray is expressed relative to the camera: its altitude h and the unit up vector
// come from JS in double precision, and sphere intersections use cancellation-free forms
// (c = (h - hs)(2R + h + hs), roots via q and c/q) so the horizon stays exact at 3 m.

export const RAYLEIGH_GAIN = 1.25; // a 400 km world has short horizons; denser blue keeps the haze
export const MIE_SCALE_HEIGHT = 1200;
export const MIE_BETA = 6e-6;
const MIE_G = 0.78;
const SKY_GAIN = 1.7; // stands in for the multiple scattering a single-scatter model lacks
export const SUN_IRRADIANCE = 3.2; // same intensity as the DirectionalLight in lighting.js

const f = (v) => v.toFixed(1);

export const atmosphereGlsl = /* glsl */ `
#define PL_R ${f(PLANET.radius)}
#define PL_ATMO_TOP ${f(ATMOSPHERE.height)}
#define PL_H_R ${f(ATMOSPHERE.scaleHeight)}
#define PL_H_M ${f(MIE_SCALE_HEIGHT)}
#define PL_CLOUD_ALT ${f(ATMOSPHERE.cloudAltitude)}
#define PL_FAR 1.0e12
const float PL_PI = 3.14159265;
const vec3 PL_BETA_R = vec3(5.8e-6, 13.5e-6, 33.1e-6) * ${RAYLEIGH_GAIN.toFixed(3)};
const vec3 PL_BETA_O = vec3(0.65e-6, 1.88e-6, 0.085e-6);
const float PL_BETA_M = ${MIE_BETA.toExponential()};
const float PL_MIE_G = ${MIE_G.toFixed(3)};
const vec3 PL_SUN_E = vec3(${(SUN_IRRADIANCE * SKY_GAIN).toFixed(3)});
// Linear colour of the DirectionalLight (0xfff1dc) so the analytic ground matches lit meshes.
const vec3 PL_SUN_COLOR = vec3(1.0, 0.879, 0.716);
const vec3 PL_SKY_AMBIENT = vec3(0.113, 0.179, 0.325);

uniform vec3 uPlSunDir;
uniform float uPlCamAlt;
uniform vec3 uPlCamUp;
uniform float uPlPixelAngle;
uniform vec3 uPlSunTPadInv;

struct PlAtmo { vec3 inscatter; vec3 transmit; vec3 inscatterNear; vec3 transmitNear; };

// c term of a ray from altitude h against the shell at altitude hs, without cancellation.
float plShellC(float h, float hs) { return (h - hs) * (2.0 * PL_R + h + hs); }

// Roots of t^2 + 2 r mu t + c = 0, ordered; false when the ray misses the shell.
bool plRaySphere(float r, float mu, float c, out float tNear, out float tFar) {
  float b = r * mu;
  float disc = b * b - c;
  tNear = tFar = -1.0;
  if (disc < 0.0) return false;
  float q = -b - (b >= 0.0 ? 1.0 : -1.0) * sqrt(disc);
  float t1 = q;
  float t2 = abs(q) > 1e-6 ? c / q : 0.0;
  tNear = min(t1, t2);
  tFar = max(t1, t2);
  return true;
}

// Distance from the camera to the cloud shell along dir, or -1 when it is not crossed.
float plCloudHit(float h, vec3 up, vec3 dir) {
  float tN, tF;
  if (!plRaySphere(PL_R + h, dot(dir, up), plShellC(h, PL_CLOUD_ALT), tN, tF)) return -1.0;
  if (h < PL_CLOUD_ALT) return tF;
  return tN > 0.0 ? tN : -1.0;
}

// Schüler's Chapman approximation in half-height units: slant column relative to vertical.
float plChapman(float X, float h, float cosChi) {
  float c = sqrt(X + h);
  if (cosChi >= 0.0) return c / (c * cosChi + 1.0) * exp2(-h);
  float x0 = sqrt(1.0 - cosChi * cosChi) * (X + h);
  float c0 = sqrt(x0);
  return 2.0 * c0 * exp2(min(X - x0, 100.0)) - c / (1.0 - c * cosChi) * exp2(-h);
}

// Extinction optical depth from altitude h toward the sun (planet shadow included).
vec3 plSunOpticalDepth(float h, float muS) {
  const float hr = PL_H_R * 0.693147;
  const float hm = PL_H_M * 0.693147;
  float colR = plChapman(PL_R / hr, h / hr, muS) * PL_H_R;
  float colM = plChapman(PL_R / hm, h / hm, muS) * PL_H_M;
  return (PL_BETA_R + PL_BETA_O) * colR + PL_BETA_M * 1.11 * colM;
}

vec3 plSunTransmittance(float h, float muS) { return exp(-plSunOpticalDepth(h, muS)); }

float plPhaseRayleigh(float nu) { return 0.0596831 * (1.0 + nu * nu); }

float plPhaseMie(float nu) {
  float g2 = PL_MIE_G * PL_MIE_G;
  float k = 0.119366 * (1.0 - g2) / (2.0 + g2);
  return k * (1.0 + nu * nu) / pow(1.0 + g2 - 2.0 * PL_MIE_G * nu, 1.5);
}

// March [ta, tb] of the camera ray, accumulating optical depth and sun-lit in-scatter.
// Inside the dense lower air the samples bunch toward the start of the segment (u^2
// spacing), where the density is highest, which removes most of the dither noise.
void plMarch(float h, vec3 up, vec3 dir, float ta, float tb, int n, float jitter,
             vec2 phase, inout vec3 od, inout vec3 sum) {
  float r = PL_R + h;
  float mu = dot(dir, up);
  float span = tb - ta;
  float power = mix(2.0, 1.0, smoothstep(3000.0, 15000.0, h));
  for (int i = 0; i < 12; i++) {
    if (i >= n) break;
    float u = (float(i) + jitter) / float(n);
    float t = ta + span * pow(u, power);
    float ds = span * power * pow(u, power - 1.0) / float(n);
    float k = t * (2.0 * r * mu + t);
    float rs = sqrt(r * r + k);
    float hs = max(h + k / (r + rs), 0.0);
    float dR = exp(-hs / PL_H_R);
    float dM = exp(-hs / PL_H_M);
    vec3 ext = (PL_BETA_R + PL_BETA_O) * dR + PL_BETA_M * 1.11 * dM;
    vec3 sampleUp = (up * r + dir * t) / rs;
    vec3 sunT = plSunTransmittance(hs, dot(sampleUp, uPlSunDir));
    vec3 scatter = PL_BETA_R * dR * phase.x + PL_BETA_M * dM * phase.y;
    sum += exp(-(od + 0.5 * ext * ds)) * sunT * scatter * ds;
    od += ext * ds;
  }
}

// Atmosphere between the camera and distance tEnd. The "near" pair is the same quantity
// up to tSplit (the cloud shell), so a cloud can be composited at its true depth.
PlAtmo plAtmosphere(float h, vec3 up, vec3 dir, float tEnd, float tSplit, float jitter, int samples) {
  PlAtmo a = PlAtmo(vec3(0.0), vec3(1.0), vec3(0.0), vec3(1.0));
  float r = PL_R + h;
  float tN, tF;
  if (!plRaySphere(r, dot(dir, up), plShellC(h, PL_ATMO_TOP), tN, tF) || tF <= 0.0) return a;
  float t0 = max(tN, 0.0);
  float t1 = min(tF, tEnd);
  if (t1 <= t0) return a;
  float nu = dot(dir, uPlSunDir);
  vec2 phase = vec2(plPhaseRayleigh(nu), plPhaseMie(nu));
  vec3 od = vec3(0.0);
  vec3 sum = vec3(0.0);
  if (tSplit > t0 && tSplit < t1) {
    plMarch(h, up, dir, t0, tSplit, samples / 2, jitter, phase, od, sum);
    a.inscatterNear = sum * PL_SUN_E;
    a.transmitNear = exp(-od);
    plMarch(h, up, dir, tSplit, t1, samples - samples / 2, jitter, phase, od, sum);
  } else {
    plMarch(h, up, dir, t0, t1, samples, jitter, phase, od, sum);
    if (tSplit >= t1) {
      a.inscatterNear = sum * PL_SUN_E;
      a.transmitNear = exp(-od);
    }
  }
  a.inscatter = sum * PL_SUN_E;
  a.transmit = exp(-od);
  return a;
}
`;
