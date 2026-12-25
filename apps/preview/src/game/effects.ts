import * as THREE from 'three';
import { canvasTexture } from '../world/kit';

const SPARKS = 160, CONFETTI = 260;

/** Reused particle pools for coin sparkles and finish confetti. */
export class Effects {
  readonly group = new THREE.Group();
  private sparks: THREE.Points;
  private sparkData = Array.from({ length: SPARKS }, () => ({ life: 0, v: new THREE.Vector3() }));
  private next = 0;
  private confetti: THREE.InstancedMesh;
  private pieces = Array.from({ length: CONFETTI }, () => ({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0 }));
  private o = new THREE.Object3D();

  constructor() {
    const star = canvasTexture(64, 64, (c) => {
      // Four-pointed glint with a small soft core.
      c.fillStyle = '#fff'; c.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 5 : 31; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
      c.fill();
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 14);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,220,120,0)');
      c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3).fill(-99), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    this.sparks = new THREE.Points(geometry, new THREE.PointsMaterial({ map: star, size: 0.3, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.sparks.frustumCulled = false;
    this.confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.24), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONFETTI);
    this.confetti.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < CONFETTI; i++) this.confetti.setColorAt(i, c.set(['#00bdb5', '#ff624d', '#ffce45', '#ffffff', '#3f8cff'][i % 5]));
    this.group.add(this.sparks, this.confetti);
    this.clear();
  }

  sparkle(at: THREE.Vector3) {
    const pos = this.sparks.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 9; i++) {
      const k = this.next++ % SPARKS, d = this.sparkData[k], a = (i / 9) * Math.PI * 2;
      pos.setXYZ(k, at.x, at.y, at.z);
      d.v.set(Math.cos(a) * 2, 1.4 + Math.random() * 2, Math.sin(a) * 1.2);
      d.life = 0.55;
    }
  }

  celebrate(at: THREE.Vector3) {
    for (const c of this.pieces) {
      c.p.set(at.x + (Math.random() - 0.5) * 9, at.y + 4 + Math.random() * 5, at.z + (Math.random() - 0.5) * 9);
      c.v.set((Math.random() - 0.5) * 3, 1 + Math.random() * 3, (Math.random() - 0.5) * 3);
      c.spin.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
      c.life = 4 + Math.random() * 2.5;
    }
    this.confetti.visible = true;
  }

  clear() {
    for (const c of this.pieces) c.life = 0;
    for (const d of this.sparkData) d.life = 0;
    this.confetti.visible = false;
    (this.sparks.geometry.attributes.position.array as Float32Array).fill(-99);
  }

  update(dt: number) {
    const pos = this.sparks.geometry.attributes.position as THREE.BufferAttribute, col = this.sparks.geometry.attributes.color as THREE.BufferAttribute;
    this.sparkData.forEach((d, i) => {
      if (d.life <= 0) { col.setXYZ(i, 0, 0, 0); return; }
      d.life -= dt; d.v.y -= 6 * dt;
      pos.setXYZ(i, pos.getX(i) + d.v.x * dt, pos.getY(i) + d.v.y * dt, pos.getZ(i) + d.v.z * dt);
      const k = Math.max(0, d.life / 0.55);
      col.setXYZ(i, k, k * 0.85, k * 0.45);
    });
    pos.needsUpdate = col.needsUpdate = true;
    if (!this.confetti.visible) return;
    this.pieces.forEach((c, i) => {
      c.life -= dt;
      if (c.p.y > 0.05) { c.v.y = Math.max(-1.7, c.v.y - 4 * dt); c.p.addScaledVector(c.v, dt); c.p.x += Math.sin(c.life * 4 + i) * dt * 0.6; }
      this.o.position.copy(c.p);
      this.o.rotation.set(c.spin.x * c.life, c.spin.y * c.life, c.spin.z);
      this.o.scale.setScalar(c.life > 0 ? Math.min(1, c.life) : 0);
      this.o.updateMatrix();
      this.confetti.setMatrixAt(i, this.o.matrix);
    });
    this.confetti.instanceMatrix.needsUpdate = true;
  }
}
