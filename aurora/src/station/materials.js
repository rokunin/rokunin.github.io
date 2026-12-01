import * as THREE from 'three';
import { quality } from '../core/device.js';
import { paintHull } from './textures/paint.js';
import { paintBlanket, paintFoil, paintMetal, paintRadiator, paintSolar } from './textures/surfaces.js';

// Shared station materials. Tiling materials expect geometry UVs in metres; `tile` is the
// size in metres one texture repeat covers. Painted hull skins are made per module with
// paintedMaterial(), whose UVs are normalised over the module.
const std = (params) => new THREE.MeshStandardMaterial(params);

function tiled(maps, tile, params) {
  for (const key of ['map', 'normalMap', 'roughnessMap']) maps[key]?.repeat.set(1 / tile, 1 / tile);
  return std({ ...maps, aoMap: null, metalnessMap: maps.metalnessMap, roughness: 1, metalness: 1, ...params });
}

export function createMaterials() {
  const metal = paintMetal({ px: 256 });
  const emissive = (color, intensity) =>
    std({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });

  const m = {
    blanket: tiled(paintBlanket({ px: 512 }), 0.9, { color: 0xffffff, metalness: 1 }),
    blanketGrey: tiled(paintBlanket({ px: 512, seed: 21, tone: [150, 152, 148], cells: 3 }), 0.75, {}),
    gold: tiled(paintFoil({ px: 512 }), 0.55, { envMapIntensity: 1.4 }),
    silver: tiled(paintFoil({ px: 512, seed: 8, tint: [208, 212, 220] }), 0.5, { envMapIntensity: 1.2 }),
    solar: tiled(paintSolar({ px: 512 }), 0.8, { envMapIntensity: 1.6 }),
    radiator: tiled(paintRadiator({ px: 512 }), 1.2, {}),
    aluminum: tiled(metal, 0.4, { color: 0xd4d8dc }),
    darkMetal: tiled(paintMetal({ px: 256, seed: 4 }), 0.4, { color: 0x50545a }),
    frame: std({ color: 0xc9c6bc, roughness: 0.55, metalness: 0.3 }),
    paintGrey: std({ color: 0xb9bab4, roughness: 0.55, metalness: 0.05 }),
    olive: std({ color: 0x5b6150, roughness: 0.6, metalness: 0.1 }),
    handrail: std({ color: 0xd9a020, roughness: 0.45, metalness: 0.2 }),
    black: std({ color: 0x141518, roughness: 0.55, metalness: 0.3 }),
    rubber: std({ color: 0x0b0b0c, roughness: 0.92, metalness: 0 }),
    cable: std({ color: 0x2c2e31, roughness: 0.75, metalness: 0.1 }),
    cableOrange: std({ color: 0xc8571d, roughness: 0.6, metalness: 0.05 }),
    copper: std({ color: 0xc27a44, roughness: 0.3, metalness: 1 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x05080c, roughness: 0.04, metalness: 0, clearcoat: 1, envMapIntensity: 2.2, emissive: 0xffa458, emissiveIntensity: 0.35,
    }),
    solarBack: std({ color: 0xcfd0cc, roughness: 0.8, metalness: 0 }),
    windowGlow: emissive(0xffb86b, 2.2),
    lampRed: emissive(0xff2a12, 4),
    lampGreen: emissive(0x35ff6a, 6),
    lampWhite: emissive(0xfff4e0, 9),
    lampAmber: emissive(0xffa020, 6),
    hatchLight: emissive(0xffd8a0, 4),
  };
  for (const mat of Object.values(m)) mat.side = THREE.FrontSide;
  m.solar.side = THREE.DoubleSide;
  return m;
}

// Unique painted skin for one module (see textures/paint.js for the options).
export function paintedMaterial(options, params = {}) {
  const maps = paintHull({ px: quality.texture, ...options });
  return std({ ...maps, roughness: 1, metalness: 1, ...params });
}
