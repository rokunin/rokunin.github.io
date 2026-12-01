import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// The last post pass: makes the rendered frame read as a surveillance camera's video
// signal. At rest the artefacts are barely there; the director drives `static`, `roll`,
// `blur`, `jitter` and `black` hard during camera switches and alarms.
// Input is already tone-mapped sRGB (it runs after OutputPass).
const FeedShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uNoise: { value: 0.035 },
    uStatic: { value: 0 },
    uRoll: { value: 0 },
    uBlur: { value: 0 },
    uJitter: { value: 0 },
    uDistort: { value: 0.06 },
    uChroma: { value: 0.0016 },
    uVignette: { value: 0.42 },
    uScan: { value: 0.045 },
    uFlicker: { value: 0 },
    uBlack: { value: 0 },
    uTint: { value: new THREE.Vector3(1.0, 1.0, 1.02) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uNoise, uStatic, uRoll, uBlur, uJitter, uDistort, uChroma;
    uniform float uVignette, uScan, uFlicker, uBlack;
    uniform vec2 uRes;
    uniform vec3 uTint;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    vec3 tap(vec2 uv, vec2 dir) {
      return vec3(texture2D(tDiffuse, uv + dir).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dir).b);
    }

    vec3 defocus(vec2 uv, vec2 dir, float radius) {
      vec3 acc = tap(uv, dir);
      float aspect = uRes.x / uRes.y;
      for (int i = 1; i < 16; i++) {
        float fi = float(i);
        float a = fi * 2.39996;
        float r = sqrt(fi / 15.0) * radius;
        acc += tap(uv + vec2(cos(a) / aspect, sin(a)) * r, dir);
      }
      return acc / 16.0;
    }

    void main() {
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      vec2 uv = 0.5 + c * (1.0 + uDistort * r2 * 1.6) / (1.0 + uDistort * 0.85);

      // Vertical roll while the receiver hunts for sync, with a dark blanking bar at the wrap.
      float rolled = uv.y + uRoll;
      float wrap = fract(rolled);
      float bar = mix(1.0, smoothstep(0.0, 0.03, wrap) * smoothstep(1.0, 0.97, wrap), step(0.0001, abs(uRoll)));
      uv.y = wrap;

      // Horizontal tearing: per-line offsets plus a slow wave.
      float line = floor(uv.y * uRes.y / 3.0);
      float tear = (hash(vec2(line, floor(uTime * 40.0))) - 0.5) * 0.05 * uJitter;
      tear += sin(uv.y * 30.0 + uTime * 23.0) * 0.006 * uJitter;
      float band = step(0.93, hash(vec2(floor(uv.y * 14.0), floor(uTime * 12.0))));
      tear += band * uJitter * 0.03;
      uv.x += tear;

      vec2 dir = c * (uChroma + uJitter * 0.01);
      vec3 col = uBlur > 0.002 ? defocus(uv, dir, uBlur * 0.018) : tap(uv, dir);
      col *= step(0.0, uv.x) * step(uv.x, 1.0);

      col *= uTint;
      col *= 1.0 - uFlicker * 0.3 * hash(vec2(floor(uTime * 24.0), 3.7));

      float scan = 0.5 + 0.5 * sin(vUv.y * uRes.y * 3.14159);
      col *= 1.0 - uScan * scan;

      float grain = hash(vUv * uRes + fract(uTime * 7.13) * 91.0) - 0.5;
      col += grain * uNoise;

      float snow = hash(floor(vUv * uRes / 2.0) + floor(uTime * 50.0) * vec2(13.1, 7.7));
      float streak = hash(vec2(floor(vUv.y * uRes.y / 2.0), floor(uTime * 50.0)));
      col = mix(col, vec3(mix(snow, streak, 0.35)) * 0.8, uStatic);

      col *= bar;
      float vig = smoothstep(0.95, 0.2, length(c * vec2(1.0, 0.85)) * 1.15);
      col *= mix(1.0, vig, uVignette);
      col *= 1.0 - uBlack;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createFeedPass() {
  const pass = new ShaderPass(FeedShader);
  const u = pass.uniforms;
  // Resting values; the director's transitions add on top of these.
  const base = { noise: 0.035, distort: 0.06, chroma: 0.0016, vignette: 0.42, scan: 0.045 };
  const state = { static: 0, roll: 0, blur: 0, jitter: 0, flicker: 0, black: 0, noise: 0 };

  return {
    pass,
    state,
    update(time, width, height) {
      u.uTime.value = time;
      u.uRes.value.set(width, height);
      u.uNoise.value = base.noise + state.noise;
      u.uStatic.value = state.static;
      u.uRoll.value = state.roll;
      u.uBlur.value = state.blur;
      u.uJitter.value = state.jitter;
      u.uFlicker.value = state.flicker;
      u.uBlack.value = state.black;
      u.uDistort.value = base.distort;
      u.uChroma.value = base.chroma;
      u.uVignette.value = base.vignette;
      u.uScan.value = base.scan;
    },
  };
}
