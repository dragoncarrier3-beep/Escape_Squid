import * as THREE from 'three';
import { Kit, canvasTexture, noise, painted, sculpted } from './kit';

type V3 = [number, number, number];

/** Curtain-wall glass: floors, mullions and panes that catch the sky differently. */
type Style = 'glass' | 'bands' | 'stone';
/** Office glass in golden light: quiet panes, soft reflections of sky and cloud, floors, and a few lit windows. */
function glassFacade(seed: number, base: [number, number, number], cols: number, rows: number, frame: string, style: Style = 'glass') {
  const cell = 48, W = cols * cell, H = rows * cell;
  return canvasTexture(W, H, (c) => {
    c.fillStyle = `hsl(${base[0]}, ${base[1]}%, ${base[2]}%)`; c.fillRect(0, 0, W, H);
    // Broad reflections run across many panes. They wrap, so the pattern repeats without a seam.
    for (let i = 0; i < 9; i++) {
      const x = noise(seed + i * 3) * W, y = noise(seed + i * 5) * H, r = cell * (2.2 + noise(seed + i * 7) * 3), warm = i % 3 === 0;
      for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); g.addColorStop(0, warm ? 'rgba(255,206,142,.42)' : 'rgba(150,205,245,.4)'); g.addColorStop(1, 'rgba(150,205,245,0)'); c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); }
    }
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const n = noise(seed + x * 7.3 + y * 13.7), X = x * cell, Y = y * cell;
      c.fillStyle = n > 0.5 ? `rgba(255,255,255,${(n - 0.5) * 0.12})` : `rgba(6,22,48,${(0.5 - n) * 0.3})`; c.fillRect(X, Y, cell, cell);
      if (noise(seed + x * 3.1 + y * 5.9) > 0.93) { c.fillStyle = 'rgba(255,214,140,.62)'; c.fillRect(X + 5, Y + 12, cell - 10, cell - 18); }
      if (style === 'stone') { c.fillStyle = frame; c.fillRect(X, Y, 11, cell); c.fillRect(X, Y, cell, 15); c.fillStyle = 'rgba(8,24,46,.4)'; c.fillRect(X + 11, Y + 15, cell - 11, 5); c.fillRect(X + 11, Y + 15, 4, cell); }
    }
    for (let y = 0; y <= rows; y++) {
      const t = style === 'bands' ? 17 : 5;
      c.fillStyle = 'rgba(6,20,42,.42)'; c.fillRect(0, y * cell + t - 1, W, 4);
      c.fillStyle = frame; c.globalAlpha = style === 'glass' ? 0.5 : 1; c.fillRect(0, y * cell, W, t); if (y === rows) c.fillRect(0, H - 2, W, 2); c.globalAlpha = 1;
    }
    if (style !== 'stone') for (let x = 0; x <= cols * 2; x++) { c.fillStyle = x % 2 ? 'rgba(6,20,42,.22)' : 'rgba(214,232,246,.5)'; c.fillRect((x * cell) / 2 - 1, 0, x % 2 ? 1.5 : 3, H); }
  });
}

const tile = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

export function facadeMaterials() {
  const make = (map: THREE.Texture, roughness: number, metalness: number) =>
    new THREE.MeshStandardMaterial({ map: tile(map), roughness, metalness, vertexColors: true, envMapIntensity: 0.75 });
  return [
    make(glassFacade(1, [207, 60, 34], 8, 16, '#a8c0d2'), 0.22, 0.3),
    make(glassFacade(90, [204, 48, 36], 12, 24, '#efe8de', 'stone'), 0.45, 0.05),
    make(glassFacade(200, [212, 50, 26], 8, 16, '#d5dde4', 'bands'), 0.3, 0.2),
  ];
}

/** Box whose facade pattern keeps a constant real-world size whatever the building's dimensions. */
export function facadeBox(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const roof = Math.abs(n.getY(i)) > 0.5;
    const along = Math.abs(n.getX(i)) > 0.5 ? d : w;
    uv.setXY(i, roof ? 0.001 : uv.getX(i) * Math.max(1, Math.round(along / 6)) * 0.25, roof ? 0.001 : uv.getY(i) * Math.max(1, Math.round(h / 3.6)) * 0.0625);
  }
  return g;
}

/** The glass fronts of the three towers, taken from the proposal artwork, with crisp fins drawn over them. */
function towerGlass(art: THREE.Texture, tower: number) {
  return canvasTexture(1024, 2048, (c) => {
    const image = art.image as HTMLImageElement, w = image.width / 3, h = image.height;
    c.imageSmoothingQuality = 'high';
    c.drawImage(image, (tower + 0.03) * w, h * 0.065, w * 0.94, h * 0.935, 0, 0, 1024, 2048);
    for (let y = 1; y < 44; y++) { c.fillStyle = 'rgba(16,44,76,.62)'; c.fillRect(0, y * 46.5, 1024, 7); c.fillStyle = 'rgba(214,232,246,.28)'; c.fillRect(0, y * 46.5 + 7, 1024, 3); }
    for (let x = 0; x <= 22; x++) { c.fillStyle = 'rgba(20,48,80,.6)'; c.fillRect(x * 46.5 - 3, 0, 6, 2048); }
  });
}

/** Marina Bay Sands: three curving towers, each a pair of leaning slabs, under one SkyPark. */
export function marinaBaySands(art: THREE.Texture) {
  const group = new THREE.Group();
  const H = 118, W = 46;
  const facades = [0, 1, 2].map((i) => { const map = towerGlass(art, i); return new THREE.MeshStandardMaterial({ map, roughness: 0.35, metalness: 0.05, envMapIntensity: 0.35, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.28 }); });
  const side = new THREE.MeshStandardMaterial({ color: '#f6e9dd', roughness: 0.6 });
  const slab = (front: boolean, facade: THREE.Material) => {
    const g = new THREE.BoxGeometry(W, H, 7, 12, 24, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = p.getY(i) / H + 0.5, u = p.getX(i) / W;
      const splay = front ? 15 * (1 - v) ** 2.2 : -9 * (1 - v) ** 1.6;
      p.setZ(i, p.getZ(i) + splay + (front ? 4 : -4) - u * u * 6);
      p.setX(i, p.getX(i) * (1 - 0.05 * Math.sin(v * Math.PI)));
    }
    g.computeVertexNormals();
    return new THREE.Mesh(g, [side, side, side, side, facade, facade]);
  };
  const trim = new Kit();
  [-62, 0, 62].forEach((x, i) => {
    const tower = new THREE.Group();
    tower.add(slab(true, facades[i]), slab(false, facades[i]));
    tower.position.set(x, H / 2, -Math.abs(i - 1) * -5);
    tower.rotation.y = (i - 1) * -0.09;
    group.add(tower);
    trim.box(W + 2, 3, 21, { at: [x, H + 1, Math.abs(i - 1) * 5], turn: [0, (i - 1) * -0.09, 0], color: '#f4f5f4' });
  });
  // SkyPark: a long hull with an upswept, cantilevered bow.
  const hull = new THREE.SphereGeometry(1, 64, 20);
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const taper = (1 - Math.abs(x) ** 3.2) ** 0.5;
    const len = Math.max(1e-3, Math.hypot(y, z));
    p.setXYZ(i, x * 118 + 4, y > 0 ? 3.2 : (y / len) * 9.5 * taper + (Math.abs(x) ** 3) * 3, (z / len) * 15 * taper * (y > 0 ? 1 : 0.94) - x * x * -7);
  }
  hull.computeVertexNormals();
  trim.add(hull, { at: [0, H + 5.5, 0], color: '#fbfbf8' });
  trim.box(120, 0.8, 4.5, { at: [-6, H + 9, 9], color: '#38c4e0' });
  trim.box(150, 0.5, 15, { at: [-4, H + 8.7, 3], color: '#d8cbb0' });
  for (let i = 0; i < 48; i++) {
    const x = -92 + i * 3.9;
    trim.rod([x, H + 8.5, 1 + noise(i) * 4], [x, H + 12, 1 + noise(i) * 4], 0.25, '#8a6b48');
    trim.add(new THREE.IcosahedronGeometry(2.3 + noise(i * 3) * 1.7, 1), { at: [x, H + 13, 1 + noise(i) * 4], scale: [1, 0.75, 1], color: ['#2f7436', '#4c8f3c', '#7ba63f'][i % 3] });
  }
  trim.box(26, 7, 11, { at: [42, H + 12, 0], color: '#eef1f2' });
  // Podium and atrium between the towers.
  const podium = new THREE.Mesh(facadeBox(206, 14, 34), new THREE.MeshStandardMaterial({ map: tile(glassFacade(610, [200, 36, 46], 8, 16, '#f0ebe0')), roughness: 0.3, metalness: 0.25, envMapIntensity: 0.8 }));
  podium.position.set(0, 6, 12);
  group.add(podium);
  trim.box(210, 1, 40, { at: [0, 13.4, 13], color: '#f7f4ec' });
  for (let i = 0; i <= 26; i++) trim.rod([-102 + i * 7.85, 0, 31.5], [-102 + i * 7.85, 13, 31.5], 0.45, '#f7f4ec', 0.45, 6);
  trim.add(new THREE.CylinderGeometry(17, 17, 204, 32, 1, false, 0, Math.PI), { at: [0, 13, 24], turn: [0, 0, Math.PI / 2], scale: [0.55, 1, 1], color: '#a9cfe0' });
  group.add(trim.mesh(painted({ roughness: 0.45 }), false));
  return group;
}

/** ArtScience Museum: the petals were made from the proposal artwork; the columns, lobby and terrace are added here. */
export function artScienceMuseum(model: THREE.Object3D) {
  const group = new THREE.Group(), kit = new Kit(), size = 122;
  sculpted(model, 0.5, false);
  model.scale.multiplyScalar(size);
  model.position.multiplyScalar(size);
  model.position.y += 26;
  model.rotation.y = 0.61;
  group.add(model);
  kit.add(new THREE.CylinderGeometry(13, 14, 9, 36), { at: [0, 4.5, 0], color: '#8fb4c4' });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; kit.rod([Math.sin(a) * 17, 0, Math.cos(a) * 17], [Math.sin(a) * 20, 13, Math.cos(a) * 20], 0.7, '#6d6560', 0.7, 8); }
  kit.add(new THREE.CylinderGeometry(40, 41, 1.6, 56), { at: [0, 0.4, 0], color: '#e7dccb' });
  kit.add(new THREE.CylinderGeometry(32, 32, 0.8, 56), { at: [0, 1.5, 0], color: '#f3ebdf' });
  group.add(kit.mesh(painted({ roughness: 0.5 }), false));
  return group;
}

export class SingaporeFlyer {
  readonly group = new THREE.Group();
  private wheel: THREE.Mesh;
  constructor() {
    const R = 44, w = new Kit();
    for (const z of [-1.6, 1.6]) w.add(new THREE.TorusGeometry(R, 0.55, 8, 96), { at: [0, 0, z], color: '#eef2f4' });
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
      w.rod([0, 0, i % 2 ? 2 : -2], [x * R, y * R, 0], 0.13, '#cfd8dd', 0.13, 4);
      w.rod([x * R, y * R, -1.6], [x * R, y * R, 1.6], 0.3, '#eef2f4', 0.3, 5);
      w.add(new THREE.CapsuleGeometry(1.5, 3.4, 6, 12), { at: [x * (R + 2.3), y * (R + 2.3), 0], turn: [Math.PI / 2, 0, 0], color: '#5f9fc0' });
    }
    w.add(new THREE.CylinderGeometry(2.4, 2.4, 7, 20), { turn: [Math.PI / 2, 0, 0], color: '#dfe6ea' });
    this.wheel = w.mesh(painted({ roughness: 0.4, metalness: 0.2 }), false);
    this.wheel.position.y = 56;
    const legs = new Kit();
    for (const z of [-1, 1]) for (const x of [-1, 1]) legs.rod([x * 20, 0, z * 17], [0, 56, z * 3.5], 1, '#f2f5f6', 0.7, 10);
    legs.box(56, 9, 34, { at: [0, 4, 0], color: '#dfe5e6' });
    this.group.add(this.wheel, legs.mesh(painted(), false));
  }
  update(t: number) { this.wheel.rotation.z = t * 0.02; }
}

/** Supertree geometry, authored 1 unit = 1 m at 30 m tall; instances are scaled. */
export function supertreeGeometry() {
  const trunk = new Kit(), rods = new Kit();
  const profile = Array.from({ length: 20 }, (_, i) => { const v = i / 19; return new THREE.Vector2(1.5 + 1.3 * (1 - v) ** 3 + 0.5 * v ** 5, v * 24); });
  const g = new THREE.LatheGeometry(profile, 28);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + (noise(i * 1.7) - 0.4) * 0.22; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals();
  trunk.add(g, { color: '#4f8a4d' });
  for (let i = 0; i < 170; i++) {
    const a = noise(i) * Math.PI * 2, y = noise(i * 3) * 22, v = y / 24, r = 1.62 + 1.3 * (1 - v) ** 3;
    trunk.add(new THREE.IcosahedronGeometry(0.22 + noise(i * 5) * 0.24, 0), { at: [Math.cos(a) * r, y, Math.sin(a) * r], color: ['#3f7f44', '#6aa851', '#c2468e', '#8f3f9f', '#5c9a4a', '#e07fae'][i % 6] });
  }
  const N = 24;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), R = 11.5;
    const at = (r: number, y: number, off = 0): V3 => [Math.cos(a + off) * r, y, Math.sin(a + off) * r];
    rods.tube([[c * 3, 0, s * 3], [c * 1.95, 9, s * 1.95], [c * 2, 18, s * 2], [c * 3.6, 23.5, s * 3.6], [c * 7.4, 27.4, s * 7.4], [c * R, 29.6, s * R]], 0.13, '#9b4fb0', 11, 4);
    rods.tube([at(5, 25.2), at(8, 27.8, 0.13), at(R * 0.98, 29.5, 0.13)], 0.09, '#b86cc6', 4, 3);
    rods.tube([at(5, 25.2), at(8, 27.8, -0.13), at(R * 0.98, 29.5, -0.13)], 0.09, '#b86cc6', 4, 3);
  }
  for (const [r, y] of [[3.6, 23.5], [6.2, 26.4], [9, 28.5], [11.5, 29.6]]) rods.add(new THREE.TorusGeometry(r, 0.12, 4, 36), { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], color: '#a65ab8' });
  for (let i = 0; i < 90; i++) { const a = noise(i * 9) * Math.PI * 2, r = 4 + noise(i * 4) * 6.8; rods.add(new THREE.IcosahedronGeometry(0.35 + noise(i) * 0.35, 0), { at: [Math.cos(a) * r, 23.4 + (r - 3) * 0.72, Math.sin(a) * r], scale: [1, 0.6, 1], color: i % 3 ? '#5aa052' : '#d06aa8' }); }
  return { trunk: trunk.geometry(), rods: rods.geometry() };
}

/** Cooled conservatory: a ribbed glass shell. */
export function glassDome(rx: number, ry: number, rz: number) {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#9fd0dc', roughness: 0.12, metalness: 0.55, envMapIntensity: 1.3 }));
  shell.scale.set(rx, ry, rz);
  const ribs = new Kit();
  for (let i = -6; i <= 6; i++) {
    const x = (i / 6.6) * rx, k = Math.sqrt(1 - (x / rx) ** 2), pts: V3[] = [];
    for (let j = 0; j <= 16; j++) { const a = (j / 16) * Math.PI; pts.push([x * 1.01, Math.sin(a) * ry * k * 1.03, Math.cos(a) * rz * k * 1.03]); }
    ribs.tube(pts, 0.45, '#f7f9f9', 24, 6);
  }
  group.add(shell, ribs.mesh(painted({ roughness: 0.4 }), false));
  return group;
}

/** Marina Barrage: spiral green-roof building, and the tidal gates across the channel. */
export function marinaBarrage(channel: number) {
  const kit = new Kit(), seg = 72, sweep = Math.PI * 1.75;
  const y = (f: number) => 1.2 + f * 8.5;
  const ring = (r0: number, r1: number, yOf: (f: number) => number, color: string, wall = false) => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const f = i / seg, a = f * sweep;
      pos.push(Math.cos(a) * r0, yOf(f), Math.sin(a) * r0, Math.cos(a) * r1, wall ? 0 : yOf(f), Math.sin(a) * r1); uv.push(0, f, 1, f);
      if (i < seg) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    kit.add(g, { color });
  };
  ring(15, 33, y, '#6bbf4c'); ring(14.2, 15, (f) => y(f) + 0.35, '#f4f3ee'); ring(33, 33.9, (f) => y(f) + 0.35, '#f4f3ee');
  ring(33.6, 33.6, y, '#8fbccb', true); ring(14.4, 14.4, y, '#8fbccb', true);
  for (let i = 0; i <= 78; i++) { const f = i / 78, a = f * sweep, main = i % 3 === 0; kit.rod([Math.cos(a) * 33.8, 0, Math.sin(a) * 33.8], [Math.cos(a) * 33.8, y(f), Math.sin(a) * 33.8], main ? 0.3 : 0.08, main ? '#f4f3ee' : '#d5e4ea'); }
  for (const level of [0.36, 0.7]) ring(33.95, 33.95, (f) => y(f) * level + 0.12, '#f4f3ee', false);
  kit.add(new THREE.CylinderGeometry(9, 9, 0.5, 40), { at: [0, 0.3, 0], color: '#7ecbe0' });
  const building = kit.mesh(painted({ roughness: 0.7, side: THREE.DoubleSide }), false);

  const gates = new Kit(), n = 9, w = channel / n;
  for (let i = 0; i <= n; i++) {
    gates.box(1.1, 4.4, 9, { at: [i * w, 0.2, 0], color: '#c9cdc6' });
    gates.add(new THREE.CylinderGeometry(0.55, 0.55, 4.4, 16), { at: [i * w, 0.2, 4.5], color: '#c9cdc6' });
    gates.rod([i * w, 2, 3], [i * w, 6.6, 1], 0.16, '#3d7fa3').rod([i * w, 2, -2], [i * w, 6.6, 1], 0.16, '#3d7fa3');
    if (i < n) gates.box(w - 2, 3, 0.8, { at: [(i + 0.5) * w, -0.4, 3.4], turn: [-0.35, 0, 0], color: '#3d7fa3' });
  }
  gates.box(channel, 0.4, 4.6, { at: [channel / 2, 2.5, -1.4], color: '#b9a98c' });
  for (const z of [0.8, -3.6]) { gates.box(channel, 0.08, 0.08, { at: [channel / 2, 3.7, z], color: '#f0f2f2' }); for (let i = 0; i <= channel / 2; i++) gates.rod([i * 2, 2.6, z], [i * 2, 3.7, z], 0.04, '#dfe5e6', 0.04, 5); }
  return { building, gates: gates.mesh(painted({ roughness: 0.65 }), false) };
}

export function sailboat(color: string) {
  const kit = new Kit();
  const hull = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  kit.add(hull, { scale: [1.5, 1.4, 5.2], at: [0, 1, 0], color: '#fdfdfd' });
  kit.add(new THREE.CylinderGeometry(1, 1, 0.12, 24), { scale: [1.5, 1, 5.2], at: [0, 1, 0], color: '#c79a63' });
  kit.rod([0, 1, 0.6], [0, 13, 0.6], 0.09, '#e9ecee');
  const sail = (pts: [number, number][], c: string) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); kit.add(new THREE.ShapeGeometry(s), { turn: [0, Math.PI / 2, 0], color: c }); };
  sail([[-0.4, 2.2], [-0.4, 12.6], [4.3, 2.2]], '#ffffff');
  sail([[-0.9, 12], [-4.9, 1.8], [-0.9, 2.2]], color);
  return kit.mesh(painted({ side: THREE.DoubleSide, roughness: 0.6 }), false);
}
