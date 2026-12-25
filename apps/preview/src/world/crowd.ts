import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Assets } from '../core/assets';
import { FULL, QUICK } from '../game/course';
import { noise } from './kit';
import { bay, coast, PLACES, type Route } from './path';

type Rgb = [number, number, number];
/** `at` to `to` is the part of the recording that plays; `beat` is its speed. */
export interface Look { who: 'runner' | 'rider'; clip: string; at: number; to: number; beat: number; top: Rgb; legs: Rgb; sleeves?: boolean }
const FRAMES = 14;

/** Recorded movement baked into a few shapes that blend smoothly, so a crowd costs almost nothing to animate. */
const LOOKS: Look[] = [
  { who: 'runner', clip: 'clap', at: 3.0, to: 4.2, beat: 1, top: [255, 98, 77], legs: [236, 232, 222] },
  { who: 'rider', clip: 'clap', at: 5.0, to: 6.2, beat: 0.94, top: [246, 246, 242], legs: [70, 92, 128] },
  { who: 'runner', clip: 'wave', at: 1.7, to: 3.3, beat: 0.95, top: [255, 206, 69], legs: [58, 74, 110] },
  { who: 'rider', clip: 'wave', at: 1.8, to: 3.4, beat: 1.05, top: [40, 132, 190], legs: [214, 200, 170] },
  { who: 'runner', clip: 'victory', at: 0, to: 0.8, beat: 1, top: [240, 120, 170], legs: [40, 48, 66] },
  { who: 'rider', clip: 'victory', at: 0, to: 0.8, beat: 0.9, top: [255, 140, 60], legs: [48, 58, 80] },
];
const VIEW_DISTANCE = 75;

/** Recolours clothing only: skin, shoes and hair keep their own colours. */
export function dress(source: THREE.Texture, look: Look) {
  const image = source.image as ImageBitmap, canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(image, 0, 0, 512, 512);
  const pixels = c.getImageData(0, 0, 512, 512), d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]], light = Math.max(r, g, b) / 255;
    const teal = g > r * 1.6 && b > r * 1.5 && light > 0.2, gold = r > 150 && g > 85 && b < g * 0.62 && r > b * 2.6;
    const navy = b > r * 1.35 && b > g * 1.15 && light < 0.55;
    const shirt = look.sleeves && navy && ((i / 4) % 512) > 132 && ((i / 4) % 512) < 380 && Math.floor(i / 2048) > 38 && Math.floor(i / 2048) < 432 && !(Math.floor(i / 2048) > 300 && (((i / 4) % 512) < 160 || ((i / 4) % 512) > 352));
    if (shirt) { const k = 0.62 + light * 0.95; d[i] = Math.min(255, look.top[0] * k); d[i + 1] = Math.min(255, look.top[1] * k); d[i + 2] = look.top[2] * k; continue; }
    const to = (look.who === 'runner' ? teal : gold) ? look.top : navy || teal ? look.legs : null;
    // Bare calves instead of the cyclist's long socks.
    const u = (i / 4) % 512, v = Math.floor(i / 4 / 512);
    if (look.who === 'rider' && v > 148 && v < 298 && (u < 137 || u > 363) && light > 0.8 && r - b < 30) { d[i] = 206; d[i + 1] = 152; d[i + 2] = 122; continue; }
    if (!to) continue;
    const k = navy ? 0.85 + light * 0.4 : 0.35 + light * 0.85;
    d[i] = to[0] * k; d[i + 1] = to[1] * k; d[i + 2] = to[2] * k;
  }
  c.putImageData(pixels, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = source.flipY;
  return t;
}

export class Crowd {
  readonly group = new THREE.Group();
  private people: { root: THREE.Group; meshes: THREE.Mesh[]; route: Route; s: number; beat: number; seconds: number; phase: number }[] = [];

  constructor(assets: Assets) {
    const figures = LOOKS.map((look) => this.bake(look, assets.runner, look.who === 'runner' ? assets.runner : assets.rider));
    const stand = (route: Route, s: number, side: number, look: number, k: number) => {
      const root = new THREE.Group(), beat = LOOKS[look].beat;
      const meshes = figures[look].map(({ geometry, material }) => {
        const m = new THREE.Mesh(geometry, material);
        m.castShadow = true;
        root.add(m);
        return m;
      });
      // Everyone turns toward the approaching player.
      route.place(root, s, side, 0, (side > 0 ? 1 : -1) * route.hand * (-0.95 + noise(k) * 0.4));
      root.scale.setScalar(0.96 + noise(k * 3) * 0.08);
      this.group.add(root);
      this.people.push({ root, meshes, route, s, beat, seconds: LOOKS[look].to - LOOKS[look].at, phase: noise(k * 7) * 6 });
    };
    let k = 0;
    const group = (route: Route, s: number, people: number) => {
      for (let i = 0; i < people; i++, k++) stand(route, s + i * 1.2 + noise(k) * 0.4, 5.75 + noise(k * 5) * 0.4, (k * 5 + 1) % 6, k);
      if (k % 3 !== 1) { stand(route, s + 3, -5.3, (k + 3) % 6, k + 50); k++; }
    };
    const start = PLACES.runStart;
    for (const s of [PLACES.merlion - start + 9, PLACES.merlion - start + 40, PLACES.merlion - start + 92]) group(bay, start + s, 2);
    // A few more people wherever something happens: each new section and both finish lines.
    for (const at of FULL.sections.slice(1).map((x) => x.at)) group(bay, start + FULL.distance(at) + 3, 3);
    for (const x of [FULL, QUICK]) { group(bay, start + x.distance(x.finishAt) - 6, 3); group(bay, start + x.distance(x.finishAt) + 5, 3); }
    for (let s = 380; s < 2000; s += 118) if (s < PLACES.helixFrom - start || s > PLACES.helixTo - start) group(bay, start + s, 2);
    for (const s of [PLACES.rideStart + 12, PLACES.barrage, PLACES.barrage + 95, PLACES.gardens - 4, PLACES.gardens + 70, PLACES.gardens + 160, PLACES.gardens + 250]) group(coast, s, 2);
  }

  private bake(look: Look, motion: GLTF, body: GLTF) {
    const model = clone(body.scene) as THREE.Group;
    model.scale.setScalar(0.01);
    const mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(motion.animations.find((a) => a.name === look.clip)!).play();
    const skins: THREE.SkinnedMesh[] = [];
    model.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh); });
    const freeze = (time: number) => {
      mixer.setTime(time);
      model.updateMatrixWorld(true);
      return skins.map((mesh) => {
        mesh.skeleton.update();
        const out = new Float32Array(mesh.geometry.attributes.position.count * 3), v = new THREE.Vector3();
        for (let i = 0; i < out.length / 3; i++) mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).toArray(out, i * 3);
        return out;
      });
    };
    const frames = Array.from({ length: FRAMES }, (_, i) => freeze(look.at + ((look.to - look.at) * i) / (FRAMES - 1)));
    return skins.map((mesh, i) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setIndex(mesh.geometry.index);
      geometry.setAttribute('position', new THREE.BufferAttribute(frames[0][i], 3));
      geometry.setAttribute('uv', mesh.geometry.attributes.uv);
      geometry.morphAttributes.position = frames.slice(1).map((f) => new THREE.BufferAttribute(f[i], 3));
      geometry.computeVertexNormals();
      const original = mesh.material as THREE.MeshStandardMaterial;
      if (original.name !== 'body') return { geometry, material: original as THREE.Material };
      const material = original.clone();
      material.map = dress(original.map!, look);
      return { geometry, material: material as THREE.Material };
    });
  }

  update(time: number, route: Route, s: number) {
    for (const p of this.people) {
      const ahead = route.ahead(p.s, s);
      p.root.visible = p.route === route && ahead > -9 && ahead < VIEW_DISTANCE;
      if (!p.root.visible) continue;
      // Play forward then back, so the loop never jumps. Everyone also shifts their weight in their own time.
      const lap = (((time * p.beat) / p.seconds + p.phase) % 2 + 2) % 2, at = (lap < 1 ? lap : 2 - lap) * (FRAMES - 1), i = Math.min(FRAMES - 2, Math.floor(at)), k = at - i;
      for (const m of p.meshes) { const w = m.morphTargetInfluences!; w.fill(0); if (i > 0) w[i - 1] = 1 - k; w[i] = k; }
      p.root.rotation.z = Math.sin(time * 0.9 + p.phase * 3) * 0.022;
      p.root.rotation.x = Math.sin(time * 0.7 + p.phase * 5) * 0.014;
    }
  }
}
