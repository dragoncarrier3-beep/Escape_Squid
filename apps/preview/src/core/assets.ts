import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const TEXTURES = {
  sky: 'sky.jpg', water: 'waternormals.jpg',
  grass: 'leafy_grass_diff.jpg', hotel: 'hotel.jpg', palmLeaf: 'palmleaf.webp', bark: 'bark.webp', leaves: 'leaves.webp', treeBark: 'treebark.webp', orchid: 'orchid.webp', heliconia: 'heliconia.webp', leaf: 'leaf.webp',
} as const;
const COLOR = new Set<string>(['sky', 'grass', 'hotel', 'palmLeaf', 'bark', 'leaves', 'treeBark', 'orchid', 'heliconia', 'leaf']);

export interface Assets { textures: Record<keyof typeof TEXTURES, THREE.Texture>; hero: GLTF; runner: GLTF; rider: GLTF; cyclist: GLTF; merlion: GLTF; museum: GLTF }

export async function loadAssets(onProgress: (fraction: number) => void): Promise<Assets> {
  const base = `${import.meta.env.BASE_URL}assets/`;
  const names = Object.keys(TEXTURES) as (keyof typeof TEXTURES)[];
  let done = 0;
  const total = names.length + 6;
  const step = <T>(p: Promise<T>) => p.then((v) => { onProgress(++done / total); return v; });

  const images = new THREE.TextureLoader();
  const models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [hero, runner, rider, cyclist, merlion, museum, ...loaded] = await Promise.all([
    step(models.loadAsync(`${base}models/hero.glb`)),
    step(models.loadAsync(`${base}models/runner.glb`)),
    step(models.loadAsync(`${base}models/rider.glb`)),
    step(models.loadAsync(`${base}models/cyclist.glb`)),
    step(models.loadAsync(`${base}models/merlion.glb`)),
    step(models.loadAsync(`${base}models/museum.glb`)),
    ...names.map((n) => step(images.loadAsync(`${base}textures/${TEXTURES[n]}`))),
  ] as [Promise<GLTF>, Promise<GLTF>, Promise<GLTF>, Promise<GLTF>, Promise<GLTF>, Promise<GLTF>, ...Promise<THREE.Texture>[]]);

  const textures = {} as Assets['textures'];
  names.forEach((n, i) => {
    const t = loaded[i];
    if (COLOR.has(n)) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    textures[n] = t;
  });
  textures.sky.mapping = THREE.EquirectangularReflectionMapping;
  return { textures, hero, runner, rider, cyclist, merlion, museum };
}
