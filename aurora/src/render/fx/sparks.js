import * as THREE from 'three';

// Welding and short-circuit sparks drawn as streaks (a segment from the spark back along
// its velocity), and jagged electric arcs between two points. All additive and HDR so
// the bloom pass makes them glow.
const MAX_SPARKS = 900;
const MAX_ARC_POINTS = 24;

export function createSparks({ scene }) {
  const pos = new Float32Array(MAX_SPARKS * 6);
  const col = new Float32Array(MAX_SPARKS * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const lines = new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  lines.frustumCulled = false;
  lines.renderOrder = 13;
  scene.add(lines);
  const sparks = [];

  const arcs = [];
  function makeArc() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_ARC_POINTS * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: new THREE.Color(2.5, 3.2, 6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    line.frustumCulled = false;
    line.renderOrder = 14;
    line.visible = false;
    scene.add(line);
    return line;
  }
  for (let i = 0; i < 4; i++) arcs.push({ line: makeArc(), a: new THREE.Vector3(), b: new THREE.Vector3(), life: 0 });

  const rnd = () => Math.random() - 0.5;
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();

  return {
    // Shower of sparks from `origin`, mostly along `dir`.
    shower(origin, dir, count = 12, speed = 2.2, spread = 0.8) {
      for (let i = 0; i < count; i++) {
        if (sparks.length >= MAX_SPARKS) sparks.shift();
        const v = new THREE.Vector3(rnd(), rnd(), rnd()).multiplyScalar(spread * 2).add(dir).normalize();
        sparks.push({ p: origin.clone(), v: v.multiplyScalar(speed * (0.4 + Math.random())), age: 0, life: 0.25 + Math.random() * 0.45 });
      }
    },
    // A crackling arc between a and b for `life` seconds.
    arc(a, b, life = 0.12) {
      const slot = arcs.find((s) => s.life <= 0) ?? arcs[0];
      slot.a.copy(a);
      slot.b.copy(b);
      slot.life = life;
    },
    update(dt) {
      let n = 0;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.age += dt;
        if (s.age > s.life) {
          sparks.splice(i, 1);
          continue;
        }
        s.p.addScaledVector(s.v, dt);
        const t = s.age / s.life;
        const heat = 1 - t;
        const r = 4 * heat + 0.4;
        const g = 2.6 * heat * heat + 0.1;
        const b = 1.2 * heat * heat * heat;
        const k = n * 6;
        pos[k] = s.p.x;
        pos[k + 1] = s.p.y;
        pos[k + 2] = s.p.z;
        pos[k + 3] = s.p.x - s.v.x * 0.035;
        pos[k + 4] = s.p.y - s.v.y * 0.035;
        pos[k + 5] = s.p.z - s.v.z * 0.035;
        col.set([r, g, b, r * 0.2, g * 0.2, b * 0.2], k);
        n++;
      }
      geo.setDrawRange(0, n * 2);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;

      for (const arc of arcs) {
        arc.life -= dt;
        arc.line.visible = arc.life > 0 && Math.random() < 0.85;
        if (!arc.line.visible) continue;
        const p = arc.line.geometry.attributes.position;
        const dir = new THREE.Vector3().subVectors(arc.b, arc.a);
        const len = dir.length();
        side.set(-dir.z, 0, dir.x).normalize();
        up.crossVectors(dir, side).normalize();
        for (let i = 0; i < MAX_ARC_POINTS; i++) {
          const t = i / (MAX_ARC_POINTS - 1);
          const amp = Math.sin(t * Math.PI) * len * 0.22;
          const q = arc.a.clone().addScaledVector(dir, t).addScaledVector(side, rnd() * amp).addScaledVector(up, rnd() * amp);
          p.setXYZ(i, q.x, q.y, q.z);
        }
        p.needsUpdate = true;
      }
    },
  };
}
