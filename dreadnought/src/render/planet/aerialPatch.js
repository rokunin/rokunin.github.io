import { atmosphereGlsl } from './atmosphereGlsl.js';
import { cloudsGlsl } from './cloudsGlsl.js';
import { noiseGlsl } from './noiseGlsl.js';
import { planetSurfaceGlsl } from './planetSurfaceGlsl.js';

// Patches a built-in three.js material (Standard or Basic) so lit meshes on the planet get
// the same aerial perspective and cloud cover as the analytic backdrop:
// - per vertex: in-scatter and transmittance from the camera to the vertex (and to the
//   cloud shell, when the camera is above it);
// - per fragment: the cloud layer composited in front when looking down through it.
// Options: `surface` takes the albedo from the planet surface function wherever the
// vertex attribute `aOverride` is below 1; `dissolve` dithers the patch out at its rim.

const vertexHead = /* glsl */ `
${atmosphereGlsl}
varying vec3 vPlRel;
varying vec3 vPlInscatter;
varying vec3 vPlTransmit;
varying vec3 vPlInscatterNear;
varying vec3 vPlTransmitNear;
#ifdef PL_SURFACE
attribute float aOverride;
varying float vPlOverride;
varying vec3 vPlLocal;
#endif
`;

const vertexBody = /* glsl */ `
{
  vec4 plWorld = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  plWorld = instanceMatrix * plWorld;
  #endif
  plWorld = modelMatrix * plWorld;
  vPlRel = plWorld.xyz - cameraPosition;
  float plDist = length(vPlRel);
  vec3 plDir = vPlRel / max(plDist, 1e-3);
  float plH = max(uPlCamAlt, 0.5);
  float plTCloud = plCloudHit(plH, uPlCamUp, plDir);
  PlAtmo plA = plAtmosphere(plH, uPlCamUp, plDir, plDist, plTCloud > 0.0 ? plTCloud : PL_FAR, 0.5, 8);
  vPlInscatter = plA.inscatter;
  vPlTransmit = plA.transmit;
  vPlInscatterNear = plA.inscatterNear;
  vPlTransmitNear = plA.transmitNear;
  #ifdef PL_SURFACE
  vPlOverride = aOverride;
  vPlLocal = position;
  #endif
}
`;

const fragmentHead = /* glsl */ `
${noiseGlsl}
${atmosphereGlsl}
${planetSurfaceGlsl}
${cloudsGlsl}
uniform float uPlPatchRadius;
uniform float uPlPatchFade;
varying vec3 vPlRel;
varying vec3 vPlInscatter;
varying vec3 vPlTransmit;
varying vec3 vPlInscatterNear;
varying vec3 vPlTransmitNear;
#ifdef PL_SURFACE
varying float vPlOverride;
varying vec3 vPlLocal;
#endif
`;

// Dither the rim of the terrain patch away so it melts into the analytic ground.
const dissolveBody = /* glsl */ `
#ifdef PL_DISSOLVE
{
  float rho = length(vPlLocal.xz);
  float fade = smoothstep(uPlPatchRadius * 0.78, uPlPatchRadius, rho / max(uPlPatchFade, 1e-3));
  if (plDither(gl_FragCoord.xy) < fade) discard;
}
#endif
`;

const albedoBody = /* glsl */ `
#ifdef PL_SURFACE
{
  vec3 n = normalize(vPlLocal + vec3(0.0, PL_R, 0.0));
  float footprint = max(length(vPlRel) * uPlPixelAngle, 1.0);
  diffuseColor.rgb = mix(plSurface(n, footprint).albedo, diffuseColor.rgb, vPlOverride);
}
#endif
`;

const hazeBody = /* glsl */ `
outgoingLight = outgoingLight * vPlTransmit + vPlInscatter;
if (uPlCamAlt > PL_CLOUD_ALT) {
  float dist = length(vPlRel);
  vec3 dir = vPlRel / max(dist, 1e-3);
  float tc = plCloudHit(uPlCamAlt, uPlCamUp, dir);
  if (tc > 0.0 && tc < dist) {
    vec3 cn = normalize(uPlCamUp * (PL_R + uPlCamAlt) + dir * tc);
    float footprint = max(tc * uPlPixelAngle / max(abs(dot(dir, cn)), 0.05), 1.0);
    float alpha = plCloudCoverage(cn, footprint);
    if (alpha > 0.0) {
      vec3 lit = plCloudRadiance(cn, alpha, footprint, true, dir);
      outgoingLight = mix(outgoingLight, vPlInscatterNear + vPlTransmitNear * lit, alpha);
    }
  }
}
`;

export function patchAtmosphere(material, uniforms, { surface = false, dissolve = false } = {}) {
  material.defines = { ...material.defines };
  if (surface) material.defines.PL_SURFACE = '';
  if (dissolve) material.defines.PL_DISSOLVE = '';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = vertexHead + shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>\n${vertexBody}`);
    shader.fragmentShader = fragmentHead + shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${dissolveBody}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${albedoBody}`)
      .replace('#include <opaque_fragment>', `${hazeBody}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `planet-aerial-${surface}-${dissolve}`;
  return material;
}
