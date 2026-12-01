import { buildAntennaStatic, createDish } from './antenna.js';
import { buildCombat } from './combat.js';
import { createDamageSites } from './damage/sites.js';
import { buildGreebles, createLamps } from './greebles.js';
import { createHatch } from './hatch.js';
import { createMaterials } from './materials.js';
import { buildModules } from './modules.js';
import { createBatch } from './parts.js';
import { buildTruss } from './truss.js';

// The whole station: one merged mesh per material for everything static, plus the live
// parts (hatch, dish, lamps, damage sites).
export function createStation({ scene }, fx) {
  const mats = createMaterials();
  const batch = createBatch();
  buildModules(batch, mats);
  buildTruss(batch);
  buildCombat(batch, mats);
  buildGreebles(batch);
  buildAntennaStatic(batch);
  const hull = batch.build(mats);
  scene.add(hull);

  const dish = createDish(mats);
  const lamps = createLamps(mats);
  const hatch = createHatch(mats);
  scene.add(dish.group, lamps.group, hatch.group);
  const damage = createDamageSites(mats, fx, dish);
  for (const site of Object.values(damage)) scene.add(site.group);

  return {
    mats,
    hull,
    hatch,
    damage,
    reset() {
      for (const site of Object.values(damage)) site.reset();
      hatch.setOpen(0);
    },
    update({ dt, time }) {
      lamps.update(time);
      for (const site of Object.values(damage)) site.update(dt, time);
    },
  };
}
