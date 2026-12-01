import * as THREE from 'three';
import { ANTENNA } from './layout.js';
import { box, handrail, rod, v3 } from './parts.js';

// High-gain antenna: mast and service platform go into the static batch; the gimbal and
// dish are a live group so the third repair can swing the dish back into alignment.
export const DISH_AIM = new THREE.Vector3(0.25, 0.62, 0.74).normalize();

export function buildAntennaStatic(batch) {
  const [bx, by, bz] = ANTENNA.base;
  const P = ANTENNA.platform;
  const [gx, gy, gz] = ANTENNA.gimbal;
  batch.add('darkMetal', rod(v3(bx, by - 0.05, bz), v3(bx, gy - 0.12, bz), 0.07, 12));
  batch.add('darkMetal', rod(v3(gx, gy - 0.2, bz), v3(gx, gy - 0.12, gz), 0.05, 10));
  batch.add('aluminum', box(0.3, 0.12, 0.3), new THREE.Matrix4().makeTranslation(bx, by + 0.05, bz));

  // Platform: a grating deck the robot lands on, with brackets back to the mast.
  batch.add('darkMetal', box(P.half * 2, 0.03, P.half * 2), new THREE.Matrix4().makeTranslation(P.x, P.y - 0.015, P.z));
  for (const s of [-1, 1]) {
    batch.add('aluminum', box(P.half * 2 + 0.04, 0.05, 0.04), new THREE.Matrix4().makeTranslation(P.x, P.y - 0.03, P.z + s * P.half));
    batch.add('aluminum', box(0.04, 0.05, P.half * 2 + 0.04), new THREE.Matrix4().makeTranslation(P.x + s * P.half, P.y - 0.03, P.z));
    batch.add('frame', rod(v3(bx + s * 0.05, by + 0.55, bz), v3(P.x + s * 0.35, P.y - 0.04, P.z + P.half - 0.05), 0.022, 6));
  }
  batch.add('frame', rod(v3(bx, by + 0.75, bz + 0.05), v3(P.x, P.y - 0.04, P.z - P.half + 0.05), 0.03, 8));
  batch.add('handrail', handrail(v3(P.x - P.half + 0.05, P.y, P.z + P.half - 0.03), v3(P.x + P.half - 0.05, P.y, P.z + P.half - 0.03), v3(0, 1, 0), 0.32, 0.014));
  batch.add('handrail', handrail(v3(P.x + P.half - 0.03, P.y, P.z + P.half - 0.08), v3(P.x + P.half - 0.03, P.y, P.z - P.half + 0.08), v3(0, 1, 0), 0.32, 0.014));
}

export function createDish(mats) {
  const group = new THREE.Group();
  group.position.fromArray(ANTENNA.gimbal);
  // Yoke (rotates in yaw) holding the dish (rotates in pitch).
  const yoke = new THREE.Group();
  group.add(yoke);
  const fork = new THREE.Mesh(box(0.5, 0.06, 0.08), mats.darkMetal);
  fork.position.y = 0.02;
  const armL = new THREE.Mesh(box(0.05, 0.32, 0.07), mats.darkMetal);
  armL.position.set(-0.24, 0.16, 0);
  const armR = armL.clone();
  armR.position.x = 0.24;
  yoke.add(fork, armL, armR);

  const tilt = new THREE.Group();
  tilt.position.y = 0.3;
  yoke.add(tilt);
  // Parabolic reflector opening toward local +Z, with feed horn on three struts.
  const R = ANTENNA.dish;
  const depth = 0.22;
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const r = (i / 16) * R;
    pts.push(new THREE.Vector2(r, (r * r * depth) / (R * R)));
  }
  const reflector = new THREE.LatheGeometry(pts, 48);
  reflector.rotateX(Math.PI / 2);
  const dish = new THREE.Mesh(reflector, new THREE.MeshStandardMaterial({ color: 0xe8e6de, roughness: 0.5, metalness: 0.15, side: THREE.DoubleSide }));
  dish.position.z = 0.05;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.018, 6, 64), mats.aluminum);
  rim.position.z = 0.05 + depth;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.12, 16).rotateX(Math.PI / 2), mats.gold);
  tilt.add(dish, rim, back);
  const focus = v3(0, 0, 0.05 + R * 0.62);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const foot = v3(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82, 0.05 + depth * 0.66);
    tilt.add(new THREE.Mesh(rod(foot, focus, 0.008, 5), mats.aluminum));
  }
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.14, 12).rotateX(Math.PI / 2), mats.black);
  horn.position.copy(focus);
  tilt.add(horn);
  group.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });

  // error 0 = aimed at DISH_AIM; 1 = the fault's misalignment.
  const miss = new THREE.Vector3(-0.55, 0.25, 0.45).normalize();
  const dir = new THREE.Vector3();
  function aim(error, time = 0) {
    dir.copy(DISH_AIM).lerp(miss, error).normalize();
    const wobble = error * 0.04 * Math.sin(time * 9);
    yoke.rotation.y = Math.atan2(dir.x, dir.z) + wobble;
    tilt.rotation.x = -Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
  }
  aim(1);
  return { group, aim };
}
