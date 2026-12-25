import * as THREE from 'three';
import { Kit, canvasTexture, noise, painted, sculpted } from './kit';

/** Ring of curling wave crests around the base. */
function waves(radius: number, height: number, crests: number, shift: number) {
  const g = new THREE.PlaneGeometry(1, 1, crests * 16, 12), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = uv.getY(i), wave = (u * crests + shift) % 1, a = u * Math.PI * 2;
    const h = height * (0.45 + 0.55 * Math.sin(Math.PI * wave ** 0.75)), curl = Math.max(0, v - 0.55) / 0.45;
    const r = radius + 0.75 * (1 - v) ** 1.5 + curl ** 1.6 * 0.62;
    p.setXYZ(i, Math.sin(a + curl * 0.1) * r, h * Math.sin(Math.min(1, v * 1.12) * Math.PI * 0.62), Math.cos(a + curl * 0.1) * r);
  }
  g.computeVertexNormals();
  return g;
}

export class Merlion {
  readonly group = new THREE.Group();
  private drops: THREE.Points;
  private splash: THREE.Points;
  private jet: THREE.CatmullRomCurve3;
  private flow: THREE.Texture;

  /** The statue was made from the proposal artwork. It is one unit tall, centred, and faces +Z. */
  constructor(model: THREE.Object3D) {
    sculpted(model, 0.6, true);
    model.scale.multiplyScalar(7.8);
    model.position.multiplyScalar(7.8);
    model.position.y += 4.35;
    this.group.add(model);

    const base = new Kit();
    base.add(new THREE.CylinderGeometry(3.1, 3.5, 0.9, 40), { at: [0, 0.1, 0], color: '#cfc9bb' });
    base.add(new THREE.CylinderGeometry(3.9, 4.2, 2.4, 40), { at: [0, -1.4, 0], color: '#b7ab98' });
    for (const [r0, height, crests, shift, color] of [[2.05, 0.95, 11, 0, '#173256'], [1.75, 1.3, 10, 0.4, '#27517f'], [1.42, 1.65, 9, 0.2, '#e8f4f8']] as const) base.add(waves(r0, height, crests, shift), { at: [0, 0.5, 0], color });
    this.group.add(base.mesh(painted({ roughness: 0.35, side: THREE.DoubleSide })));

    this.flow = canvasTexture(64, 256, (c) => {
      c.fillStyle = 'rgba(214,240,250,.55)'; c.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + noise(i) * 0.6})`; c.fillRect(noise(i * 3) * 64, noise(i * 7) * 256, 1 + noise(i * 5) * 4, 20 + noise(i * 11) * 70); }
    });
    this.flow.wrapS = this.flow.wrapT = THREE.RepeatWrapping;
    this.jet = new THREE.CatmullRomCurve3([[0, 6.05, 1.75], [0, 6.2, 2.8], [0, 5.75, 3.9], [0, 3.8, 5.2], [0, 0.8, 6.1], [0, -1.5, 6.5]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const tube = new THREE.TubeGeometry(this.jet, 40, 0.24, 10);
    const tp = tube.attributes.position, tuv = tube.attributes.uv;
    const centre = new THREE.Vector3();
    for (let i = 0; i < tp.count; i++) {
      const t = tuv.getX(i);
      this.jet.getPoint(this.jet.getUtoTmapping(t, 0), centre);
      const k = 0.62 + t * 0.95;
      tp.setXYZ(i, centre.x + (tp.getX(i) - centre.x) * k, centre.y + (tp.getY(i) - centre.y) * k, centre.z + (tp.getZ(i) - centre.z) * k);
      const u = tuv.getX(i); tuv.setXY(i, tuv.getY(i), -u * 2);
    }
    this.group.add(new THREE.Mesh(tube, new THREE.MeshStandardMaterial({ map: this.flow, transparent: true, opacity: 0.9, roughness: 0.15, emissive: '#cfeaf5', emissiveIntensity: 0.25, depthWrite: false, side: THREE.DoubleSide })));

    const dot = canvasTexture(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
    const points = (n: number, size: number) => {
      const o = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)),
        new THREE.PointsMaterial({ map: dot, size, transparent: true, opacity: 0.75, depthWrite: false, color: '#f2fbff' }));
      o.frustumCulled = false;
      this.group.add(o);
      return o;
    };
    this.drops = points(140, 0.3);
    this.splash = points(120, 0.55);
  }

  update(t: number) {
    this.flow.offset.y = t * 1.1;
    const d = this.drops.geometry.attributes.position as THREE.BufferAttribute, p = new THREE.Vector3();
    for (let i = 0; i < d.count; i++) {
      const f = (t * 0.75 + noise(i)) % 1;
      this.jet.getPoint(f, p);
      const spread = 0.1 + f * 0.42;
      d.setXYZ(i, p.x + (noise(i * 3) - 0.5) * spread * 2, p.y + (noise(i * 5) - 0.5) * spread, p.z + (noise(i * 7) - 0.5) * spread * 1.4);
    }
    d.needsUpdate = true;
    const s = this.splash.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < s.count; i++) {
      const f = (t * 1.3 + noise(i * 13)) % 1, a = noise(i * 17) * Math.PI * 2, r = f * (0.8 + noise(i * 19) * 1.7);
      s.setXYZ(i, Math.cos(a) * r, -1.6 + Math.sin(f * Math.PI) * (0.5 + noise(i * 23) * 1.3), 6.4 + Math.sin(a) * r);
    }
    s.needsUpdate = true;
  }
}
