import * as THREE from 'three';

type V3 = [number, number, number];

/** Joint positions; index 0 = left (-X), 1 = right (+X). Forward is -Z. */
export interface RiderPose {
  hip: V3;
  chest: V3;
  head: V3;
  elbow: [V3, V3];
  hand: [V3, V3];
  knee: [V3, V3];
  foot: [V3, V3];
}

export interface RiderMaterials {
  suit: THREE.Material;
  accent: THREE.Material;
  dark: THREE.Material;
  helmet: THREE.Material;
  visor: THREE.Material;
  stripe: THREE.Material;
}

export interface Rider {
  group: THREE.Group;
  head: THREE.Group;
  pose: (p: RiderPose) => void;
}

const UP = new THREE.Vector3(0, 1, 0);

export function createRider(m: RiderMaterials): Rider {
  const group = new THREE.Group();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();

  const add = <T extends THREE.Object3D>(o: T, parent: THREE.Object3D = group): T => {
    o.castShadow = true;
    parent.add(o);
    return o;
  };

  /** A rounded limb of unit height that gets stretched between two joints. */
  const limb = (r0: number, r1: number, mat: THREE.Material) => {
    const mesh = add(new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 10), mat));
    const joint = add(new THREE.Mesh(new THREE.SphereGeometry(r1, 10, 8), mat));
    return (from: V3, to: V3) => {
      a.set(...from);
      b.set(...to);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      joint.position.copy(b);
      b.sub(a);
      mesh.scale.y = b.length();
      mesh.quaternion.setFromUnitVectors(UP, b.normalize());
    };
  };

  const ball = (r: number, mat: THREE.Material) =>
    add(new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat));

  const torso = limb(0.115, 0.155, m.suit);
  const neck = limb(0.055, 0.05, m.dark);
  const pelvis = ball(0.13, m.suit);
  pelvis.scale.set(1.15, 0.8, 1);

  const sides = [-1, 1].map(() => ({
    shoulder: limb(0.08, 0.075, m.accent),
    upperArm: limb(0.068, 0.052, m.suit),
    forearm: limb(0.05, 0.038, m.suit),
    hand: ball(0.045, m.accent),
    hipJoint: limb(0.09, 0.085, m.suit),
    thigh: limb(0.092, 0.068, m.suit),
    shin: limb(0.066, 0.048, m.suit),
    kneePad: ball(0.062, m.dark),
    boot: add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.22), m.dark)),
  }));

  const head = new THREE.Group();
  group.add(head);
  const shell = add(new THREE.Mesh(new THREE.SphereGeometry(0.142, 18, 16), m.helmet), head);
  shell.scale.set(0.95, 1, 1.1);
  const stripe = add(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.19, 0.26), m.stripe), head);
  stripe.position.set(0, 0.055, 0.02);
  const visor = add(
    new THREE.Mesh(
      new THREE.SphereGeometry(
        0.147, 16, 10, -Math.PI * 0.5 - 0.92, 1.84, Math.PI * 0.33, Math.PI * 0.27,
      ),
      m.visor,
    ),
    head,
  );
  visor.position.z = -0.012;

  const pose = (p: RiderPose) => {
    torso(p.hip, p.chest);
    neck(p.chest, p.head);
    pelvis.position.set(...p.hip);
    head.position.set(...p.head);
    sides.forEach((s, i) => {
      const x = i === 0 ? -1 : 1;
      const shoulder: V3 = [p.chest[0] + x * 0.19, p.chest[1] + 0.02, p.chest[2]];
      const hipJoint: V3 = [p.hip[0] + x * 0.1, p.hip[1], p.hip[2]];
      s.shoulder(p.chest, shoulder);
      s.upperArm(shoulder, p.elbow[i]);
      s.forearm(p.elbow[i], p.hand[i]);
      s.hand.position.set(...p.hand[i]);
      s.hipJoint(p.hip, hipJoint);
      s.thigh(hipJoint, p.knee[i]);
      s.shin(p.knee[i], p.foot[i]);
      s.kneePad.position.set(...p.knee[i]);
      s.boot.position.set(p.foot[i][0], p.foot[i][1], p.foot[i][2] - 0.04);
    });
  };

  return { group, head, pose };
}

/** Seated on the bike. `lean` + = left, `speed` 0..1, `brake` 0..1, `footDown` 0..1. */
export function seatedPose(lean: number, speed: number, brake: number, footDown: number): RiderPose {
  const shift = -lean * 0.14;
  const tuck = speed * (1 - brake);
  const chest: V3 = [shift * 1.5, 0.4 - tuck * 0.09 + brake * 0.05, -0.15 - tuck * 0.1 + brake * 0.06];
  const side = (x: -1 | 1) => {
    const inner = Math.max(0, x * -lean - 0.15);
    const down = x === -1 ? footDown : 0;
    return {
      elbow: [x * 0.31 + shift, chest[1] - 0.17 + brake * 0.02, chest[2] - 0.2] as V3,
      hand: [x * 0.31, 0.21, -0.66] as V3,
      knee: [
        x * (0.2 + inner * 0.4 + down * 0.1),
        -0.02 - inner * 0.1 - down * 0.14,
        -0.3 + down * 0.06,
      ] as V3,
      foot: [x * (0.23 + down * 0.17), -0.34 - down * 0.43, -down * 0.1] as V3,
    };
  };
  const l = side(-1);
  const r = side(1);
  return {
    hip: [shift, 0.06, 0.07],
    chest,
    head: [shift * 1.9, chest[1] + 0.23, chest[2] - 0.11],
    elbow: [l.elbow, r.elbow],
    hand: [l.hand, r.hand],
    knee: [l.knee, r.knee],
    foot: [l.foot, r.foot],
  };
}

/** Standing / walking on the ground (y = 0). `swing` 0..1 is the stride amount. */
export function walkingPose(phase: number, swing: number): RiderPose {
  const s = Math.sin(phase) * swing;
  const bob = Math.abs(Math.cos(phase)) * swing * 0.03;
  const side = (x: -1 | 1) => {
    const step = s * x;
    const lift = Math.max(0, Math.cos(phase) * x) * swing * 0.12;
    return {
      elbow: [x * 0.27, 1.05 + bob, step * 0.14] as V3,
      hand: [x * 0.28, 0.8 + bob, step * 0.28] as V3,
      knee: [x * 0.11, 0.5 + lift * 0.5, -step * 0.18 - lift * 0.3] as V3,
      foot: [x * 0.12, 0.06 + lift, -step * 0.36] as V3,
    };
  };
  const l = side(-1);
  const r = side(1);
  return {
    hip: [0, 0.92 + bob, 0],
    chest: [0, 1.34 + bob, -swing * 0.04],
    head: [0, 1.6 + bob, -swing * 0.05],
    elbow: [l.elbow, r.elbow],
    hand: [l.hand, r.hand],
    knee: [l.knee, r.knee],
    foot: [l.foot, r.foot],
  };
}
