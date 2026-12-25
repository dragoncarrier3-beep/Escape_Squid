import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, canvasTexture, painted } from '../world/kit';
import type { ObstacleKind } from './course';

const stripes = (w: number, h: number, step: number) => canvasTexture(w, h, (c) => {
  c.fillStyle = '#ff6a1c'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff6ea';
  for (let x = -h; x < w + h; x += step) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + step / 2, h); c.lineTo(x + step / 2 + h * 0.8, 0); c.lineTo(x + h * 0.8, 0); c.fill(); }
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(90,20,0,.28)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
});
const chevrons = () => canvasTexture(768, 128, (c) => {
  c.fillStyle = '#ff6a1c'; c.fillRect(0, 0, 768, 128);
  c.strokeStyle = '#fff6ea'; c.lineWidth = 15; c.lineJoin = 'miter';
  for (const x of [128, 384, 640]) for (const y of [26, 60]) { c.beginPath(); c.moveTo(x - 46, y); c.lineTo(x, y + 34); c.lineTo(x + 46, y); c.stroke(); }
});

/** Obstacles built once per kind and shared by every placement: soft, rounded event barriers. Each spans one lane. */
export function obstacleParts() {
  const coat = painted({ roughness: 0.38 }), block = new THREE.MeshStandardMaterial({ map: stripes(256, 128, 118), roughness: 0.36 }), beam = new THREE.MeshStandardMaterial({ map: stripes(512, 64, 100), roughness: 0.36 }), sign = new THREE.MeshStandardMaterial({ map: chevrons(), roughness: 0.4 });
  const legs = new Kit(), posts = new Kit();
  for (const x of [-1.2, 1.2]) {
    legs.add(new RoundedBoxGeometry(0.2, 0.56, 0.24, 2, 0.05), { at: [x, 0.3, 0], color: '#f2541b' }).add(new RoundedBoxGeometry(0.3, 0.12, 0.66, 2, 0.04), { at: [x, 0.06, 0], color: '#22262c' });
    posts.rod([x * 1.13, 0.4, 0], [x * 1.13, 1.6, 0], 0.075, '#cfd6da', 0.075, 12).add(new RoundedBoxGeometry(0.34, 0.5, 0.34, 2, 0.06), { at: [x * 1.13, 0.25, 0], color: '#f2541b' }).add(new RoundedBoxGeometry(0.22, 0.56, 0.24, 2, 0.05), { at: [x * 1.17, 1.76, 0], color: '#f2541b' });
  }
  const shared = { legs: legs.geometry(), posts: posts.geometry(), block: new RoundedBoxGeometry(1.36, 0.62, 0.62, 4, 0.13), beam: new RoundedBoxGeometry(2.72, 0.27, 0.2, 3, 0.06), sign: new RoundedBoxGeometry(2.72, 0.5, 0.2, 3, 0.07) };
  const part = (g: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0) => { const m = new THREE.Mesh(g, material); m.position.set(x, y, 0); m.castShadow = m.receiveShadow = true; return m; };
  const group = (...parts: THREE.Object3D[]) => new THREE.Group().add(...parts);
  const kinds: Record<ObstacleKind, () => THREE.Group> = {
    hurdle: () => group(part(shared.legs, coat), part(shared.beam, beam, 0, 0.62)),
    barrier: () => group(...[0.33, 0.95].flatMap((y) => [-0.69, 0.69].map((x) => part(shared.block, block, x, y)))),
    bar: () => group(part(shared.posts, coat), part(shared.sign, sign, 0, 1.76)),
  };
  return kinds;
}

/** Truss gateway over the whole track with a readable banner. */
export function arch(title: string, subtitle: string, color: string, checkered = false) {
  const kit = new Kit(), W = 5.6, H = 5.4;
  for (const x of [-W, W]) {
    for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) kit.rod([x + dx, 0, dz], [x + dx, H, dz], 0.05, '#eef2f4', 0.05, 8);
    for (let i = 0; i < 9; i++) { const y = i * 0.6; kit.rod([x - 0.25, y, 0.25], [x + 0.25, y + 0.6, 0.25], 0.025, '#d3dbe0'); kit.rod([x - 0.25, y + 0.6, -0.25], [x + 0.25, y, -0.25], 0.025, '#d3dbe0'); }
    kit.box(1.1, 0.25, 1.1, { at: [x, 0.12, 0], color: '#22303d' });
  }
  kit.box(W * 2 + 0.7, 1.5, 0.42, { at: [0, H, 0], color });
  const g = new THREE.Group(), frame = kit.mesh(painted({ roughness: 0.4, metalness: 0.15 }));
  g.add(frame);
  const map = canvasTexture(1024, 128, (c) => {
    c.fillStyle = color; c.fillRect(0, 0, 1024, 128);
    if (checkered) for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) for (const o of [0, 832]) { c.fillStyle = (x + y) % 2 ? '#fff' : '#09213f'; c.fillRect(o + x * 32, y * 32, 32, 32); }
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'italic 700 62px Poppins, sans-serif'; c.fillText(title, 512, subtitle ? 48 : 66);
    if (subtitle) { c.font = 'italic 600 30px Poppins, sans-serif'; c.fillText(subtitle, 512, 100); }
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 + 0.5, 1.4), new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.04 }));
  face.position.set(0, H, 0.22);
  const back = face.clone();
  back.position.z = -0.22;
  back.rotation.y = Math.PI;
  g.add(face, back);
  return g;
}

const arrowPaint = new THREE.MeshStandardMaterial({ color: '#04b9c6', emissive: '#00b4c4', emissiveIntensity: 0.42, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
/** Double chevron painted on the track, pointing left (-1) or right (1). */
export function laneArrows(direction: -1 | 1) {
  const g = new THREE.Group();
  for (const step of [0, 1]) {
    const shape = new THREE.Shape([[0, 0], [0.62, 0.8], [1.12, 0.8], [0.5, 0], [1.12, -0.8], [0.62, -0.8]].map(([x, y]) => new THREE.Vector2((x + step * 0.95 - 1) * -direction, y)));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 2 }), arrowPaint);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.05;
    m.receiveShadow = true;
    g.add(m);
  }
  g.scale.set(0.8, 1, 0.8);
  return g;
}

export function startLine() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.32), new THREE.MeshStandardMaterial({ color: '#fffaf2', roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.035;
  m.receiveShadow = true;
  return new THREE.Group().add(m);
}

export function finishLine() {
  const map = canvasTexture(288, 64, (c) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 9; x++) { c.fillStyle = (x + y) % 2 ? '#fff' : '#111'; c.fillRect(x * 32, y * 32, 32, 32); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 2), new THREE.MeshStandardMaterial({ map, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.035;
  m.receiveShadow = true;
  const g = new THREE.Group();
  g.add(m);
  return g;
}
