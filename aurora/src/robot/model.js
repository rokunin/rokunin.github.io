import * as THREE from 'three';
import { ROBOT } from '../config.js';
import { STENCIL_FONT, star } from '../station/textures/paint.js';

// Meshes of the repair robot. Robot frame: +Z forward, +Y up, +X is the robot's left.
// Leg order everywhere: 0 front-left (ПЛ), 1 front-right (ПП), 2 rear-left (ЗЛ), 3 rear-right (ЗП).
export const LEG_SIGNS = [[1, 1], [-1, 1], [1, -1], [-1, -1]]; // [x sign, z sign]
export const HIP = (i) => new THREE.Vector3(LEG_SIGNS[i][0] * 0.12, -0.01, LEG_SIGNS[i][1] * 0.14);
export const HOME = (i) => new THREE.Vector3(LEG_SIGNS[i][0] * 0.27, 0, LEG_SIGNS[i][1] * 0.28);

function roundedSlab(w, h, d, r) {
  const shape = new THREE.Shape();
  const x = w / 2 - r;
  const z = d / 2 - r;
  shape.moveTo(-x, -d / 2);
  shape.lineTo(x, -d / 2);
  shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -z);
  shape.lineTo(w / 2, z);
  shape.quadraticCurveTo(w / 2, d / 2, x, d / 2);
  shape.lineTo(-x, d / 2);
  shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, z);
  shape.lineTo(-w / 2, -z);
  shape.quadraticCurveTo(-w / 2, -d / 2, -x, -d / 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, h / 2, 0);
  return geo;
}

function nameTexture(name) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#c8501c';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#f1e9d8';
  g.font = `bold 62px ${STENCIL_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, 150, 66);
  star(g, 34, 64, 46);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#1b1a17' : '#e0b02a';
    g.fillRect(i * 32, 0, 32, 10);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRobotModel() {
  const paint = new THREE.MeshStandardMaterial({ color: 0xc8501c, roughness: 0.45, metalness: 0.15 });
  const chassis = new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.5, metalness: 0.7 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xaeb3b8, roughness: 0.3, metalness: 1 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.9 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xc27a44, roughness: 0.35, metalness: 1 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff2010, emissiveIntensity: 6 });
  const lens = new THREE.MeshPhysicalMaterial({ color: 0x081018, roughness: 0.05, clearcoat: 1, envMapIntensity: 2.5 });
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 4, 8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const decalMat = new THREE.MeshStandardMaterial({ map: nameTexture('РЕМ-1'), roughness: 0.5, metalness: 0.1 });

  const body = new THREE.Group();
  const shell = new THREE.Mesh(roundedSlab(0.28, 0.05, 0.36, 0.06), paint);
  shell.position.y = 0.025;
  const belly = new THREE.Mesh(roundedSlab(0.24, 0.045, 0.32, 0.05), chassis);
  belly.position.y = -0.025;
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.085).rotateX(-Math.PI / 2), decalMat);
  decal.position.set(0, 0.0625, -0.02);
  decal.rotation.y = Math.PI;
  body.add(shell, belly, decal);

  // Pneumatic tanks, a whip antenna and a radiator comb on the back.
  for (const x of [-0.06, 0.06]) {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.11, 6, 12).rotateX(Math.PI / 2), steel);
    tank.position.set(x, 0.082, -0.1);
    body.add(tank);
  }
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.004, 0.22, 4), steel);
  whip.position.set(-0.1, 0.17, -0.13);
  whip.rotation.z = 0.15;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), eyeMat);
  tip.position.set(-0.117, 0.28, -0.13);
  body.add(whip, tip);
  for (let i = 0; i < 5; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.022, 0.07), chassis);
    fin.position.set(0.04 + i * 0.012, 0.07, 0.06);
    body.add(fin);
  }

  // Camera head with the red eye.
  const head = new THREE.Group();
  head.position.set(0, 0.04, 0.17);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.06), chassis);
  const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.03, 16).rotateX(Math.PI / 2), lens);
  eye.position.set(0.02, 0.005, 0.04);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 6, 16), steel);
  ring.position.set(0.02, 0.005, 0.056);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), eyeMat);
  lamp.position.set(-0.035, 0.012, 0.033);
  head.add(neck, eye, ring, lamp);
  body.add(head);

  // Hip actuators and nozzles; nozzles point out and slightly up from each corner.
  const nozzles = [];
  for (let i = 0; i < 4; i++) {
    const [sx, sz] = LEG_SIGNS[i];
    const hip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12).rotateZ(Math.PI / 2), chassis);
    hip.position.copy(HIP(i));
    body.add(hip);
    const dir = new THREE.Vector3(sx, 0.35, sz * 0.6).normalize();
    const pos = new THREE.Vector3(sx * 0.105, 0.03, sz * 0.18);
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.017, 0.03, 10, 1, true), steel);
    noz.material = steel;
    noz.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    noz.position.copy(pos);
    body.add(noz);
    nozzles.push({ pos, dir });
  }
  const mainNozzle = { pos: new THREE.Vector3(0, -0.05, 0), dir: new THREE.Vector3(0, -1, 0) };
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.025, 12, 1, true), steel);
  bell.position.set(0, -0.055, 0);
  body.add(bell);

  // Legs: built in world space by the leg solver each frame.
  const legParts = [];
  for (let i = 0; i < 4; i++) {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.03, ROBOT.upperLeg, 0.026).translate(0, ROBOT.upperLeg / 2, 0), paint);
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, ROBOT.upperLeg * 0.8, 6).translate(0.022, ROBOT.upperLeg * 0.45, 0), steel);
    upper.add(piston);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.015, ROBOT.lowerLeg, 8).translate(0, ROBOT.lowerLeg / 2, 0), chassis);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), steel);
    const foot = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.014, 16), rubber);
    pad.position.y = 0.007;
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 16).rotateX(Math.PI / 2), copper);
    coil.position.y = 0.017;
    foot.add(pad, coil);
    legParts.push({ upper, lower, knee, foot });
  }

  // Manipulator: shoulder under the head, two links and the torch.
  const arm = {
    base: new THREE.Vector3(0, -0.02, 0.15),
    a: new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.19).translate(0, 0, 0.095), steel),
    b: new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.17).translate(0, 0, 0.085), chassis),
    torch: new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, 0.05, 8).rotateX(Math.PI / 2).translate(0, 0, 0.025), copper),
    flame: new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 10).rotateX(Math.PI / 2).translate(0, 0, 0.07), flameMat),
  };
  arm.torch.add(arm.flame);
  arm.flame.visible = false;

  const all = [body, ...legParts.flatMap((l) => [l.upper, l.lower, l.knee, l.foot]), arm.a, arm.b, arm.torch];
  for (const root of all) {
    root.traverse((o) => {
      if (o.isMesh && o.material !== flameMat) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }

  return {
    body,
    legParts,
    nozzles,
    mainNozzle,
    arm,
    eyeMat,
    setName(name) {
      decalMat.map.dispose();
      decalMat.map = nameTexture(name);
      decalMat.needsUpdate = true;
    },
  };
}
