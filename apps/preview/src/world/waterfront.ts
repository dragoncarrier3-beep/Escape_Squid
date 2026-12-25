import * as THREE from 'three';
import { Kit, canvasTexture, noise, painted } from './kit';
import type { Route } from './path';

type V3 = [number, number, number];

/** Strip of surface that follows a route between two sideways offsets, with its own height at each edge. */
export function ribbon(route: Route, s0: number, s1: number, a: number, b: number, y: number, uv: number, yb = y, step = 4) {
  // Keep the visible face upward (or toward the water, for walls) whichever side the land is on.
  if (route.hand < 0) { [a, b] = [b, a]; [y, yb] = [yb, y]; }
  const n = Math.max(1, Math.ceil((s1 - s0) / step)), pos: number[] = [], uvs: number[] = [], idx: number[] = [], wide = Math.hypot(b - a, yb - y);
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n, p = route.at(s, a), q = route.at(s, b);
    pos.push(p.x, y, p.z, q.x, yb, q.z);
    uvs.push(0, s / uv, wide / uv, s / uv);
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Places parts in metres along, across and above a route. */
export class Along {
  constructor(readonly kit: Kit, private route: Route) {}
  at(s: number, side: number, y: number): V3 { const f = this.route.at(s, side); return [f.x, y, f.z]; }
  /** `size` is [across, up, along]. */
  box(s: number, side: number, y: number, size: V3, color: THREE.ColorRepresentation, tilt = 0, spin = 0) {
    const f = this.route.at(s, side);
    this.kit.box(...size, { at: [f.x, y, f.z], turn: [0, f.yaw + spin, tilt * this.route.hand], color });
    return this;
  }
  rod(a: V3, b: V3, r: number, color: THREE.ColorRepresentation, r2 = r, sides = 6) { this.kit.rod(this.at(...a), this.at(...b), r, color, r2, sides); return this; }
}

export function pavingTexture() {
  const t = canvasTexture(512, 512, (c) => {
    for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) {
      const n = noise(x * 7 + y * 13), px = x * 128 + (y % 2) * 64, py = y * 64, l = 71 + n * 7;
      c.fillStyle = `hsl(${30 + n * 10},${13 + n * 6}%,${l}%)`; c.fillRect(px, py, 128, 64);
      const g = c.createLinearGradient(px, py, px + 128, py + 64); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(110,90,70,.10)'); c.fillStyle = g; c.fillRect(px, py, 128, 64);
      c.strokeStyle = 'rgba(112,98,84,.6)'; c.lineWidth = 2; c.strokeRect(px, py, 128, 64);
    }
    for (let i = 0; i < 5000; i++) { c.fillStyle = i % 2 ? 'rgba(90,76,62,.10)' : 'rgba(255,255,255,.14)'; c.fillRect(noise(i) * 512, noise(i * 3) * 512, 1.6, 1.6); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Coral running-track rubber: fine granules with faint wear. */
export function rubberTexture() {
  const t = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#d2625a'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26; i++) { const x = noise(i) * 512, y = noise(i * 3) * 512, r = 60 + noise(i * 5) * 90, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 2 ? 'rgba(255,140,120,.10)' : 'rgba(150,36,34,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 15000; i++) { c.fillStyle = ['rgba(248,158,146,.32)', 'rgba(160,56,54,.32)', 'rgba(228,118,108,.4)'][i % 3]; c.fillRect(noise(i * 1.3) * 512, noise(i * 2.7) * 512, 1.3 + noise(i) * 1.2, 1.3 + noise(i * 4) * 1.2); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** What is seen through the café glass at golden hour: shelves, pendant lamps, diners and plants. */
export function interiorTexture() {
  const t = canvasTexture(1024, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#ffc872'); g.addColorStop(0.5, '#c97a34'); g.addColorStop(1, '#5a3118');
    c.fillStyle = g; c.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 9; i++) { const x = i * 116; c.fillStyle = 'rgba(72,36,16,.55)'; c.fillRect(x + 12, 70, 84, 92); for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) { c.fillStyle = ['#ffdf9a', '#d9552e', '#7fa04a', '#f3e2c2', '#9a4a26'][Math.floor(noise(i * 31 + r * 7 + k) * 5)]; const h = 10 + noise(k + r * 9 + i) * 13; c.fillRect(x + 17 + k * 11, 96 + r * 29 - h, 8, h); } }
    for (let i = 0; i < 16; i++) { const x = 30 + i * 64, y = 34 + (i % 3) * 14; c.strokeStyle = 'rgba(40,20,8,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y); c.stroke(); const h = c.createRadialGradient(x, y, 1, x, y, 34); h.addColorStop(0, '#fffbe6'); h.addColorStop(0.25, 'rgba(255,226,140,.85)'); h.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = h; c.fillRect(x - 34, y - 34, 68, 68); }
    for (let i = 0; i < 14; i++) { const x = 40 + i * 72 + noise(i) * 20, y = 186; c.fillStyle = ['#3a2030', '#24344e', '#6b2f22', '#2f4634'][i % 4]; c.beginPath(); c.ellipse(x, y + 34, 17, 32, 0, 0, 7); c.fill(); c.fillStyle = '#8d5a3a'; c.beginPath(); c.arc(x, y - 6, 9, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(48,24,10,.8)'; for (let i = 0; i < 10; i++) c.fillRect(20 + i * 104, 222, 66, 5);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Terrace café beside the track: a timber-slatted canopy on forked steel columns, glass front and tables outside. */
export function cafe(route: Route, s: number, length: number, kit: Kit, glow: Kit, lights: V3[], index: number) {
  const a = new Along(kit, route), front = 9.2, wall = 16.4, end = s + length;
  // The front edge swings in at both ends, like the round terrace in the artwork.
  const edge = (d: number) => front - 0.5 + 5.4 * Math.abs((d / length) * 2 - 1) ** 3.2, rim: V3[] = [];
  for (let d = 0; d <= length + 0.01; d += 1) { rim.push(a.at(s + d, edge(d), 4.52)); if (d < length) { const e = edge(d + 0.5); a.box(s + d + 0.5, (e + 22) / 2, 4.66, [22 - e, 0.2, 1.04], '#d8cfc4', -0.03); } }
  kit.tube(rim, 0.24, '#e9e1d6', 72, 10);
  kit.tube(rim.map(([x, y, z]): V3 => [x, y - 0.36, z]), 0.07, '#b9aea2', 72, 6);
  for (let i = 0; i * 4 < length; i++) {
    const at = s + i * 4 + 2;
    a.box(at, wall + 3.2, 0.06, [6.4, 0.1, 4.1], '#c9a985');
    if (i % 2 === 0) {
      a.rod([at, 11.2, 0], [at, 11.2, 2.9], 0.16, '#d9dfe2', 0.13, 10).rod([at, 11.2, 2.8], [at - 0.9, 10.3, 4.3], 0.1, '#d9dfe2', 0.08, 8).rod([at, 11.2, 2.8], [at + 0.9, 12.3, 4.4], 0.1, '#d9dfe2', 0.08, 8);
      a.box(at, 11.2, 0.16, [0.75, 0.32, 0.75], '#b9b4aa');
    }
  }
  for (let d = 0.3; d < length; d += 0.62) { const e = Math.min(wall - 0.4, edge(d) + 0.35); a.box(s + d, (e + wall) / 2, 4.4, [wall - e, 0.17, 0.2], noise(d) > 0.5 ? '#cfc2b2' : '#b9aa98', -0.03); }
  for (let d = 0; d <= length; d += 2.4) a.box(s + d, wall, 2.3, [0.12, 4.5, 0.1], '#4a3a2e');
  a.box(s + length / 2, wall, 3.3, [0.1, 0.1, length], '#4a3a2e').box(s, wall + 2.8, 2.3, [5.8, 4.5, 0.2], '#8d6a4a').box(end, wall + 2.8, 2.3, [5.8, 4.5, 0.2], '#8d6a4a');
  // End walls face the runners: timber battens round a lit window, with a hedge below.
  for (const [e, d] of [[s, -1], [end, 1]]) {
    for (let i = 0; i < 15; i++) a.box(e + d * 0.14, wall + 0.1 + i * 0.4, 2.3, [0.2, 4.4, 0.12], i % 2 ? '#a87345' : '#7d5231');
    a.box(e + d * 0.2, wall + 2.8, 2.35, [3.2, 2.1, 0.14], '#f6ead2');
    for (let i = 0; i < 16; i++) { const p = a.at(e + d * (0.55 + noise(i) * 0.3), wall + 0.1 + i * 0.37, 0.42 + noise(i * 3) * 0.3); kit.add(new THREE.IcosahedronGeometry(0.42, 1), { at: p, color: ['#2f6a32', '#4a8a3c', '#24562c'][i % 3] }); }
  }
  const g = new Along(glow, route);
  for (const [e, d] of [[s, -1], [end, 1]]) for (let i = 0; i < 3; i++) g.box(e + d * 0.29, wall + 1.8 + i, 2.35, [0.88, 1.86, 0.04], '#ffcf80');
  for (let d = 2; d < length; d += 3.4) for (const side of [10.4, 13.2, 15.6]) { g.box(s + d, side, 4.24, [0.2, 0.04, 0.2], '#fff3cc'); if (side !== 13.2) lights.push(a.at(s + d, side, 4.15)); }
  for (let i = 0; i * 5.6 + 3 < length; i++) {
    const at = s + 3 + i * 5.6, side = 12.9 + (i % 2) * 0.9;
    a.rod([at, side, 0], [at, side, 2.75], 0.04, '#efe6d4').rod([at, side, 0], [at, side, 0.72], 0.05, '#cfd4d6');
    const p = a.at(at, side, 2.86), q = a.at(at, side, 0.74);
    kit.add(new THREE.ConeGeometry(1.7, 0.58, 8, 1, true), { at: p, color: '#fbf3e2' });
    kit.add(new THREE.CylinderGeometry(0.52, 0.52, 0.05, 18), { at: q, color: '#fffaf0' });
    for (const [ds, dc] of [[0.92, 0], [-0.92, 0], [0, 0.92]]) {
      a.box(at + ds, side + dc, 0.46, [0.44, 0.06, 0.44], '#c8955a').box(at + ds * 1.24, side + dc * 1.24, 0.76, dc ? [0.05, 0.56, 0.42] : [0.42, 0.56, 0.05], '#c8955a').box(at + ds, side + dc, 0.22, [0.34, 0.44, 0.34], '#8a6238');
    }
    kit.add(new THREE.IcosahedronGeometry(0.13, 0), { at: a.at(at, side, 0.88), color: ['#e0409a', '#ff7a3c'][(i + index) % 2] });
  }
  return ribbon(route, s, end, wall + 0.9, wall + 0.9, 4.5, 14, 0.1);
}

/** The Helix Bridge, following the track on its own piers: two opposed steel spirals round a lit deck. */
export function helixBridge(route: Route, from: number, to: number, side: number) {
  const kit = new Kit(), a = new Along(kit, route), R = 4.4, pitch = 15;
  for (const dir of [-1, 1]) {
    const pts: V3[] = [];
    for (let s = from; s <= to; s += 1.1) { const t = ((s - from) / pitch) * Math.PI * 2 * dir + (dir > 0 ? 0.7 : 0); pts.push(a.at(s, side + Math.cos(t) * R * (dir > 0 ? 0.9 : 1), 4.9 + Math.sin(t) * R * (dir > 0 ? 0.9 : 1))); }
    kit.tube(pts, 0.19, '#e3e8ea', Math.round(pts.length * 2.2), 6);
    pts.forEach((p, i) => { if (i % 5 === 0 && i + 7 < pts.length) kit.rod(p, pts[i + 7], 0.05, '#cdd5d9', 0.05, 4); });
  }
  for (let s = from; s < to; s += 4) a.box(s + 2, side, 2.1, [5.2, 0.3, 4.05], '#a9a39a').box(s + 2, side, 2.3, [4.4, 0.06, 4.05], '#c9b89a');
  for (let s = from + 8; s < to; s += 26) for (const d of [-1.6, 1.6]) a.rod([s, side, -2.4], [s + d * 1.6, side + d, 2], 0.32, '#d9dfe1', 0.26, 8);
  return kit.mesh(painted({ roughness: 0.3, metalness: 0.5 }), false);
}

/** Esplanade theatres: two rounded shells covered in triangular sunshades. */
export function esplanade() {
  const kit = new Kit();
  for (const [x, rx, ry, rz] of [[-34, 36, 25, 30], [42, 32, 22, 27]] as const) {
    kit.add(new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), { at: [x, 3, 0], scale: [rx, ry, rz], color: '#9fb8bf' });
    for (let ring = 0; ring < 13; ring++) {
      const v = (ring + 0.6) / 13.4, lat = v * Math.PI * 0.5, n = Math.max(8, Math.round(44 * Math.cos(lat)));
      for (let i = 0; i < n; i++) {
        const lon = ((i + (ring % 2) / 2) / n) * Math.PI * 2, u: V3 = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
        const g = new THREE.ConeGeometry(1.75, 2.2, 3).rotateX(Math.PI / 2 - 0.5);
        const m = new THREE.Object3D(); m.position.set(x + u[0] * rx, 3 + u[1] * ry, u[2] * rz); m.lookAt(x + u[0] * rx * 2, 3 + u[1] * ry * 2, u[2] * rz * 2);
        g.applyQuaternion(m.quaternion);
        kit.add(g, { at: [m.position.x, m.position.y, m.position.z], color: (i + ring) % 3 ? '#d8d0bb' : '#c3b995' });
      }
    }
  }
  kit.box(170, 6, 46, { at: [4, 1, 2], color: '#ded6c6' });
  for (let i = 0; i < 22; i++) kit.box(0.8, 7, 0.8, { at: [-78 + i * 7.8, 1.5, 26], color: '#f4efe4' });
  kit.box(172, 0.9, 12, { at: [4, 5.2, 27], color: '#f4efe4' });
  return kit.mesh(painted({ roughness: 0.45, metalness: 0.15 }), false);
}

/** Fullerton Hotel: grey stone palace with a giant colonnade. */
export function fullerton() {
  const kit = new Kit(), stone = '#d8d1c2', light = '#ece6d8', glass = '#6f8494';
  kit.box(74, 24, 34, { at: [0, 12, 0], color: stone }).box(78, 1.6, 38, { at: [0, 20.4, 0], color: light }).box(76, 1, 36, { at: [0, 6.2, 0], color: light }).box(66, 6, 28, { at: [0, 26.6, 0], color: stone }).box(68, 1, 30, { at: [0, 29.8, 0], color: '#b8604a' });
  for (let i = 0; i < 17; i++) { const x = -34 + i * 4.25; kit.rod([x, 6.6, 18.4], [x, 19.4, 18.4], 0.72, light, 0.62, 10); for (const y of [9.6, 13.6, 17.4]) kit.box(1.9, 2.6, 0.3, { at: [x + 2.1, y, 17.1], color: noise(i + y) > 0.6 ? '#ffd080' : glass }); kit.box(2.1, 3.4, 0.3, { at: [x + 2.1, 3, 17.1], color: noise(i * 3) > 0.4 ? '#ffc56a' : glass }); }
  for (let i = 0; i < 8; i++) for (const x of [-37.2, 37.2]) { const z = -14 + i * 4; for (const y of [9.6, 13.6, 17.4]) kit.box(0.3, 2.6, 1.9, { at: [x, y, z], color: noise(i * 5 + y) > 0.6 ? '#ffd080' : glass }); kit.rod([x * 1.012, 6.6, z - 2], [x * 1.012, 19.4, z - 2], 0.6, light, 0.5, 8); }
  return kit.mesh(painted({ roughness: 0.75 }), false);
}

/** Spectator stand of the floating platform, with coloured seat blocks. */
export function grandstand() {
  const kit = new Kit(), colors = ['#1f9ad6', '#f2b632', '#e4574a', '#36a86b', '#8a5bc4'];
  for (let row = 0; row < 15; row++) for (let b = 0; b < 12; b++) kit.box(9.6, 0.8, 1.5, { at: [-55 + b * 10, 1 + row * 0.95, row * 1.5], color: colors[(b + Math.floor(row / 5)) % 5] });
  kit.box(124, 15, 5, { at: [0, 7, 25], color: '#d6d9d8' });
  for (let b = 0; b <= 12; b++) kit.rod([-60 + b * 10, 15, 24], [-60 + b * 10, 22, 10], 0.3, '#eef1f2');
  kit.box(126, 0.5, 20, { at: [0, 21.6, 15], turn: [0.16, 0, 0], color: '#f6f6f2' });
  return kit.mesh(painted({ roughness: 0.6 }), false);
}

/** Traditional river taxi with a timber cabin and red tyre fenders. */
export function bumboat() {
  const kit = new Kit(), hull = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  kit.add(hull, { scale: [2.2, 1.9, 8], at: [0, 1.5, 0], color: '#3a2a22' });
  kit.add(new THREE.CylinderGeometry(1, 1, 0.16, 24), { scale: [2.25, 1, 8.05], at: [0, 1.52, 0], color: '#d2502e' });
  kit.box(3, 1.9, 9, { at: [0, 2.5, 0.4], color: '#a9662f' }).box(3.5, 0.18, 10.4, { at: [0, 3.6, 0.4], color: '#e8bd4e' });
  for (let i = 0; i < 6; i++) for (const x of [-1.53, 1.53]) kit.box(0.08, 0.95, 1.05, { at: [x, 2.75, -3.2 + i * 1.45], color: '#ffd98a' });
  for (let i = 0; i < 5; i++) for (const x of [-2.1, 2.1]) kit.add(new THREE.TorusGeometry(0.3, 0.12, 6, 12), { at: [x * (1 - Math.abs(i - 2) * 0.06), 1.05, -4 + i * 2], turn: [0, Math.PI / 2, 0], color: '#c8322a' });
  return kit.mesh(painted({ roughness: 0.6 }), false);
}
