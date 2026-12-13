import { THREE as T } from '../three.js';

// Two banks of lamps, attached to real pillars. Their visibility follows
// destruction, including remote events. Don't add a Three light per pillar.
export const maxLights = 6;
export function floodlights(game) {
  const fixtures = [];
  const housing = new T.MeshStandardMaterial({ color: 0x273446, metalness: .6, roughness: .4 });
  const lamp = [new T.MeshBasicMaterial(), new T.MeshBasicMaterial()];
  const casing = new T.BoxGeometry(1.48, .55, .46);
  const rail = new T.BoxGeometry(.16, .16, 1.6);
  const cell = new T.BoxGeometry(.58, .29, .16);
  for (const o of game.obstacles) {
    if (!o.pillar) continue;
    const bank = fixtures.length % 2, group = new T.Group();
    const bracket = new T.Mesh(rail, housing);
    bracket.position.z = -.79;
    group.add(bracket);
    const head = new T.Mesh(casing, housing);
    head.rotation.x = .49;
    group.add(head);
    for (const x of [-.35, .35]) {
      const bulb = new T.Mesh(cell, lamp[bank]);
      bulb.position.set(x, 0, .24);
      head.add(bulb);
    }
    group.position.set(0, .12*o.h, o.hz + .9);
    group.visible = false;
    o.mesh.add(group);
    const pos = group.getWorldPosition(new T.Vector3());
    fixtures.push({ group, pos, o, bank, dist: 0 });
  }
  const sources = Array.from({ length: maxLights }, () => new T.Vector4());
  function apply(on: boolean, warm: number, cool: number) {
    lamp[0].color.setHex(warm).multiplyScalar(5);
    lamp[1].color.setHex(cool).multiplyScalar(4);
    for (const f of fixtures) f.group.visible = on;
  }
  const clip = new T.Vector3();
  function update() {
    // Cull before shading. Leave room for the pool and its halo at the edge.
    const c = game.camera;
    const limitX = 1 + 20*c.zoom/(c.right-c.left), limitY = 1 + 20*c.zoom/(c.top-c.bottom);
    for (const f of fixtures) {
      clip.copy(f.pos).project(c);
      f.dist = f.o.mesh.visible && Math.abs(clip.x) < limitX && Math.abs(clip.y) < limitY
        ? f.pos.distanceToSquared(game.camFocus) : Infinity;
    }
    fixtures.sort((a, b) => a.dist - b.dist);
    let count = 0;
    for (const f of fixtures) {
      if (count === maxLights || !Number.isFinite(f.dist)) break;
      sources[count++].set(f.pos.x, f.pos.y, f.pos.z, f.bank);
    }
    return count;
  }
  return { sources, apply, update };
}
