import * as THREE from 'three';

// Pooled point particles for gas puffs, venting jets, frost and embers. In vacuum gas
// does not hang around: it expands fast and fades in a fraction of a second, and nothing
// falls. Two pools: soft gas (normal blending) and glowing dots (additive, HDR).
const tmp = new THREE.Vector3();

function createPool(scene, capacity, additive) {
  const pos = new Float32Array(capacity * 3);
  const col = new Float32Array(capacity * 4);
  const size = new Float32Array(capacity);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 600 } },
    vertexShader: /* glsl */ `
      attribute float size;
      attribute vec4 color;
      uniform float uScale;
      varying vec4 vColor;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * uScale / max(0.05, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = ${additive ? 'smoothstep(1.0, 0.0, d)' : 'pow(smoothstep(1.0, 0.0, d), 1.6)'};
        gl_FragColor = vec4(vColor.rgb, vColor.a * a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = additive ? 12 : 10;
  scene.add(points);

  const parts = [];
  return {
    mat,
    emit(p) {
      if (parts.length >= capacity) parts.shift();
      parts.push(p);
    },
    update(dt) {
      let n = 0;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.age += dt;
        if (p.age >= p.life) {
          parts.splice(i, 1);
          continue;
        }
        p.pos.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(1 - p.drag * dt);
        const t = p.age / p.life;
        pos[n * 3] = p.pos.x;
        pos[n * 3 + 1] = p.pos.y;
        pos[n * 3 + 2] = p.pos.z;
        const fade = p.flicker ? (Math.random() < 0.5 ? 1 : 0.2) : 1;
        col[n * 4] = p.color[0];
        col[n * 4 + 1] = p.color[1];
        col[n * 4 + 2] = p.color[2];
        col[n * 4 + 3] = p.alpha * (1 - t) * (1 - t) * fade;
        size[n] = p.size0 + (p.size1 - p.size0) * t;
        n++;
      }
      geo.setDrawRange(0, n);
      for (const name of ['position', 'color', 'size']) geo.attributes[name].needsUpdate = true;
    },
  };
}

export function createParticles({ scene }) {
  const gas = createPool(scene, 2200, false);
  const glow = createPool(scene, 1600, true);
  const random = Math.random;

  // A cone of particles from `origin` along `dir`. opts: count, speed, spread, life, size...
  function burst(pool, origin, dir, opts) {
    const { count = 20, speed = 1, spread = 0.4, life = 0.5, size0 = 0.03, size1 = 0.2, color = [1, 1, 1], alpha = 0.6, drag = 0.5, flicker = false } = opts;
    const d = tmp.copy(dir).normalize();
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(spread * 2).add(d).normalize();
      pool.emit({
        pos: origin.clone(),
        vel: v.multiplyScalar(speed * (0.55 + random() * 0.9)),
        age: 0,
        life: life * (0.6 + random() * 0.8),
        size0,
        size1: size1 * (0.7 + random() * 0.6),
        color,
        alpha,
        drag,
        flicker,
      });
    }
  }

  return {
    // Pneumatic nozzle puff: dense, white, gone in half a second.
    puff: (origin, dir, scale = 1) =>
      burst(gas, origin, dir, { count: 26 * scale, speed: 1.4 * scale, spread: 0.32, life: 0.45, size0: 0.02, size1: 0.22 * scale, alpha: 0.55, color: [0.92, 0.94, 0.97] }),
    // Continuous leaks: call every frame with the frame's dt.
    vent(origin, dir, dt, rate = 120, strength = 1) {
      const count = Math.max(0, Math.round(rate * dt + random() - 0.5));
      burst(gas, origin, dir, { count, speed: 3 * strength, spread: 0.14, life: 0.55, size0: 0.012, size1: 0.16, alpha: 0.2, color: [0.9, 0.93, 0.98], drag: 0.1 });
    },
    frost(origin, dir, dt, rate = 60) {
      const count = Math.max(0, Math.round(rate * dt + random() - 0.5));
      burst(glow, origin, dir, { count, speed: 1.8, spread: 0.25, life: 0.9, size0: 0.012, size1: 0.006, alpha: 0.9, color: [1.6, 1.8, 2.2], drag: 0.05, flicker: true });
      burst(gas, origin, dir, { count: count * 2, speed: 1.5, spread: 0.22, life: 0.7, size0: 0.02, size1: 0.26, alpha: 0.3, color: [0.85, 0.92, 1.0], drag: 0.1 });
    },
    embers(origin, dir, count = 10) {
      burst(glow, origin, dir, { count, speed: 0.7, spread: 0.9, life: 0.7, size0: 0.012, size1: 0.004, alpha: 1, color: [3, 1.6, 0.6], drag: 0.2, flicker: true });
    },
    flash(origin, size = 0.5, color = [4, 3.5, 3]) {
      glow.emit({ pos: origin.clone(), vel: new THREE.Vector3(), age: 0, life: 0.12, size0: size, size1: size * 1.6, color, alpha: 1, drag: 0, flicker: false });
    },
    update(dt, size) {
      const scale = size.height * 0.9;
      gas.mat.uniforms.uScale.value = scale;
      glow.mat.uniforms.uScale.value = scale;
      gas.update(dt);
      glow.update(dt);
    },
  };
}
