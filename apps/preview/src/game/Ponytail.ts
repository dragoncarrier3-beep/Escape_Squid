import * as THREE from 'three';
import { canvasTexture, noise } from '../world/kit';

const NODES = 8, LENGTH = 0.43, LOCKS = 9, ROWS = 16, SIDES = 8;

/** Fine strands running down each lock, dark at the roots with warmer lights. */
function strands() {
  return canvasTexture(256, 512, (c) => {
    c.fillStyle = '#3b2519'; c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 900; i++) {
      const x = noise(i * 1.7) * 256, light = noise(i * 3.1), sway = (noise(i * 5.3) - 0.5) * 14;
      c.strokeStyle = light > 0.62 ? `rgba(${112 + light * 40},${74 + light * 26},${46 + light * 16},${0.1 + noise(i * 7) * 0.22})` : `rgba(20,11,7,${0.1 + noise(i * 9) * 0.22})`;
      c.lineWidth = 0.4 + noise(i * 11) * 0.9;
      for (const o of [-256, 0, 256]) { c.beginPath(); c.moveTo(x + o, -4); c.bezierCurveTo(x + o + sway, 170, x + o - sway, 340, x + o + sway * 0.5, 516); c.stroke(); }
    }
  });
}

/** Long ponytail that trails and bounces with the runner. A short chain is simulated and strands follow it. */
export class Ponytail {
  readonly group = new THREE.Group();
  private now = Array.from({ length: NODES }, () => new THREE.Vector3());
  private old = Array.from({ length: NODES }, () => new THREE.Vector3());
  private local = Array.from({ length: NODES }, () => new THREE.Vector3());
  private anchor = new THREE.Vector3();
  private offset: THREE.Vector3;
  private band: THREE.Mesh;
  private hair: THREE.Mesh;
  private curve = new THREE.CatmullRomCurve3(this.local);
  private locks = Array.from({ length: LOCKS }, (_, i) => ({ a: i * 2.39996, r: i ? 0.42 + 0.3 * noise(i * 3) : 0, long: i ? 0.74 + 0.26 * noise(i * 7 + 2) : 1, wide: 0.5 + 0.22 * noise(i * 5), wave: noise(i * 13) * 6.28 }));
  private lift: THREE.Vector3;
  private time = 0;
  private started = false;

  constructor(private head: THREE.Object3D, private body: THREE.Object3D) {
    body.updateWorldMatrix(true, true);
    // Tied high at the back of the crown. The body faces -Z, so behind is +Z.
    const place = (x: number, y: number, z: number) => head.worldToLocal(head.getWorldPosition(new THREE.Vector3()).applyMatrix4(body.matrixWorld.clone().invert()).add(new THREE.Vector3(x, y, z)).applyMatrix4(body.matrixWorld));
    this.offset = place(0, 0.15, 0.05);
    this.lift = place(0, 0.146, 0.1);
    const g = new THREE.BufferGeometry(), index: number[] = [], uv: number[] = [], around = SIDES + 1;
    for (let l = 0; l < LOCKS; l++) for (let r = 0; r < ROWS; r++) for (let k = 0; k <= SIDES; k++) {
      uv.push(l * 0.37 + (k / SIDES) * 0.5, 1 - r / (ROWS - 1));
      const i = (l * ROWS + r) * around + k;
      if (r < ROWS - 1 && k < SIDES) index.push(i, i + 1, i + around, i + 1, i + around + 1, i + around);
    }
    for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(LOCKS * ROWS * around * 3), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    const map = strands();
    map.wrapS = THREE.RepeatWrapping;
    map.anisotropy = 8;
    this.hair = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#c4b3a8', map, bumpMap: map, bumpScale: 0.2, roughness: 0.62, envMapIntensity: 0.35 }));
    this.hair.frustumCulled = false;
    this.hair.castShadow = true;
    this.band = new THREE.Mesh(new THREE.TorusGeometry(0.0205, 0.0075, 10, 22), new THREE.MeshStandardMaterial({ color: '#14171d', roughness: 0.7 }));
    this.group.add(this.hair, this.band);
  }

  update(dt: number) {
    this.body.updateWorldMatrix(true, true);
    this.head.localToWorld(this.anchor.copy(this.offset));
    const root = this.head.localToWorld(this.lift.clone()).sub(this.anchor).normalize();
    const step = LENGTH / (NODES - 1), inverse = this.body.matrixWorld.clone().invert(), back = new THREE.Vector3(0, 0, 1).transformDirection(this.body.matrixWorld);
    if (!this.started || this.now[0].distanceToSquared(this.anchor) > 1) {
      this.started = true;
      this.now.forEach((p, i) => { p.copy(this.anchor).addScaledVector(back, 0.03 * i); p.y -= step * i * 0.9; this.old[i].copy(p); });
    }
    if (dt > 0) {
      this.time += dt;
      const h = Math.min(dt, 1 / 30), carried = this.anchor.clone().sub(this.now[0]);
      const forward = -carried.dot(back), wind = Math.min(1, Math.max(0, forward / dt) / 7) * 42 * h * h;
      // What the hair feels of sideways and up-and-down movement; it lags a little, then swings back.
      const drag = carried.clone().addScaledVector(back, forward).multiplyScalar(-0.1).clampLength(0, 0.012);
      this.now[0].copy(this.anchor);
      for (let i = 1; i < NODES; i++) {
        const p = this.now[i].add(carried), v = p.clone().sub(this.old[i].add(carried)).multiplyScalar(0.88);
        this.old[i].copy(p);
        // The hair travels with the runner, and the wind of running lifts it.
        p.add(v).add(drag).addScaledVector(back, wind);
        p.y -= 5.2 * h * h * 6;
        p.x += Math.sin(this.time * 7 + i * 0.7) * 0.0016 * i;
      }
      // The hair leaves the tie outward before it falls.
      this.now[1].lerp(root.clone().multiplyScalar(step).add(this.anchor), 0.55);
      this.now[2].lerp(root.clone().multiplyScalar(step * 1.7).add(this.anchor).add(new THREE.Vector3(0, -step * 0.8, 0)), 0.2);
      for (let pass = 0; pass < 6; pass++) for (let i = 1; i < NODES; i++) {
        const a = this.now[i - 1], b = this.now[i], d = b.clone().sub(a), l = d.length() || 1e-6, gap = d.multiplyScalar((l - step) / l);
        if (i === 1) b.sub(gap); else { a.addScaledVector(gap, 0.5); b.addScaledVector(gap, -0.5); }
      }
    }
    this.now.forEach((p, i) => {
      const q = this.local[i].copy(p).applyMatrix4(inverse);
      // Keep the hair outside the neck and back.
      const drop = this.local[0].y - q.y;
      if (i > 0) q.z = Math.max(q.z, this.local[0].z + 0.03 + 0.07 * THREE.MathUtils.smoothstep(drop, 0.05, 0.24) + Math.max(0, drop) * 0.1);
    });
    this.draw();
  }

  private draw() {
    const { position, normal } = this.hair.geometry.attributes as Record<string, THREE.BufferAttribute>;
    const p = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), centre = new THREE.Vector3(), out = new THREE.Vector3(), right = new THREE.Vector3(1, 0, 0);
    const frames = Array.from({ length: ROWS }, (_, r) => { const f = (r / (ROWS - 1)) * 0.999; this.curve.getPoint(f, p); this.curve.getTangent(f, t); u.crossVectors(t, right).normalize(); w.crossVectors(t, u).normalize(); return { p: p.clone(), u: u.clone(), w: w.clone() }; });
    const { smoothstep } = THREE.MathUtils;
    let i = 0;
    for (const lock of this.locks) for (let r = 0; r < ROWS; r++) {
      const f = r / (ROWS - 1), row = Math.min(ROWS - 1.001, f * lock.long * (ROWS - 1)), k = Math.floor(row), m = row - k, A = frames[k], B = frames[k + 1];
      u.copy(A.u).lerp(B.u, m); w.copy(A.w).lerp(B.w, m);
      // Gathered at the band, full just below it, then thinning to a point.
      const body = 0.0145 + 0.026 * smoothstep(f, 0.02, 0.3) - 0.016 * smoothstep(f, 0.5, 1), a = lock.a + f * 0.7;
      const wave = Math.sin(f * 5.2 + lock.wave) * 0.011 * f, thick = body * lock.wide * Math.pow(1 - f ** 2.6, 0.75) + 0.0006;
      centre.copy(A.p).lerp(B.p, m).addScaledVector(u, Math.cos(a) * lock.r * body + wave * 0.6).addScaledVector(w, Math.sin(a) * lock.r * body * 1.15 + wave);
      for (let n = 0; n <= SIDES; n++, i++) {
        const b = (n / SIDES) * Math.PI * 2;
        out.copy(u).multiplyScalar(Math.cos(b)).addScaledVector(w, Math.sin(b)).normalize();
        position.setXYZ(i, centre.x + out.x * thick, centre.y + out.y * thick, centre.z + out.z * thick);
        normal.setXYZ(i, out.x, out.y, out.z);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
    this.curve.getPoint(0.09, this.band.position);
    this.curve.getTangent(0.09, t);
    this.band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t);
  }
}
