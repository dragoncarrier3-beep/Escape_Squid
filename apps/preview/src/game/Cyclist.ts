import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { Kit, painted } from '../world/kit';

const WHEEL = 0.34, AXLE_BACK = 0.44, AXLE_FRONT = -0.6;
const CRANK = new THREE.Vector3(0, 0.29, 0.02), CRANK_LENGTH = 0.17;
const HIP = new THREE.Vector3(0, 0.985, 0.27);

type V3 = [number, number, number];
const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), r = new THREE.Quaternion();

/** Detailed city bicycle and rider. Feet and hands are solved onto the pedals and grips. Faces -Z. */
export class Cyclist {
  readonly group = new THREE.Group();
  private bike = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  private crank: THREE.Mesh;
  private pedals: THREE.Mesh[] = [];
  private bones: Record<string, THREE.Object3D> = {};
  private rest = new Map<THREE.Object3D, THREE.Quaternion>();
  private model: THREE.Object3D;
  private phase = 0;
  private roll = 0;

  constructor(gltf: GLTF) {
    const metal = painted({ roughness: 0.28, metalness: 0.45 });
    const frame = new Kit(), red = '#ff624d', dark = '#1d2733', silver = '#d9dfe3';
    const seat: V3 = [0, 0.8, 0.22], head: V3 = [0, 0.82, -0.38], low: V3 = [0, 0.66, -0.42], bb: V3 = [CRANK.x, CRANK.y, CRANK.z];
    frame.rod(bb, seat, 0.02, red).rod(seat, head, 0.019, red).rod(bb, low, 0.025, red).rod(low, head, 0.026, red);
    for (const x of [-0.055, 0.055]) {
      frame.rod([x * 0.5, 0.29, 0.03], [x, WHEEL, AXLE_BACK], 0.012, red).rod([x * 0.4, 0.78, 0.23], [x, WHEEL, AXLE_BACK], 0.01, red);
      frame.tube([[x * 0.9, 0.66, -0.43], [x, 0.5, -0.5], [x, WHEEL, AXLE_FRONT]], 0.014, dark, 12, 8);
    }
    frame.rod(seat, [0, 0.93, 0.265], 0.014, silver).rod(head, [0, 0.98, -0.42], 0.016, dark).rod([0, 0.98, -0.42], [0, 1.0, -0.5], 0.016, dark);
    frame.tube([[-0.27, 1.0, -0.36], [-0.22, 1.02, -0.46], [0, 1.0, -0.51], [0.22, 1.02, -0.46], [0.27, 1.0, -0.36]], 0.012, silver, 24, 8);
    for (const x of [-1, 1]) {
      frame.rod([x * 0.27, 1.0, -0.36], [x * 0.285, 0.995, -0.27], 0.018, dark, 0.018, 10);
      frame.rod([x * 0.24, 1.02, -0.45], [x * 0.27, 0.985, -0.5], 0.006, dark);
    }
    const saddle = new THREE.SphereGeometry(1, 20, 12), sp = saddle.attributes.position;
    for (let i = 0; i < sp.count; i++) { const z = sp.getZ(i); sp.setXYZ(i, sp.getX(i) * (0.035 + 0.055 * Math.max(0, z * 0.5 + 0.5)), sp.getY(i) * 0.03, z * 0.14); }
    saddle.computeVertexNormals();
    frame.add(saddle, { at: [0, 0.95, 0.25], color: dark });
    for (const [z, from, to] of [[AXLE_BACK, -0.15, 2.4], [AXLE_FRONT, 0.6, 2.6]] as const) {
      const g = new THREE.TorusGeometry(WHEEL + 0.028, 0.026, 6, 28, to - from);
      frame.add(g, { at: [0, WHEEL, z], turn: [0, -Math.PI / 2, 0], scale: [1, 1, 1.2], color: dark });
    }
    frame.box(0.14, 0.02, 0.32, { at: [0, 0.73, 0.5], color: dark }).box(0.05, 0.05, 0.02, { at: [0, 0.68, 0.7], color: '#ff2a2a' });
    frame.add(new THREE.CylinderGeometry(0.03, 0.022, 0.05, 14), { at: [0, 0.92, -0.53], turn: [Math.PI / 2, 0, 0], color: '#fffbe6' });
    frame.rod([-0.03, 0.42, -0.2], [-0.03, 0.62, -0.31], 0.032, '#00bdb5', 0.028, 12);
    // Chain runs.
    frame.rod([0.045, 0.375, 0.02], [0.045, WHEEL + 0.035, AXLE_BACK], 0.005, '#777', 0.005, 4).rod([0.045, 0.205, 0.02], [0.045, WHEEL - 0.035, AXLE_BACK], 0.005, '#777', 0.005, 4);
    this.bike.add(frame.mesh(metal));

    for (const z of [AXLE_BACK, AXLE_FRONT]) {
      const k = new Kit();
      k.add(new THREE.TorusGeometry(WHEEL - 0.018, 0.019, 10, 48), { turn: [0, Math.PI / 2, 0], color: '#20262c' });
      k.add(new THREE.TorusGeometry(WHEEL - 0.045, 0.012, 6, 48), { turn: [0, Math.PI / 2, 0], color: silver });
      k.add(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 12), { turn: [0, 0, Math.PI / 2], color: silver });
      for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; k.rod([i % 2 ? 0.03 : -0.03, 0, 0], [0, Math.cos(a) * (WHEEL - 0.045), Math.sin(a) * (WHEEL - 0.045)], 0.0022, '#e6eaed', 0.0022, 3); }
      const wheel = k.mesh(metal);
      wheel.position.set(0, WHEEL, z);
      this.wheels.push(wheel);
      this.bike.add(wheel);
    }
    const crank = new Kit();
    crank.add(new THREE.TorusGeometry(0.085, 0.007, 6, 32), { at: [0.045, 0, 0], turn: [0, Math.PI / 2, 0], color: silver });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; crank.rod([0.045, 0, 0], [0.045, Math.cos(a) * 0.083, Math.sin(a) * 0.083], 0.006, silver); }
    crank.rod([0.075, 0, 0], [0.085, CRANK_LENGTH, 0], 0.012, dark).rod([-0.075, 0, 0], [-0.085, -CRANK_LENGTH, 0], 0.012, dark).rod([-0.08, 0, 0], [0.08, 0, 0], 0.016, silver);
    this.crank = crank.mesh(metal);
    this.crank.position.copy(CRANK);
    this.bike.add(this.crank);
    for (const _ of [0, 1]) { const p = new Kit().box(0.1, 0.02, 0.085, { color: dark }).mesh(metal); this.pedals.push(p); this.bike.add(p); }

    const model = this.model = gltf.scene;
    model.scale.setScalar(0.01);
    model.rotation.y = Math.PI;
    model.traverse((o) => {
      this.bones[o.name] = o;
      if ((o as THREE.Bone).isBone) this.rest.set(o, o.quaternion.clone());
      if ((o as THREE.Mesh).isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }
    });
    this.bike.add(model);
    this.group.add(this.bike);
    this.addHelmet();
    this.update(0, { rpm: 0, speed: 0, turn: 0 });
  }

  private addHelmet() {
    const kit = new Kit(), shell = new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.54);
    kit.add(shell, { scale: [0.108, 0.112, 0.142], color: '#ffffff' });
    for (const x of [-0.055, -0.02, 0.02, 0.055]) kit.add(new THREE.CapsuleGeometry(0.008, 0.13, 4, 8), { at: [x, 0.106 - Math.abs(x) * 0.55, 0.005], turn: [Math.PI / 2, 0, 0], color: '#1d2733' });
    kit.add(new THREE.TorusGeometry(1, 0.06, 6, 36), { scale: [0.107, 0.141, 0.1], turn: [Math.PI / 2, 0, 0], at: [0, 0.0, 0], color: '#00bdb5' });
    const helmet = kit.mesh(painted({ roughness: 0.35 }));
    // Attached in world terms once, then carried by the head bone.
    this.group.updateMatrixWorld(true);
    const head = this.bones.Bip01_Head;
    head.getWorldPosition(v);
    helmet.position.copy(v).add(new THREE.Vector3(0, 0.125, -0.012));
    this.group.add(helmet);
    this.group.updateMatrixWorld(true);
    head.attach(helmet);
  }

  /** Points a bone along a direction in the bike's space, keeping its natural twist. */
  private aim(bone: THREE.Object3D, child: THREE.Object3D, direction: THREE.Vector3) {
    bone.updateWorldMatrix(true, true);
    bone.getWorldPosition(v);
    child.getWorldPosition(w).sub(v).normalize();
    q.setFromUnitVectors(w, direction);
    bone.getWorldQuaternion(r).premultiply(q);
    bone.parent!.getWorldQuaternion(q).invert();
    bone.quaternion.copy(q.multiply(r));
    bone.updateWorldMatrix(false, true);
  }

  /** Two-bone reach: bends the middle joint toward `pole` so the end lands on the target. */
  private reach(upper: string, middle: string, end: string, target: THREE.Vector3, pole: THREE.Vector3) {
    const a = this.bones[upper], b = this.bones[middle], c = this.bones[end];
    a.updateWorldMatrix(true, true);
    const pa = a.getWorldPosition(new THREE.Vector3()), pb = b.getWorldPosition(new THREE.Vector3()), pc = c.getWorldPosition(new THREE.Vector3());
    const l1 = pa.distanceTo(pb), l2 = pb.distanceTo(pc);
    const dir = target.clone().sub(pa), d = Math.min(dir.length(), (l1 + l2) * 0.999);
    dir.normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const joint = pa.clone().addScaledVector(dir, along).addScaledVector(side, out);
    this.aim(a, b, joint.clone().sub(pa).normalize());
    this.aim(b, c, pa.clone().addScaledVector(dir, d).sub(b.getWorldPosition(new THREE.Vector3())).normalize());
  }

  update(dt: number, { rpm, speed, turn }: { rpm: number; speed: number; turn: number }) {
    this.phase += (rpm / 60) * Math.PI * 2 * dt;
    for (const wheel of this.wheels) wheel.rotation.x -= (speed / WHEEL) * dt;
    this.crank.rotation.x = -this.phase;
    this.roll += (THREE.MathUtils.clamp(turn * 1.6, -0.16, 0.16) - this.roll) * (1 - Math.exp(-dt * 4));
    const push = rpm > 1 ? Math.sin(this.phase) : 0;
    const effort = Math.min(1.25, rpm / 75);
    this.bike.rotation.z = this.roll + push * 0.016 * effort;

    for (const [bone, rotation] of this.rest) bone.quaternion.copy(rotation);
    const { bones, model } = this;
    this.group.updateWorldMatrix(true, true);
    // Seat the pelvis on the saddle, then curl the spine toward the bars.
    const space = this.bike.matrixWorld, at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(space);
    const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).transformDirection(space);
    model.position.set(0, 0, 0);
    model.updateWorldMatrix(true, true);
    const pelvis = this.bike.worldToLocal(bones.Bip01_Pelvis.getWorldPosition(new THREE.Vector3()));
    model.position.set(HIP.x - pelvis.x - push * 0.013 * effort, HIP.y - pelvis.y + Math.cos(this.phase * 2) * 0.004 * effort, HIP.z - pelvis.z);
    model.updateWorldMatrix(true, true);
    // The hips rock with each push while the shoulders and head answer the other way and stay steady over the bars.
    const sway = push * 0.055 * effort, nod = Math.cos(this.phase * 2) * 0.014 * effort;
    this.aim(bones.Bip01_Spine, bones.Bip01_Spine1, dir(sway, 0.9, -0.38));
    this.aim(bones.Bip01_Spine1, bones.Bip01_Spine2, dir(sway * 0.5, 0.84, -0.54 - nod));
    this.aim(bones.Bip01_Spine2, bones.Bip01_Neck, dir(-sway * 0.45, 0.8, -0.6 - nod));
    this.aim(bones.Bip01_Neck, bones.Bip01_Head, dir(-sway * 0.3 - this.roll * 0.5, 0.94, -0.34));

    [['R', 1, 0], ['L', -1, Math.PI]].forEach(([side, x, offset], i) => {
      const S = side as string, X = x as number, a = this.phase + (offset as number);
      const py = CRANK.y + Math.cos(a) * CRANK_LENGTH, pz = CRANK.z - Math.sin(a) * CRANK_LENGTH;
      this.pedals[i].position.set(X * 0.135, py, pz);
      this.reach(`Bip01_${S}_Thigh`, `Bip01_${S}_Calf`, `Bip01_${S}_Foot`, at(X * 0.115, py + 0.105, pz + 0.085), dir(X * (0.1 + Math.cos(a) * 0.05), 0.25, -1));
      this.aim(bones[`Bip01_${S}_Foot`], bones[`Bip01_${S}_Toe0`], dir(X * 0.06, -0.4 - Math.sin(a + 0.5) * 0.27, -0.9));
      this.reach(`Bip01_${S}_UpperArm`, `Bip01_${S}_Forearm`, `Bip01_${S}_Hand`, at(X * 0.28, 1.045, -0.27), dir(X * 0.7, -0.55, 0.35));
      this.aim(bones[`Bip01_${S}_Hand`], bones[`Bip01_${S}_Finger2`], dir(X * -0.05, -0.35, -0.94));
      for (const f of [1, 2, 3, 4]) for (const j of ['', '1', '2']) bones[`Bip01_${S}_Finger${f}${j}`]?.rotateOnAxis(new THREE.Vector3(0, 0, 1), -0.75);
    });
  }
}
