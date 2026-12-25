import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { Kit, painted } from '../world/kit';

const WHEEL = 0.34, AXLE_BACK = 0.43, AXLE_FRONT = -0.55;
const CRANK = new THREE.Vector3(0, 0.29, 0.02), CRANK_LENGTH = 0.17;
/** Where the brake hoods are held. */
const HOOD = new THREE.Vector3(0.2, 1.0, -0.44);
const HIP = new THREE.Vector3(0, 0.985, 0.2);

type V3 = [number, number, number];
const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), r = new THREE.Quaternion();

/** Black road bike and rider, after the opening artwork. Feet and hands are solved onto the pedals and grips. Faces -Z. */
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
    const frame = new Kit(), black = '#171b22', dark = '#0d1014', silver = '#aeb7bf', blue = '#1f5fae', tape = '#20242b';
    const seat: V3 = [0, 0.74, 0.16], head: V3 = [0, 0.84, -0.33], low: V3 = [0, 0.67, -0.385], bb: V3 = [CRANK.x, CRANK.y, CRANK.z];
    frame.rod(bb, seat, 0.02, black, 0.018, 12).rod(seat, head, 0.021, black, 0.019, 12).rod(bb, low, 0.03, black, 0.027, 14).rod(low, head, 0.029, black, 0.024, 14);
    // White and blue flashes along the down tube.
    frame.rod([0, 0.42, -0.108], [0, 0.55, -0.248], 0.0302, '#eef2f5', 0.0292, 14).rod([0, 0.4, -0.086], [0, 0.42, -0.108], 0.0306, blue, 0.0304, 14);
    for (const x of [-0.055, 0.055]) {
      frame.rod([x * 0.5, 0.29, 0.03], [x, WHEEL, AXLE_BACK], 0.011, black, 0.008, 8).rod([x * 0.35, 0.68, 0.14], [x, WHEEL, AXLE_BACK], 0.008, black, 0.007, 8);
      frame.tube([[x * 0.8, 0.66, -0.39], [x, 0.52, -0.45], [x, WHEEL, AXLE_FRONT]], 0.0125, black, 14, 10);
    }
    frame.rod(seat, [0, 0.875, 0.195], 0.0135, dark, 0.0135, 12).rod(head, [0, 0.965, -0.29], 0.017, dark, 0.017, 12).rod([0, 0.955, -0.292], [0, 0.985, -0.375], 0.015, dark, 0.015, 12);
    // Drop bar: tops, hoods with brake levers, then the curved drops.
    frame.tube([[-0.2, 0.985, -0.385], [-0.1, 0.988, -0.378], [0, 0.988, -0.376], [0.1, 0.988, -0.378], [0.2, 0.985, -0.385]], 0.0145, tape, 20, 10);
    for (const x of [-0.2, 0.2]) {
      for (const [px, py, pz] of [[x, 0.985, -0.385], [x * 1.05, 0.858, -0.35]]) frame.add(new THREE.SphereGeometry(0.0146, 14, 10), { at: [px, py, pz], color: tape });
      frame.tube([[x, 0.985, -0.385], [x, 0.984, -0.43], [x * 1.02, 0.95, -0.475], [x * 1.04, 0.89, -0.465], [x * 1.05, 0.86, -0.41], [x * 1.05, 0.858, -0.35]], 0.0145, tape, 26, 10);
      frame.tube([[x, 0.988, -0.405], [x, 1.0, -0.45], [x, 1.028, -0.492]], 0.018, dark, 12, 10);
      frame.tube([[x, 1.01, -0.492], [x * 1.01, 0.96, -0.512], [x * 1.02, 0.9, -0.5]], 0.0055, silver, 12, 6);
    }
    const saddle = new THREE.SphereGeometry(1, 24, 12), sp = saddle.attributes.position;
    for (let i = 0; i < sp.count; i++) { const z = sp.getZ(i); sp.setXYZ(i, sp.getX(i) * (0.022 + 0.05 * Math.max(0, z * 0.5 + 0.5) ** 1.5), sp.getY(i) * 0.024, z * 0.135); }
    saddle.computeVertexNormals();
    frame.add(saddle, { at: [0, 0.885, 0.19], color: dark });
    // Bottle, cassette, derailleur, rear light and brake calipers.
    frame.rod([0, 0.44, 0.045], [0, 0.6, 0.09], 0.034, '#e9eef2', 0.03, 14).rod([0, 0.6, 0.09], [0, 0.63, 0.098], 0.018, blue, 0.016, 12);
    for (let i = 0; i < 5; i++) frame.add(new THREE.CylinderGeometry(0.056 - i * 0.008, 0.056 - i * 0.008, 0.004, 24), { at: [0.03 + i * 0.006, WHEEL, AXLE_BACK], turn: [0, 0, Math.PI / 2], color: silver });
    frame.rod([0.055, 0.33, AXLE_BACK], [0.055, 0.2, AXLE_BACK - 0.02], 0.009, dark, 0.007, 8).box(0.03, 0.045, 0.018, { at: [0, 0.79, 0.19], color: '#ff2a2a' });
    frame.box(0.05, 0.035, 0.03, { at: [0, 0.7, -0.425], color: dark }).box(0.045, 0.035, 0.03, { at: [0, 0.695, 0.19], color: dark });
    frame.rod([0.047, 0.385, 0.02], [0.047, WHEEL + 0.045, AXLE_BACK], 0.0045, '#5d646b', 0.0045, 4).rod([0.047, 0.195, 0.02], [0.05, 0.21, AXLE_BACK - 0.02], 0.0045, '#5d646b', 0.0045, 4);
    this.bike.add(frame.mesh(metal));

    for (const z of [AXLE_BACK, AXLE_FRONT]) {
      const k = new Kit();
      k.add(new THREE.TorusGeometry(WHEEL - 0.013, 0.0135, 10, 56), { turn: [0, Math.PI / 2, 0], color: '#20262c' });
      // Deep black rims with a fine silver edge.
      k.add(new THREE.CylinderGeometry(WHEEL - 0.024, WHEEL - 0.024, 0.02, 56, 1, true), { turn: [0, 0, Math.PI / 2], color: dark });
      for (const x of [-0.01, 0.01]) k.add(new THREE.RingGeometry(WHEEL - 0.058, WHEEL - 0.022, 56), { at: [x, 0, 0], turn: [0, x > 0 ? Math.PI / 2 : -Math.PI / 2, 0], color: dark });
      k.add(new THREE.TorusGeometry(WHEEL - 0.059, 0.004, 6, 56), { turn: [0, Math.PI / 2, 0], color: silver });
      k.add(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 12), { turn: [0, 0, Math.PI / 2], color: silver });
      for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; k.rod([i % 2 ? 0.03 : -0.03, 0, 0], [0, Math.cos(a) * (WHEEL - 0.058), Math.sin(a) * (WHEEL - 0.058)], 0.0022, '#e6eaed', 0.0022, 3); }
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
    // White road helmet with black vents, straps and a raised tail.
    const kit = new Kit(), shell = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.52), sp = shell.attributes.position;
    for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i); sp.setXYZ(i, x * 0.106, y * (0.112 + 0.012 * Math.max(0, z)) - 0.012 * Math.max(0, -z) ** 2, z * (z > 0 ? 0.148 : 0.135)); }
    shell.computeVertexNormals();
    kit.add(shell, { color: '#f7f9fb' });
    for (const [x, from, to] of [[0, -0.62, 0.72], [0.034, -0.66, 0.66], [-0.034, -0.66, 0.66], [0.067, -0.5, 0.52], [-0.067, -0.5, 0.52]] as const) for (const [a, b] of [[from, -0.06], [0.06, to]]) {
      const at = (t: number): V3 => { const z = t * 0.14, y = Math.sqrt(Math.max(0, 1 - (x / 0.106) ** 2 - t * t)) * 0.114; return [x, y + 0.001, z]; };
      kit.tube([at(a), at((a + b) / 2), at(b)], 0.0085, '#11151b', 10, 8);
    }
    kit.add(new THREE.TorusGeometry(1, 0.05, 8, 40), { scale: [0.105, 0.141, 0.1], turn: [Math.PI / 2, 0, 0], color: '#11151b' });
    for (const x of [-1, 1]) kit.tube([[x * 0.1, 0, -0.03], [x * 0.092, -0.07, -0.045], [x * 0.05, -0.128, -0.07], [0, -0.138, -0.075]], 0.0035, '#11151b', 14, 5);
    const helmet = kit.mesh(painted({ roughness: 0.3, side: THREE.DoubleSide }));
    // Attached in world terms once, then carried by the head bone.
    this.group.updateMatrixWorld(true);
    const head = this.bones.Bip01_Head;
    head.getWorldPosition(v);
    helmet.position.copy(v).add(new THREE.Vector3(0, 0.112, 0.002));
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

  /** Turns a hand about its own length until the thumb points along `direction`. */
  private turnThumb(hand: THREE.Object3D, finger: THREE.Object3D, thumb: THREE.Object3D, direction: THREE.Vector3) {
    hand.updateWorldMatrix(true, true);
    const at = hand.getWorldPosition(new THREE.Vector3()), axis = finger.getWorldPosition(new THREE.Vector3()).sub(at).normalize(), flat = (d: THREE.Vector3) => d.addScaledVector(axis, -d.dot(axis)).normalize();
    const from = flat(thumb.getWorldPosition(new THREE.Vector3()).sub(at)), to = flat(direction);
    q.setFromAxisAngle(axis, Math.atan2(new THREE.Vector3().crossVectors(from, to).dot(axis), from.dot(to)));
    hand.getWorldQuaternion(r).premultiply(q);
    hand.parent!.getWorldQuaternion(q).invert();
    hand.quaternion.copy(q.multiply(r));
    hand.updateWorldMatrix(false, true);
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
    this.aim(bones.Bip01_Spine, bones.Bip01_Spine1, dir(sway, 0.84, -0.54));
    this.aim(bones.Bip01_Spine1, bones.Bip01_Spine2, dir(sway * 0.5, 0.72, -0.69 - nod));
    this.aim(bones.Bip01_Spine2, bones.Bip01_Neck, dir(-sway * 0.45, 0.68, -0.73 - nod));
    this.aim(bones.Bip01_Neck, bones.Bip01_Head, dir(-sway * 0.3 - this.roll * 0.5, 0.86, -0.5));

    [['R', 1, 0], ['L', -1, Math.PI]].forEach(([side, x, offset], i) => {
      const S = side as string, X = x as number, a = this.phase + (offset as number);
      const py = CRANK.y + Math.cos(a) * CRANK_LENGTH, pz = CRANK.z - Math.sin(a) * CRANK_LENGTH;
      this.pedals[i].position.set(X * 0.135, py, pz);
      this.reach(`Bip01_${S}_Thigh`, `Bip01_${S}_Calf`, `Bip01_${S}_Foot`, at(X * 0.118, py + 0.128, pz + 0.105), dir(X * (0.1 + Math.cos(a) * 0.05), 0.25, -1));
      this.aim(bones[`Bip01_${S}_Foot`], bones[`Bip01_${S}_Toe0`], dir(X * 0.06, -0.66 - Math.sin(a + 0.5) * 0.26, -0.78));
      this.reach(`Bip01_${S}_UpperArm`, `Bip01_${S}_Forearm`, `Bip01_${S}_Hand`, at(X * (HOOD.x + 0.012), HOOD.y + 0.052, HOOD.z + 0.055), dir(X * 0.55, -0.8, 0.25));
      this.aim(bones[`Bip01_${S}_Hand`], bones[`Bip01_${S}_Finger2`], dir(X * -0.12, -0.26, -0.96));
      this.turnThumb(bones[`Bip01_${S}_Hand`], bones[`Bip01_${S}_Finger2`], bones[`Bip01_${S}_Finger0`], dir(X * -0.85, 0.5, 0));
      for (const f of [1, 2, 3, 4]) for (const j of ['', '1', '2']) bones[`Bip01_${S}_Finger${f}${j}`]?.rotateOnAxis(new THREE.Vector3(0, 0, 1), j === '' ? 0.62 : 0.8);
    });
  }
}
