import * as THREE from 'three';
import { clamp, damp, noise1 } from '../core/math.js';
import { CAMERAS } from './list.js';

// Drives the one render camera from whichever surveillance camera is live. Every camera
// (live or not) keeps tracking its subject on a pan/tilt servo with limited speed and a
// little lag, so cameras seen in another feed turn too. The live one hides its own housing.
const DEG = Math.PI / 180;
const MAX_RATE = 0.9; // rad/s servo speed
const ZOOM_HALF_LIFE = 0.5;

function createMount(scene, def, mats) {
  const group = new THREE.Group();
  group.position.fromArray(def.pos);
  scene.add(group);
  if (def.anchor) {
    const a = new THREE.Vector3().fromArray(def.anchor);
    const b = new THREE.Vector3().fromArray(def.pos).add(new THREE.Vector3(0, -0.09, 0));
    const len = a.distanceTo(b);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, len, 8), mats.frame);
    arm.position.copy(a).add(b).multiplyScalar(0.5).sub(group.position);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.14), mats.darkMetal);
    foot.position.copy(a).sub(group.position);
    group.add(arm, foot);
  }
  const pan = new THREE.Group();
  const tilt = new THREE.Group();
  pan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 12), mats.darkMetal));
  pan.children[0].position.y = -0.07;
  pan.add(tilt);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.24), mats.paintGrey);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.012, 0.16), mats.darkMetal);
  hood.position.set(0, 0.056, 0.06);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16).rotateX(Math.PI / 2), mats.glass);
  lens.position.z = 0.125;
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), mats.lampRed);
  led.position.set(0.04, 0.035, 0.121);
  tilt.add(housing, hood, lens, led);
  group.add(pan);
  group.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  return { group, pan, tilt, head: [housing, hood, lens, led] };
}

export function createCameraRig({ scene, camera }, mats) {
  const cams = {};
  for (const [key, def] of Object.entries(CAMERAS)) {
    const mount = def.distant ? null : createMount(scene, def, mats);
    const idle = new THREE.Vector3().fromArray(def.idle);
    const pos = new THREE.Vector3().fromArray(def.pos);
    const d = idle.clone().sub(pos).normalize();
    cams[key] = {
      key, def, mount, pos,
      yaw: Math.atan2(d.x, d.z),
      pitch: Math.asin(d.y),
      yawRate: 0,
      pitchRate: 0,
      fov: def.fov[1],
    };
  }

  let live = cams.KN01;
  // What every camera frames: a target point, the subject radius and how much of the frame
  // height it should fill. Offset is the subject's wanted position in NDC (layout-driven).
  const subject = { point: () => new THREE.Vector3().fromArray(live.def.idle), radius: () => 1, fill: 0.5, rate: MAX_RATE };
  const offset = new THREE.Vector2(-0.3, 0);
  const tmp = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  let shake = 0;

  function aimAngles(cam, target, fovDeg) {
    tmp.copy(target).sub(cam.pos);
    const dist = tmp.length();
    tmp.normalize();
    let yaw = Math.atan2(tmp.x, tmp.z);
    let pitch = Math.asin(clamp(tmp.y, -1, 1));
    // Shift the aim so the subject lands at `offset` on screen instead of the centre.
    const vHalf = (fovDeg * DEG) / 2;
    const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
    yaw += Math.atan(Math.tan(hHalf) * offset.x) * (cam === live ? 1 : 0);
    pitch -= Math.atan(Math.tan(vHalf) * offset.y) * (cam === live ? 1 : 0);
    return { yaw, pitch, dist };
  }

  function servo(cam, dt) {
    const target = subject.point();
    const dist = target.distanceTo(cam.pos);
    const r = subject.radius();
    const [lo, hi] = cam.def.fov;
    const wantFov = clamp((2 * Math.atan(r / (dist * subject.fill))) / DEG, lo, hi);
    cam.fov = damp(cam.fov, wantFov, ZOOM_HALF_LIFE, dt);
    const { yaw, pitch } = aimAngles(cam, target, cam.fov);
    let dy = yaw - cam.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const dp = pitch - cam.pitch;
    // Critically damped approach capped at the servo speed.
    const rate = subject.rate;
    cam.yawRate = damp(cam.yawRate, clamp(dy * 4, -rate, rate), 0.08, dt);
    cam.pitchRate = damp(cam.pitchRate, clamp(dp * 4, -rate, rate), 0.08, dt);
    cam.yaw += cam.yawRate * dt;
    cam.pitch = clamp(cam.pitch + cam.pitchRate * dt, -1.45, 1.45);
    if (cam.mount) {
      cam.mount.pan.rotation.y = cam.yaw;
      cam.mount.tilt.rotation.x = -cam.pitch;
    }
  }

  return {
    cams,
    get live() {
      return live;
    },
    subject,
    offset,
    setLive(key, { snap = true } = {}) {
      if (live?.mount) live.mount.group.visible = true;
      live = cams[key];
      if (live.mount) live.mount.group.visible = false;
      if (snap) {
        const { yaw, pitch } = aimAngles(live, subject.point(), live.fov);
        live.yaw = yaw;
        live.pitch = pitch;
        live.yawRate = live.pitchRate = 0;
      }
    },
    // Frame a subject: point() → Vector3, radius (number or fn), fill (0..1 of frame height).
    frame({ point, radius = 0.35, fill = 0.14, rate = MAX_RATE }) {
      subject.point = point;
      subject.radius = typeof radius === 'function' ? radius : () => radius;
      subject.fill = fill;
      subject.rate = rate;
    },
    kick(amount = 1) {
      shake = Math.max(shake, amount);
    },
    update({ dt, time }) {
      for (const cam of Object.values(cams)) servo(cam, dt);
      shake = Math.max(0, shake - dt * 2.5);
      const jitter = 0.0006 + shake * 0.01;
      euler.set(
        live.pitch + noise1(time * 23, 1) * jitter + noise1(time * 0.3, 7) * 0.002,
        live.yaw + noise1(time * 21, 2) * jitter + noise1(time * 0.25, 8) * 0.002,
        noise1(time * 19, 3) * jitter * 0.5,
      );
      camera.position.copy(live.pos);
      // The camera looks down its −Z, so it faces (yaw, pitch) with a half turn added to yaw.
      euler.y += Math.PI;
      camera.quaternion.setFromEuler(euler);
      if (Math.abs(camera.fov - live.fov) > 0.01) {
        camera.fov = live.fov;
        camera.updateProjectionMatrix();
      }
    },
  };
}
