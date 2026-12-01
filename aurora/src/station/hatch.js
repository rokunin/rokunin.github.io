import * as THREE from 'three';
import { HATCH, MODULES } from './layout.js';
import { box } from './parts.js';

// The robot service hatch on top of the airlock. The shaft is drawn behind an invisible
// depth-only cap at the opening: the shaft shows through, the hull around the opening
// does not draw over it, and a robot still inside the shaft stays hidden until it rises
// through the opening.
export function createHatch(mats) {
  const group = new THREE.Group();
  const s = HATCH.size;
  const top = MODULES.airlock.r;
  group.position.set(HATCH.x, top, 0);

  const shaftMat = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.7, metalness: 0.4, side: THREE.BackSide });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(s, HATCH.depth, s), shaftMat);
  shaft.position.y = -HATCH.depth / 2 + 0.002;
  shaft.renderOrder = -3;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(s * 0.8, 0.06), mats.hatchLight);
  glow.position.set(0, -HATCH.depth + 0.12, -s / 2 + 0.005);
  glow.renderOrder = -3;
  const glow2 = glow.clone();
  glow2.position.z = s / 2 - 0.005;
  glow2.rotation.y = Math.PI;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), mats.hatchLight.clone());
  floor.material.emissiveIntensity = 0.6;
  floor.position.y = -HATCH.depth + 0.004;
  floor.renderOrder = -3;
  const mask = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false }));
  mask.position.y = 0.004;
  mask.renderOrder = -2;
  group.add(shaft, glow, glow2, floor, mask);

  // Raised coaming around the opening, hazard-painted.
  const coaming = new THREE.Group();
  for (const [w, d, x, z] of [[s + 0.12, 0.06, 0, s / 2 + 0.03], [s + 0.12, 0.06, 0, -s / 2 - 0.03], [0.06, s, s / 2 + 0.03, 0], [0.06, s, -s / 2 - 0.03, 0]]) {
    const part = new THREE.Mesh(box(w, 0.09, d), mats.darkMetal);
    part.position.set(x, 0.0, z);
    coaming.add(part);
  }
  group.add(coaming);

  // Lid hinged on its −X edge; it swings up and over toward the bow.
  const hinge = new THREE.Group();
  hinge.position.set(-s / 2 - 0.03, 0.045, 0);
  const lid = new THREE.Mesh(box(s + 0.06, 0.035, s + 0.06), mats.paintGrey);
  lid.position.set(s / 2 + 0.03, 0.018, 0);
  const handle = new THREE.Mesh(box(0.2, 0.03, 0.03), mats.handrail);
  handle.position.set(s * 0.75, 0.05, 0);
  const stripe = new THREE.Mesh(box(s * 0.8, 0.003, 0.035), mats.lampAmber);
  stripe.material = mats.lampAmber.clone();
  stripe.material.emissiveIntensity = 0;
  stripe.position.set(s / 2, 0.037, 0);
  hinge.add(lid, handle, stripe);
  group.add(hinge);

  group.traverse((o) => {
    if (o.isMesh && o !== mask) {
      o.castShadow = o.renderOrder === 0;
      o.receiveShadow = true;
    }
  });

  return {
    group,
    // 0 closed … 1 fully open (about 115°).
    setOpen(t) {
      hinge.rotation.z = t * 2.0;
    },
    setWarning(on) {
      stripe.material.emissiveIntensity = on ? 1.6 : 0;
    },
    // Bottom of the shaft in station space, where a robot waits before climbing out.
    bottom: new THREE.Vector3(HATCH.x, top - HATCH.depth + 0.05, 0),
    top: new THREE.Vector3(HATCH.x, top, 0),
  };
}
