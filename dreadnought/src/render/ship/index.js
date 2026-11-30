import * as THREE from 'three';
import { SHIP } from '../../config.js';

// STUB — replaced by the ship agent.
export function createShip({ scene }) {
  const group = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(SHIP.length, SHIP.deckY - SHIP.keelY, SHIP.halfBeamStern * 2),
    new THREE.MeshStandardMaterial({ color: 0x8a8f96, flatShading: true }),
  );
  box.castShadow = box.receiveShadow = true;
  group.add(box);
  scene.add(group);
  return { group, update({ state }) { group.rotation.z = state.heading; } };
}
