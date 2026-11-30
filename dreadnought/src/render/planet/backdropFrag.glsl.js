import { atmosphereGlsl } from './atmosphereGlsl.js';
import { cloudsGlsl } from './cloudsGlsl.js';
import { noiseGlsl } from './noiseGlsl.js';
import { planetSurfaceGlsl } from './planetSurfaceGlsl.js';

// Full-screen backdrop: every pixel ray-casts the planet, its atmosphere, the cloud shell,
// the sun and the stars analytically, so the horizon is exact at any altitude.

export const backdropVert = /* glsl */ `
uniform mat4 uPlInvProj;
uniform mat3 uPlCamRot;
varying vec3 vDir;
void main() {
  vec4 v = uPlInvProj * vec4(position.xy, -1.0, 1.0);
  vDir = uPlCamRot * (v.xyz / v.w);
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const starsGlsl = /* glsl */ `
const vec3 PL_GALAXY_POLE = vec3(0.32, -0.55, 0.77);
const float PL_SUN_COS = 0.99998; // ~0.36 degree angular radius

vec3 plStars(vec3 d) {
  vec3 p = d * 230.0;
  vec3 cell = floor(p);
  float h = plHash13(cell);
  vec3 col = vec3(0.0);
  if (h > 0.972) {
    vec3 jitter = vec3(plHash13(cell + 17.1), plHash13(cell + 43.7), plHash13(cell + 91.3));
    vec3 star = normalize(cell + 0.2 + 0.6 * jitter);
    float ang = length(d - star) / max(uPlPixelAngle * 0.6, 1e-5);
    float mag = pow((h - 0.972) / 0.028, 8.0);
    vec3 tint = mix(vec3(1.0, 0.78, 0.6), vec3(0.75, 0.85, 1.0), jitter.x);
    col = tint * (0.12 + 5.0 * mag) * exp(-ang * ang);
  }
  float band = exp(-pow(dot(d, PL_GALAXY_POLE) / 0.2, 2.0));
  col += vec3(0.018, 0.02, 0.028) * band * (0.4 + 0.8 * max(plFbm(d * 7.0, 4.0) + 0.3, 0.0));
  return col;
}

vec3 plSun(vec3 d) {
  float c = dot(d, uPlSunDir);
  float disc = smoothstep(PL_SUN_COS - 4e-6, PL_SUN_COS + 4e-6, c);
  float halo = exp((c - 1.0) * 6000.0) * 2.0 + exp((c - 1.0) * 400.0) * 0.06;
  return vec3(1.0, 0.96, 0.9) * (disc * 40.0 + halo);
}
`;

export const backdropFrag = /* glsl */ `
${noiseGlsl}
${atmosphereGlsl}
${planetSurfaceGlsl}
${cloudsGlsl}
${starsGlsl}
uniform float uPlSiteCosine; // > 1 when the terrain patch is hidden
varying vec3 vDir;

void main() {
  vec3 d = normalize(vDir);
  float h = max(uPlCamAlt, 0.5);
  vec3 up = uPlCamUp;
  float r = PL_R + h;
  float mu = dot(d, up);
  float jitter = 0.5 + 0.7 * (plDither(gl_FragCoord.xy) - 0.5);

  float tG0, tG1;
  bool ground = plRaySphere(r, mu, plShellC(h, 0.0), tG0, tG1) && tG0 > 0.0;
  float tGround = ground ? tG0 : PL_FAR;
  float tCloud = plCloudHit(h, up, d);
  bool cloud = tCloud > 0.0 && tCloud < tGround;

  PlAtmo atmo = plAtmosphere(h, up, d, tGround, cloud ? tCloud : PL_FAR, jitter, 12);

  // Cloud first: an opaque deck spares the ground shading behind it.
  float alpha = 0.0;
  vec3 cloudLit = vec3(0.0);
  if (cloud) {
    vec3 cn = normalize(up * r + d * tCloud);
    float footprint = max(tCloud * uPlPixelAngle / max(abs(dot(d, cn)), 0.05), 1.0);
    vec3 warp = plCloudWarp(cn);
    alpha = plCloudAlpha(cn, warp, footprint, d);
    if (alpha > 0.0) cloudLit = plCloudRadiance(cn, warp, alpha, footprint, h > PL_CLOUD_ALT, d);
  }

  vec3 background = vec3(0.0);
  if (alpha < 0.999) {
    if (ground) {
      vec3 n = normalize(up * r + d * tGround);
      // Ground under the opaque part of the terrain patch is never seen: skip its shading.
      if (dot(n, PL_PAD_DIR) < uPlSiteCosine) {
        float footprint = tGround * uPlPixelAngle / max(-dot(d, n), 0.08);
        background = plShadeSurface(n, d, max(footprint, 1.0));
      }
    } else {
      float skyLum = dot(atmo.inscatter, vec3(0.2126, 0.7152, 0.0722));
      background = plSun(d) + plStars(d) * exp(-skyLum * 250.0);
    }
  }
  vec3 col = atmo.inscatter + atmo.transmit * background;
  col = mix(col, atmo.inscatterNear + atmo.transmitNear * cloudLit, alpha);
  gl_FragColor = vec4(col, 1.0);
}
`;
