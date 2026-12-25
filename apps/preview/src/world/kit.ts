import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type V3 = [number, number, number];
interface Placement { at?: V3; turn?: V3; scale?: V3 | number; color?: THREE.ColorRepresentation }

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

/** Collects shaped parts and bakes them into one mesh, so detailed props cost a single draw call. */
export class Kit {
  private parts: THREE.BufferGeometry[] = [];

  add(source: THREE.BufferGeometry, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, color = '#fff' }: Placement = {}) {
    const g = source.index ? source.toNonIndexed() : source.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    dummy.position.set(...at);
    dummy.rotation.set(...turn);
    if (typeof scale === 'number') dummy.scale.setScalar(scale); else dummy.scale.set(...scale);
    dummy.updateMatrix();
    g.applyMatrix4(dummy.matrix);
    this.paint(g, color);
    this.parts.push(g);
    return this;
  }

  box(w: number, h: number, d: number, p?: Placement) { return this.add(new THREE.BoxGeometry(w, h, d), p); }
  rod(from: V3, to: V3, r: number, color?: THREE.ColorRepresentation, r2 = r, sides = 6) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), dir = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r2, r, dir.length(), sides, 1).toNonIndexed();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    const mid = a.add(b).multiplyScalar(0.5);
    g.translate(mid.x, mid.y, mid.z);
    this.paint(g, color ?? '#fff');
    this.parts.push(g);
    return this;
  }
  tube(points: V3[], r: number, color?: THREE.ColorRepresentation, segments = 24, sides = 6) {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, r, sides), { color });
  }

  private paint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
    tint.set(color);
    const c = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < c.length; i += 3) { c[i] = tint.r; c[i + 1] = tint.g; c[i + 2] = tint.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }

  geometry() { return mergeGeometries(this.parts)!; }
  mesh(material: THREE.Material, shadows = true) {
    const m = new THREE.Mesh(this.geometry(), material);
    m.castShadow = m.receiveShadow = shadows;
    return m;
  }
}

export const painted = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, ...o });

/** Repeatable pseudo-random number in 0–1, so scenery is identical on every visit. */
export const noise = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d', { willReadFrequently: true })!);
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Prepares a model made from the proposal artwork: smooth shading and a matt, painted finish. */
export function sculpted(model: THREE.Object3D, roughness: number, castShadow: boolean) {
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.computeVertexNormals();
    const { map } = mesh.material as THREE.MeshStandardMaterial;
    if (map) map.anisotropy = 8;
    mesh.material = new THREE.MeshStandardMaterial({ map, roughness, envMapIntensity: 0.8 });
    mesh.castShadow = castShadow;
  });
  return model;
}
