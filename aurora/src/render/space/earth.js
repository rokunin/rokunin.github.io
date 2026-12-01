import * as THREE from 'three';
import { ORBIT } from '../../config.js';

// The Earth below the station, drawn as a scaled backdrop that rides with the camera:
// same angular size as the real planet seen from orbit, but only ORBIT.backdropDistance
// metres away so it fits the depth range. Continents, clouds, glint, city lights and the
// limb glow are all procedural.
const noiseGlsl = /* glsl */ `
  vec3 hash3(vec3 p) {
    p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
  }
  float gnoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dot(hash3(i + vec3(0, 0, 0)), f - vec3(0, 0, 0)), dot(hash3(i + vec3(1, 0, 0)), f - vec3(1, 0, 0)), u.x),
                   mix(dot(hash3(i + vec3(0, 1, 0)), f - vec3(0, 1, 0)), dot(hash3(i + vec3(1, 1, 0)), f - vec3(1, 1, 0)), u.x), u.y),
               mix(mix(dot(hash3(i + vec3(0, 0, 1)), f - vec3(0, 0, 1)), dot(hash3(i + vec3(1, 0, 1)), f - vec3(1, 0, 1)), u.x),
                   mix(dot(hash3(i + vec3(0, 1, 1)), f - vec3(0, 1, 1)), dot(hash3(i + vec3(1, 1, 1)), f - vec3(1, 1, 1)), u.x), u.y), u.z);
  }
  float fbm(vec3 p, int octaves) {
    float a = 0.5;
    float s = 0.0;
    for (int i = 0; i < 7; i++) {
      if (i >= octaves) break;
      s += a * gnoise(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      a *= 0.5;
    }
    return s;
  }
`;

const earthFrag = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uSpin;
  uniform float uTime;
  uniform float uDoom;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  ${noiseGlsl}

  mat3 spinZ(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
  }

  void main() {
    vec3 n = normalize(vNormalW);
    vec3 p = spinZ(uSpin) * n;               // surface point in the rotating planet frame
    float lat = dot(p, vec3(0.0, 0.62, 0.785)); // the pole is tilted against the orbit (51.6°)

    vec3 warp = vec3(fbm(p * 5.0, 4), fbm(p * 5.0 + 7.3, 4), fbm(p * 5.0 + 2.1, 4));
    float h = fbm(p * 7.0 + warp * 0.8, 7) + fbm(p * 1.4, 3) * 0.35;
    float land = smoothstep(0.03, 0.06, h);
    float coast = smoothstep(-0.06, 0.03, h) * (1.0 - land);

    float dry = smoothstep(0.15, 0.45, fbm(p * 11.0 + 4.0, 4) + (0.35 - abs(abs(lat) - 0.38)) * 0.9);
    vec3 forest = vec3(0.045, 0.085, 0.035);
    vec3 steppe = vec3(0.16, 0.15, 0.085);
    vec3 desert = vec3(0.36, 0.27, 0.16);
    vec3 landCol = mix(mix(forest, steppe, smoothstep(0.0, 0.5, dry)), desert, smoothstep(0.5, 0.95, dry));
    landCol *= 0.75 + 0.5 * fbm(p * 60.0, 4);
    float ice = smoothstep(0.78, 0.86, abs(lat) + fbm(p * 20.0, 3) * 0.08);
    vec3 ocean = mix(vec3(0.006, 0.026, 0.075), vec3(0.02, 0.09, 0.14), coast);
    vec3 albedo = mix(ocean, landCol, land);
    albedo = mix(albedo, vec3(0.75, 0.8, 0.85), ice);

    vec3 cp = p * 16.0 + vec3(uTime * 0.004, 0.0, 0.0);
    vec3 cw = vec3(fbm(cp * 0.35, 3), fbm(cp * 0.35 + 3.1, 3), fbm(cp * 0.35 + 5.7, 3)) * 1.6;
    float clouds = smoothstep(0.05, 0.42, fbm(cp + cw, 6) + 0.02);
    clouds *= 0.35 + 0.65 * smoothstep(-0.25, 0.25, fbm(p * 4.0 + 11.0, 3));
    clouds = max(clouds, smoothstep(0.25, 0.6, fbm(p * 70.0 + cw, 4)) * 0.5 * smoothstep(-0.1, 0.3, fbm(p * 3.0 + 2.0, 2)));
    // The cataclysm (uDoom 0..1): ash spreads over the clouds, the land splits and burns.
    float ashCover = smoothstep(-0.1, 0.35, fbm(p * 9.0 + cw * 0.5 + uTime * 0.01, 4) + 0.15);
    clouds = mix(clouds, max(clouds, ashCover * 0.92), uDoom);
    float rifts = smoothstep(0.045, 0.0, abs(fbm(p * 22.0 + 3.0, 5))) * mix(land, 1.0, 0.35);
    float fires = smoothstep(0.5, 0.8, fbm(p * 60.0 + 9.0, 3) + 0.2) * land;
    albedo = mix(albedo, albedo * vec3(0.4, 0.34, 0.3), uDoom);

    float ndl = dot(n, uSunDir);
    float day = smoothstep(-0.08, 0.25, ndl);
    float sun = max(ndl, 0.0);
    vec3 v = normalize(vViewW);
    vec3 col = albedo * sun * 2.2 * (1.0 - clouds * 0.9);
    col += mix(vec3(0.92, 0.95, 1.0), vec3(0.2, 0.17, 0.15), uDoom) * clouds * (0.04 + sun * 0.78);

    vec3 hv = normalize(uSunDir + v);
    float glint = pow(max(dot(n, hv), 0.0), 180.0) * (1.0 - land) * (1.0 - clouds);
    col += vec3(1.0, 0.9, 0.75) * glint * 6.0 * sun;

    float mu = max(dot(n, v), 0.0);
    float rim = pow(1.0 - mu, 6.0);
    vec3 haze = mix(vec3(0.95, 0.45, 0.2), vec3(0.3, 0.52, 1.0), smoothstep(0.0, 0.35, ndl));
    haze = mix(haze, vec3(0.6, 0.38, 0.22), uDoom);
    col = mix(col, haze * 0.55, rim * day * 0.85);
    col += vec3(0.06, 0.13, 0.32) * day * (0.1 + 0.25 * pow(1.0 - mu, 2.0));

    float cities = smoothstep(0.62, 0.8, fbm(p * 42.0, 3) + 0.4) * land * (1.0 - ice) * (1.0 - clouds);
    col += vec3(1.0, 0.62, 0.25) * cities * (1.0 - day) * 0.5 * (1.0 - uDoom);
    float burn = (rifts + fires * 0.6) * (1.0 - clouds * 0.45) * (0.75 + 0.25 * (1.0 - day));
    burn *= 0.75 + 0.25 * sin(uTime * 3.0 + fbm(p * 80.0, 2) * 20.0);
    col += vec3(3.2, 0.95, 0.22) * burn * uDoom;
    col += vec3(0.6, 0.16, 0.03) * clouds * uDoom * 0.18 * (0.5 + 0.5 * fbm(p * 30.0 + uTime * 0.05, 3));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const sharedVert = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewW = cameraPosition - wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const atmosphereFrag = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uInner;
  uniform float uDoom;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(vViewW);
    // Back faces of the shell: the ray's closest approach to the planet sets how much air
    // it crossed, so the glow is brightest right on the limb and fades upward.
    float f = dot(n, v);
    float s = sqrt(max(0.0, 1.0 - f * f));
    float x = clamp((s - uInner) / (1.0 - uInner), 0.0, 1.0);
    float glow = exp(-x * 5.5) * (1.0 - smoothstep(0.96, 1.0, x));
    float day = smoothstep(-0.25, 0.3, dot(n, uSunDir));
    vec3 col = mix(vec3(1.0, 0.42, 0.15), vec3(0.3, 0.55, 1.0), smoothstep(-0.05, 0.4, dot(n, uSunDir)));
    col = mix(col, vec3(0.75, 0.42, 0.22), uDoom);
    gl_FragColor = vec4(col * glow * day * 0.6, 1.0);
  }
`;

export function createEarth({ scene }, sunDir) {
  const d = ORBIT.backdropDistance;
  const radius = (d * ORBIT.earthRadius) / (ORBIT.earthRadius + ORBIT.altitude);
  const group = new THREE.Group();
  group.renderOrder = -20;

  const uniforms = { uSunDir: { value: sunDir.clone() }, uSpin: { value: 0.4 }, uTime: { value: 0 }, uInner: { value: 1 / 1.025 }, uDoom: { value: 0 } };
  const backdrop = { depthTest: false, depthWrite: false, fog: false };
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 128, 96),
    new THREE.ShaderMaterial({ uniforms, vertexShader: sharedVert, fragmentShader: earthFrag, ...backdrop }),
  );
  earth.renderOrder = -20;
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.025, 96, 64),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: sharedVert,
      fragmentShader: atmosphereFrag,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      // Opaque list, so the negative renderOrder really draws it before the station.
      transparent: false,
      ...backdrop,
    }),
  );
  atmosphere.renderOrder = -21;
  group.add(atmosphere, earth);
  scene.add(group);

  for (const m of [earth, atmosphere]) m.frustumCulled = false;

  return {
    // 0 = the Earth as it was; 1 = the catastrophe in full.
    setDoom(v) {
      uniforms.uDoom.value = v;
    },
    update({ time, camera }) {
      group.position.set(camera.position.x, camera.position.y - d, camera.position.z);
      uniforms.uSpin.value = 0.4 + (time / ORBIT.period) * Math.PI * 2;
      uniforms.uTime.value = time;
    },
  };
}
