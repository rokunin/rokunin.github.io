import { THREE as T } from '../three.js';
import { GS } from '../game/state.ts';
import { atmosphere } from './atmosphere.ts';
import { wetRoad } from './rain.ts';
import { videoMenu } from './videoMenu.ts';
import type { Video } from './videoSettings.ts';

const profiles = {
  Storm:  { sky: 0x9bc3ff, ground: 0x443463, sun: 0xa2b4ff, rim: 0x47e9ff, warm: 0xff9637, cool: 0x32cbff, fill: .34, key: .61, edge: .46, exposure: 1.94 },
  Sunset: { sky: 0x9aaeff, ground: 0x653456, sun: 0xff9965, rim: 0x61dfff, warm: 0xffab48, cool: 0x50caff, fill: .40, key: 1.2, edge: .40, exposure: 1.84 },
  Neon:   { sky: 0x82bbff, ground: 0x542a88, sun: 0xb782fa, rim: 0xf456af, warm: 0xff4b8f, cool: 0x24fbd6, fill: .32, key: .58, edge: .49, exposure: 1.88 },
};

// Edit the shared finishes in place, so vehicle copies inherit switches and
// the game keeps writing the damage flash to the same paint material.
function buggyPaint({ paint, paint2, metal, glass }) {
  const finishes = [
    { m: paint, color: 0x1b4255, rough: .38, steel: .33 },
    { m: paint2, color: 0xff6617, rough: .31, steel: .33 },
    { m: metal, color: 0xb7ccc9, rough: .38, steel: .76 },
    { m: glass, color: 0x117d93, rough: .24, steel: .44 },
  ].map(f => ({ ...f, base: f.m.color.clone(), roughness: f.m.roughness, metalness: f.m.metalness }));
  const rust = paint2.emissive.clone();
  return (on: boolean) => {
    for (const f of finishes) {
      if (on) f.m.color.setHex(f.color);
      else f.m.color.copy(f.base);
      f.m.roughness = on ? f.rough : f.roughness;
      f.m.metalness = on ? f.steel : f.metalness;
    }
    if (on) paint2.emissive.copy(paint2.color).multiplyScalar(.32);
    else paint2.emissive.copy(rust);
  };
}

// Under the spinning tyre, so steering, suspension and remote clones carry
// the tread with them. Visibility is shared by the cloned materials.
function wheelDetails(wheels) {
  const rubber = new T.MeshStandardMaterial({ color: 0x20232b, roughness: .8 });
  const enamel = new T.MeshStandardMaterial({ color: 0xff731a, emissive: 0x591800, roughness: .35, metalness: .45 });
  const rim = new T.TorusGeometry(.302, .033, 5, 16);
  const tread = new T.BoxGeometry(.444, .064, .125);
  const block = new T.Object3D();
  for (const { pivot, mesh } of wheels) {
    const ring = new T.Mesh(rim, enamel);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = Math.sign(pivot.position.x) * .23;
    const blocks = new T.InstancedMesh(tread, rubber, 16);
    for (let j = 0; j < 16; j++) {
      const a = j * Math.PI / 8;
      block.position.set(0, .499 * Math.cos(a), .499 * Math.sin(a));
      block.rotation.x = a;
      block.updateMatrix();
      blocks.setMatrixAt(j, block.matrix);
    }
    mesh.add(ring, blocks);
  }
  return (on: boolean) => { rubber.visible = enamel.visible = on; };
}

export function createGraphics(game, ground, sky, rim, finishes) {
  if (!GS.composer || game.HX?.classic) return () => {};
  const { sun, renderer, LIGHT } = game;
  const bloom = GS.bloomPass, grade = GS.gradePass.uniforms;
  const original = {
    sky: sky.color.clone(), ground: sky.groundColor.clone(), sun: sun.color.clone(), rim: rim.color.clone(),
    fill: sky.intensity, key: sun.intensity, edge: rim.intensity, radius: sun.shadow.radius,
    bloom: { strength: bloom.strength, radius: bloom.radius, threshold: bloom.threshold },
    exposure: grade.exposure.value, hue: grade.hueKeep.value,
  };
  const paint = buggyPaint(finishes);
  let road: ReturnType<typeof wetRoad>, air: ReturnType<typeof atmosphere>, settings: Video;
  let wheels: ReturnType<typeof wheelDetails>;
  videoMenu(game.COARSE, v => {
    settings = v;
    if (!v.enabled && !road) return;
    road ??= wetRoad(game, ground);
    air ??= atmosphere(game);
    const p = profiles[v.mode];
    if (v.enabled) {
      sky.color.setHex(p.sky);
      sky.groundColor.setHex(p.ground);
      sun.color.setHex(p.sun);
      rim.color.setHex(p.rim);
      sky.intensity = p.fill * LIGHT;
      sun.intensity = p.key * LIGHT;
      rim.intensity = p.edge * LIGHT;
    } else {
      sky.color.copy(original.sky);
      sky.groundColor.copy(original.ground);
      sun.color.copy(original.sun);
      rim.color.copy(original.rim);
      sky.intensity = original.fill;
      sun.intensity = original.key;
      rim.intensity = original.edge;
    }
    sun.shadow.radius = v.enabled ? 3 : original.radius;
    renderer.shadowMap.needsUpdate = true;
    Object.assign(bloom, v.enabled ? { strength: .32, radius: .34, threshold: .91 } : original.bloom);
    grade.exposure.value = v.enabled ? p.exposure : original.exposure;
    grade.hueKeep.value = v.enabled ? .78 : original.hue;
    paint(v.enabled && v.paint);
    if (v.enabled && v.paint) wheels ??= wheelDetails(game.wheels);
    if (wheels) wheels(v.enabled && v.paint);
    air.apply(v, p.warm, p.cool);
    road.apply(v);
  });
  return function updateGraphics() {
    if (!settings.enabled) return;
    road.update(settings);
    air.update(settings);
  };
}
