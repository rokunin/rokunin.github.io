import * as THREE from 'three';
import { DAMAGE, TRUSS } from '../layout.js';
import { box, rod, tube, v3 } from '../parts.js';
import { crackTo3D, decal, makeCrack, ribbon, stainTexture, statusLamp, weldBead } from './common.js';

// The four damage sites. Each exposes the same interface to the director:
//   point, normal          where the robot works and where the HUD marker sits
//   crack                  the shape the weld mini-game draws
//   stage(name, value)     live feedback from a mini-game (weld progress, arc level, …)
//   fix() / reset()        the repaired state and back
//   update(dt, time)       continuous effects (gas, frost, arcs) while broken

function weldStage(group, crack, centre, along, across, n, length, width) {
  const pts = crackTo3D(crack, centre, along, across, length, width);
  const dark = new THREE.Mesh(ribbon(pts, n, 0.012, 0.002), new THREE.MeshBasicMaterial({ color: 0x050505 }));
  const bead = weldBead(pts, n);
  group.add(dark, bead.mesh);
  return { pts, bead, dark };
}

function createBreach(mats, fx) {
  const group = new THREE.Group();
  const point = v3(...DAMAGE.breach);
  const n = v3(0, 1, 0);
  const crack = makeCrack(5);
  const along = v3(0, 0, 1);
  const across = v3(1, 0, 0);
  const scorch = decal(stainTexture('rgba(25,18,12,0.85)', 'rgba(25,18,12,0)', 3), 0.7, 0.55, point, n);
  group.add(scorch);
  const weld = weldStage(group, crack, point, along, across, n, 0.42, 0.12);
  // Petals of torn skin around the puncture.
  const petals = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.035), mats.aluminum);
    petal.material = mats.aluminum.clone();
    petal.material.side = THREE.DoubleSide;
    petal.position.copy(point).add(v3(Math.cos(a) * 0.03, 0.012, Math.sin(a) * 0.03));
    petal.rotation.set(-Math.PI / 2 + 0.9, a, 0);
    petals.add(petal);
  }
  group.add(petals);
  const patch = new THREE.Mesh(box(0.2, 0.012, 0.5), mats.aluminum);
  patch.position.copy(point).add(v3(0, 0.006, 0));
  patch.visible = false;
  group.add(patch);
  let leak = 1;
  let fixed = false;
  return {
    id: 'breach', group, point, normal: n, crack, label: 'ПРОБОЙ ОБШИВКИ',
    stage(name, value) {
      if (name === 'weld') {
        weld.bead.reveal(value);
        weld.bead.heat(1);
        leak = 1 - value * 0.9;
      }
    },
    weldPoint: (t) => weld.pts[Math.min(weld.pts.length - 1, Math.round(t * (weld.pts.length - 1)))],
    fix() {
      fixed = true;
      weld.bead.reveal(1);
      petals.visible = false;
      patch.visible = true;
    },
    reset() {
      fixed = false;
      leak = 1;
      weld.bead.reveal(0);
      petals.visible = true;
      patch.visible = false;
    },
    update(dt) {
      weld.bead.update(dt);
      if (!fixed) fx.particles.vent(point.clone().add(v3(0, 0.02, 0)), v3(0.15, 1, 0.1), dt, 240 * leak, 0.6 + leak);
    },
  };
}

function createCable(mats, fx) {
  const group = new THREE.Group();
  const point = v3(...DAMAGE.cable);
  const n = v3(0, 1, 0);
  const cx = TRUSS.x + 0.21;
  const cy = TRUSS.topY + 0.03;
  const endA = v3(cx, cy, point.z - 0.2);
  const endB = v3(cx, cy, point.z + 0.24);
  // Frayed copper strands at both ends.
  for (const [end, dir] of [[endA, 1], [endB, -1]]) {
    for (let i = 0; i < 7; i++) {
      const tip = end.clone().add(v3((Math.random() - 0.5) * 0.05, (Math.random() - 0.3) * 0.05, dir * (0.03 + Math.random() * 0.05)));
      group.add(new THREE.Mesh(rod(end, tip, 0.003, 4), mats.copper));
    }
  }
  const box1 = new THREE.Mesh(box(0.16, 0.1, 0.22), mats.paintGrey);
  box1.position.set(TRUSS.x - 0.16, TRUSS.topY + 0.05, point.z + 0.02);
  const lid = new THREE.Mesh(box(0.16, 0.01, 0.22), mats.paintGrey);
  lid.position.set(TRUSS.x - 0.25, TRUSS.topY + 0.14, point.z + 0.02);
  lid.rotation.z = 1.2;
  const lamp = statusLamp(v3(TRUSS.x - 0.16, TRUSS.topY + 0.105, point.z - 0.06));
  group.add(box1, lid, lamp.mesh);
  const bridge = new THREE.Mesh(tube([endA.clone().add(v3(0, 0, -0.04)), endA.clone().lerp(endB, 0.5).add(v3(0, 0.02, 0)), endB.clone().add(v3(0, 0, 0.04))], 0.024, { segments: 12 }), mats.cableOrange);
  const sleeve = new THREE.Mesh(rod(endA.clone().lerp(endB, 0.3), endA.clone().lerp(endB, 0.7), 0.032, 12), mats.copper);
  bridge.visible = false;
  sleeve.visible = false;
  group.add(bridge, sleeve);
  const crack = makeCrack(17, 9);
  let arcLevel = 1;
  let fixed = false;
  return {
    id: 'cable', group, point, normal: n, crack, label: 'ОБРЫВ КАБЕЛЯ СБ-2',
    stage(name, value) {
      if (name === 'wiring') {
        arcLevel = 1 - value * 0.7;
        if (value >= 1) {
          bridge.visible = true;
          arcLevel = 0.15;
        }
      }
      if (name === 'short') {
        fx.sparks.arc(endA, endB, 0.3);
        fx.sparks.shower(endA, v3(0, 1, 0), 40, 3);
      }
      if (name === 'weld') sleeve.visible = value > 0.05;
    },
    weldPoint: (t) => endA.clone().lerp(endB, 0.3 + t * 0.4),
    fix() {
      fixed = true;
      bridge.visible = sleeve.visible = true;
      lamp.set(true);
    },
    reset() {
      fixed = false;
      arcLevel = 1;
      bridge.visible = sleeve.visible = false;
      lamp.set(false);
    },
    update(dt, time) {
      lamp.update(time);
      if (fixed) return;
      if (Math.random() < dt * 5 * arcLevel) {
        fx.sparks.arc(endA, endB, 0.06 + Math.random() * 0.1);
        fx.sparks.shower(Math.random() < 0.5 ? endA : endB, v3(0, 1, 0), 6, 1.6);
      }
    },
  };
}

function createAntennaFault(mats, fx, dish) {
  const group = new THREE.Group();
  const point = v3(...DAMAGE.antenna);
  const n = v3(0, 0, 1);
  const housing = new THREE.Mesh(box(0.3, 0.26, 0.16), mats.gold);
  housing.position.copy(point).add(v3(0, 0, -0.06));
  const panel = new THREE.Mesh(box(0.22, 0.18, 0.01), mats.paintGrey);
  panel.position.copy(point).add(v3(0.17, -0.02, 0.06));
  panel.rotation.y = 1.1;
  const lamp = statusLamp(point.clone().add(v3(-0.1, 0.1, 0.03)));
  group.add(housing, panel, lamp.mesh);
  let error = 1;
  let fixed = false;
  return {
    id: 'antenna', group, point, normal: n, crack: makeCrack(29), label: 'РАССОГЛАСОВАНИЕ АНТЕННЫ',
    stage(name, value) {
      if (name === 'sync') error = 1 - value;
      if (name === 'short') fx.sparks.shower(point, v3(0, 0.4, 1), 30, 2.5);
    },
    weldPoint: () => point,
    fix() {
      fixed = true;
      error = 0;
      lamp.set(true);
      panel.rotation.y = 0;
      panel.position.copy(point).add(v3(0, 0, 0.025));
    },
    reset() {
      fixed = false;
      error = 1;
      lamp.set(false);
      panel.rotation.y = 1.1;
      panel.position.copy(point).add(v3(0.17, -0.02, 0.06));
    },
    update(dt, time) {
      lamp.update(time);
      dish.aim(error, time);
      if (!fixed && Math.random() < dt * 1.5) fx.sparks.shower(point.clone().add(v3(0, 0, 0.08)), v3(0, 0.3, 1), 8, 1.4);
    },
  };
}

function createCoolant(mats, fx) {
  const group = new THREE.Group();
  const point = v3(...DAMAGE.coolant);
  const n = v3(0, 1, 0);
  const top = point.y + 0.06;
  const unit = new THREE.Mesh(box(0.42, 0.16, 0.5), mats.paintGrey);
  unit.position.set(point.x + 0.08, top + 0.02, 0);
  const fins = new THREE.Mesh(box(0.3, 0.05, 0.42), mats.darkMetal);
  fins.position.set(point.x + 0.08, top + 0.12, 0);
  const stub = new THREE.Mesh(rod(v3(point.x - 0.12, top + 0.02, 0.2), v3(point.x - 0.2, top + 0.06, 0.26), 0.03, 10), mats.aluminum);
  const lamp = statusLamp(v3(point.x + 0.1, top + 0.11, -0.2));
  const frost = decal(stainTexture('rgba(235,242,255,0.9)', 'rgba(235,242,255,0)', 9), 0.9, 0.7, point.clone().add(v3(-0.25, 0, 0.15)), n, 0.9);
  group.add(unit, fins, stub, lamp.mesh, frost);
  const nozzle = v3(point.x - 0.21, top + 0.07, 0.27);
  let flow = 1;
  let fixed = false;
  return {
    id: 'coolant', group, point, normal: n, crack: makeCrack(43, 10), label: 'УТЕЧКА ОХЛАДИТЕЛЯ',
    stage(name, value) {
      if (name === 'weld') flow = 1 - value * 0.5;
      if (name === 'wiring' && value >= 1) flow = 0.35;
      if (name === 'sync') flow = 0.35 * (1 - value);
      if (name === 'short') fx.sparks.shower(point.clone().add(v3(0.1, 0.1, 0)), v3(0, 1, 0), 30, 2.5);
    },
    weldPoint: (t) => v3(point.x - 0.12 - t * 0.08, top + 0.03, 0.2 + t * 0.06),
    fix() {
      fixed = true;
      lamp.set(true);
    },
    reset() {
      fixed = false;
      flow = 1;
      frost.material.opacity = 0.9;
      lamp.set(false);
    },
    update(dt, time) {
      lamp.update(time);
      if (fixed) {
        frost.material.opacity = Math.max(0.25, frost.material.opacity - dt * 0.05);
        return;
      }
      if (flow > 0.02) fx.particles.frost(nozzle, v3(-0.7, 0.9, 0.6), dt, 70 * flow);
    },
  };
}

export function createDamageSites(mats, fx, dish) {
  const sites = {
    breach: createBreach(mats, fx),
    cable: createCable(mats, fx),
    antenna: createAntennaFault(mats, fx, dish),
    coolant: createCoolant(mats, fx),
  };
  for (const site of Object.values(sites)) {
    site.group.traverse((o) => {
      if (o.isMesh && !o.material.transparent) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }
  return sites;
}
