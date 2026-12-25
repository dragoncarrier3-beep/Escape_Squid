import * as THREE from 'three';
import type { Assets } from '../core/assets';
import { LANE_WIDTH } from '../game/course';
import { Crowd } from './crowd';
import { Kit, canvasTexture, noise, painted } from './kit';
import { artScienceMuseum, facadeBox, facadeMaterials, glassDome, marinaBarrage, marinaBaySands, sailboat, SingaporeFlyer, supertreeGeometry } from './landmarks';
import { Merlion } from './merlion';
import { bay, coast, PLACES, type Route } from './path';
import { addWind, cardGeometry, leafyPlant, palmGeometry, shadeTree } from './plants';
import { Along, bumboat, cafe, esplanade, fullerton, grandstand, helixBridge, interiorTexture, pavingTexture, ribbon, rubberTexture } from './waterfront';

const CHUNK = 80;
const TRACK = LANE_WIDTH * 1.5 + 0.25;
const QUAY = -8.4;
/** Low golden sun over the bay, slightly south of east; it matches the sun painted in the sky image. */
const SUN = new THREE.Vector3(Math.cos(0.14) * Math.cos(0.42), Math.sin(0.42), Math.sin(0.14) * Math.cos(0.42));
type V3 = [number, number, number];
type Placing = { s: number; side: number; y?: number; turn: number; scale: number };

export class World {
  readonly scene = new THREE.Scene();
  readonly sun = new THREE.DirectionalLight('#ffbd6b', 5.4);
  readonly merlion: Merlion;
  readonly fill = new THREE.DirectionalLight('#ffe2c6', 1.85);
  private flyer = new SingaporeFlyer();
  private crowd: Crowd;
  private chunks: { route: Route; from: number; group: THREE.Group }[] = [];
  private time = { value: 0 };
  private boats: { boat: THREE.Object3D; x: number; z: number; yaw: number; speed: number; reach: number }[] = [];
  private materials: ReturnType<World['makeMaterials']>;
  private shapes = { palm: palmGeometry(), tree: shadeTree(), plant: leafyPlant(), orchid: cardGeometry(1.3, 1.25), heliconia: cardGeometry(1.4, 1.5) };

  constructor(renderer: THREE.WebGLRenderer, private assets: Assets) {
    const { scene } = this, { sky } = assets.textures;
    this.merlion = new Merlion(assets.merlion.scene);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(sky).texture;
    pmrem.dispose();
    scene.background = sky;
    scene.fog = new THREE.Fog('#dfe2e6', 480, 3400);
    scene.add(new THREE.HemisphereLight('#a9ccff', '#f3b27c', 0.62));
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -27; cam.right = cam.top = 27; cam.near = 1; cam.far = 150;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.035;
    scene.add(this.sun, this.sun.target, this.fill, this.fill.target);
    this.materials = this.makeMaterials();

    this.buildWater();
    this.buildSun();
    this.buildLand();
    this.buildRoute(bay, bay.length);
    this.buildRoute(coast, coast.length - 6);
    this.buildCity();
    this.buildLandmarks();
    this.crowd = new Crowd(assets);
    scene.add(this.crowd.group);
  }

  private makeMaterials() {
    const rubber = rubberTexture(), paving = pavingTexture();
    const cut = (map: THREE.Texture, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.65, envMapIntensity: 0.7, ...extra });
    // Mostly lit by their own picture, so petals keep their colour in both low sun and shade.
    const flower = (map: THREE.Texture) => cut(map, { color: '#5e5a62', roughness: 1, envMapIntensity: 0.3, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.62 });
    const m = {
      track: new THREE.MeshStandardMaterial({ map: rubber, bumpMap: rubber, bumpScale: 0.5, roughness: 0.72, envMapIntensity: 0.75 }),
      paving: new THREE.MeshStandardMaterial({ map: paving, color: '#c3b3a4', roughness: 0.34, metalness: 0.05, envMapIntensity: 0.9 }),
      grass: new THREE.MeshStandardMaterial({ map: this.assets.textures.grass, color: '#93cc62', roughness: 1, envMapIntensity: 0.5 }),
      paint: new THREE.MeshStandardMaterial({ color: '#fffaf2', roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      stone: new THREE.MeshStandardMaterial({ color: '#cbbfae', roughness: 0.8 }),
      steel: painted({ metalness: 0.75, roughness: 0.26, envMapIntensity: 1.2 }),
      wire: new THREE.MeshStandardMaterial({ color: '#8fd6d8', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, roughness: 0.05, metalness: 0.1, envMapIntensity: 1.5 }),
      props: painted({ roughness: 0.62, envMapIntensity: 0.8 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }),
      interior: new THREE.MeshStandardMaterial({ map: interiorTexture(), roughness: 0.12, metalness: 0.1, emissive: '#ffffff', emissiveIntensity: 0.75, side: THREE.DoubleSide }),
      halo: new THREE.PointsMaterial({ size: 1.5, map: haloTexture(), color: '#ffbf66', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
      palmLeaf: cut(this.assets.textures.palmLeaf, { color: '#b4d692', roughness: 0.6 }), palmBark: painted({ roughness: 0.9, map: this.assets.textures.bark }),
      canopy: cut(this.assets.textures.leaves, { alphaTest: 0.45, color: '#a6d692' }), treeBark: painted({ roughness: 0.95, map: this.assets.textures.treeBark }),
      plant: painted({ map: this.assets.textures.leaf, color: '#7d8a74', alphaTest: 0.45, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.4, emissive: '#ffffff', emissiveMap: this.assets.textures.leaf, emissiveIntensity: 0.16 }),
      orchid: flower(this.assets.textures.orchid), heliconia: flower(this.assets.textures.heliconia),
      palmDepth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.assets.textures.palmLeaf, alphaTest: 0.42, side: THREE.DoubleSide }),
    };
    m.interior.emissiveMap = m.interior.map;
    m.glow.toneMapped = false;
    addWind(m.palmLeaf, this.time, 0.05, 6.2);
    addWind(m.canopy, this.time, 0.012, 4);
    addWind(m.plant, this.time, 0.045, 0.2);
    addWind(m.orchid, this.time, 0.05, 0.3);
    addWind(m.heliconia, this.time, 0.05, 0.3);
    return m;
  }

  private buildWater() {
    const normal = this.assets.textures.water;
    normal.repeat.set(300, 300);
    const m = new THREE.MeshStandardMaterial({ color: '#0a86ab', roughness: 0.1, metalness: 0, normalMap: normal, normalScale: new THREE.Vector2(0.8, 0.8), envMapIntensity: 0.36 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.time;
      shader.fragmentShader = `uniform float uTime;\n${shader.fragmentShader}`.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(
        'texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0',
        `texture2D( normalMap, vNormalMapUv + vec2( uTime * 0.018, uTime * 0.011 ) ).xyz
          + texture2D( normalMap, vNormalMapUv * 0.37 - vec2( uTime * 0.009, uTime * 0.013 ) ).xyz - 1.0`));
    };
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(6400, 6400), m);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -1.7, 0);
    this.scene.add(sea);
  }

  /** Glare around the sun. It sits beyond the skyline, so towers and palms pass in front of it. */
  private buildSun() {
    const map = canvasTexture(512, 512, (c) => {
      c.translate(256, 256);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 256);
      g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.07, 'rgba(255,240,190,.95)'); g.addColorStop(0.2, 'rgba(255,200,110,.42)'); g.addColorStop(0.5, 'rgba(255,160,80,.12)'); g.addColorStop(1, 'rgba(255,140,60,0)');
      c.fillStyle = g; c.fillRect(-256, -256, 512, 512);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 16; i++) { c.save(); c.rotate((i / 16) * Math.PI * 2 + 0.1); const len = i % 2 ? 130 : 240, r = c.createLinearGradient(0, 0, len, 0); r.addColorStop(0, 'rgba(255,240,200,.75)'); r.addColorStop(1, 'rgba(255,190,100,0)'); c.fillStyle = r; c.beginPath(); c.moveTo(0, -7); c.lineTo(len, 0); c.lineTo(0, 7); c.fill(); c.restore(); }
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
    sprite.scale.setScalar(760);
    sprite.position.copy(SUN).multiplyScalar(2700);
    this.sunSprite = sprite;
    this.scene.add(sprite);
  }
  private sunSprite!: THREE.Sprite;
  private farShore: THREE.Object3D[] = [];

  private buildLand() {
    const { paving, grass } = this.materials, add = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.receiveShadow = false; this.scene.add(o); };
    // Everything west, south and north of the bay is one continuous shore; the bridge crosses open water.
    const spans: [number, number, (s: number) => number][] = [[PLACES.helixTo, PLACES.helixTo + 200, (s) => 46 + ((s - PLACES.helixTo) / 200) * 300], [PLACES.helixTo + 200, bay.length + PLACES.sands - 230, () => 346]];
    for (const [from, to, width] of spans) for (let s = from; s < to; s += 120) {
      const e = Math.min(to, s + 120), w = Math.min(width(s), width(e));
      add(ribbon(bay, s, e, 21.8, 44, 0.04, 6, 0.04, 8), grass);
      add(ribbon(bay, s, e, 44, w, 0.02, 9, 0.02, 12), paving);
    }
    for (const s of [PLACES.helixFrom, PLACES.helixTo]) { const wall = new Kit(), a = new Along(wall, bay); a.box(s, 26, -1.2, [36, 2.5, 0.8], '#cbbfae'); this.scene.add(wall.mesh(this.materials.props, false)); }
    // The gardens peninsula lies between the hotel and the outer shore.
    const outline: THREE.Vector2[] = [], corner = (r: Route, s: number, side: number) => { const f = r.at(s, side); outline.push(new THREE.Vector2(f.x, -f.z)); };
    for (let s = PLACES.sands - 232; s <= PLACES.helixFrom; s += 12) corner(bay, s, 21);
    for (let s = coast.length - 8; s >= 2; s -= 12) corner(coast, s, 21);
    const garden = new THREE.ShapeGeometry(new THREE.Shape(outline)), uv = garden.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 6, uv.getY(i) / 6);
    garden.rotateX(-Math.PI / 2); garden.translate(0, 0.03, 0);
    add(garden, grass);
  }

  /** Track, promenade, railing, planting and cafés, in sections that are skipped when out of sight. */
  private buildRoute(route: Route, length: number) {
    // Ground is always drawn, so the far shore is complete when seen across the water.
    const base = new THREE.Group();
    this.scene.add(base);
    const m = this.materials, onBay = route === bay, count = Math.round(length / CHUNK), size = length / count;
    const bridge = (s: number) => onBay && s > PLACES.helixFrom - 2 && s < PLACES.helixTo + 2;
    // Terrace cafés, one of them right beside the Merlion as in the artwork.
    const cafes = onBay ? [150, PLACES.merlion - 17, PLACES.merlion + 205, PLACES.merlion + 420, PLACES.merlion + 610, PLACES.sands - 95, PLACES.sands + 105, PLACES.helixTo + 110, bay.length - 120] : [210, 400, 640, 860];
    for (let index = 0; index < count; index++) {
      const from = index * size, to = from + size, group = new THREE.Group();
      const put = (parent: THREE.Object3D) => (g: THREE.BufferGeometry, mat: THREE.Material, receive = true) => { const o = new THREE.Mesh(g, mat); o.receiveShadow = receive; parent.add(o); };
      const ground = put(base), add = put(group);
      const over = bridge((from + to) / 2);
      ground(ribbon(route, from, to, -TRACK, TRACK, 0.05, 3), m.track);
      ground(ribbon(route, from, to, QUAY, -TRACK, 0.03, 3.2), m.paving);
      ground(ribbon(route, from, to, TRACK, over ? -QUAY : 21.8, 0.03, 3.2), m.paving);
      ground(ribbon(route, from, to, QUAY - 0.35, QUAY - 0.35, -2.6, 4, 0.16), m.stone, false);
      add(ribbon(route, from, to, QUAY - 0.35, QUAY + 0.25, 0.16, 4), m.stone);
      if (over) { add(ribbon(route, from, to, -QUAY + 0.35, -QUAY + 0.35, 0.16, 4, -2.6), m.stone, false); add(ribbon(route, from, to, -QUAY - 0.25, -QUAY + 0.35, 0.16, 4), m.stone); }
      for (const x of [-LANE_WIDTH * 1.5, -LANE_WIDTH / 2, LANE_WIDTH / 2, LANE_WIDTH * 1.5]) add(ribbon(route, from, to, x - 0.065, x + 0.065, 0.06, 1), m.paint);

      const steel = new Kit(), rail = new Along(steel, route), wires: THREE.BufferGeometry[] = [], glow = new Kit(), glowing = new Along(glow, route), kit = new Kit(), props = new Along(kit, route), lights: V3[] = [];
      const railing = (side: number) => {
        const n = Math.round(size / 2.7), step = size / n;
        for (let i = 0; i < n; i++) {
          const s = from + i * step;
          rail.box(s, side, 0.68, [0.13, 1.12, 0.11], '#b9b2aa').box(s, side, 0.2, [0.3, 0.1, 0.22], '#a49d95').box(s, side - 0.08, 0.92, [0.09, 0.09, 0.07], '#ece6de').box(s, side - 0.08, 0.5, [0.09, 0.09, 0.07], '#ece6de');
          rail.rod([s, side, 1.27], [s + step, side, 1.27], 0.078, '#efe5d8', 0.078, 10);
        }
        wires.push(ribbon(route, from, to, side, side, 0.24, 0.55, 1.14, 5));
      };
      railing(QUAY + 0.35);
      if (over) railing(-QUAY - 0.35);
      const railMesh = steel.mesh(m.steel); railMesh.receiveShadow = false; group.add(railMesh);
      for (const w of wires) add(w, m.wire, false);

      const palms: Placing[] = [], plants: Placing[] = [], orchids: Placing[] = [], heliconias: Placing[] = [];
      const lantern = (s: number, side: number) => {
        props.box(s, side, 0.09, [0.36, 0.18, 0.36], '#4c4640').box(s, side, 0.93, [0.4, 0.08, 0.4], '#4c4640');
        for (const [a, b] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) props.box(s + a, side + b, 0.52, [0.045, 0.75, 0.045], '#4c4640');
        glowing.box(s, side, 0.52, [0.25, 0.7, 0.25], '#ffd27a');
        lights.push(props.at(s, side, 0.55));
      };
      const planter = (s: number, side: number, long: number, k: number) => {
        props.box(s, side, 0.36, [1.9, 0.72, long], '#d2c9bc').box(s, side, 0.06, [1.94, 0.12, long + 0.04], '#8f877b').box(s, side, 0.7, [1.6, 0.06, long - 0.3], '#3d2c1e');
        const put = (list: Placing[], n: number, seed: number, spread: number, scale: number) => { for (let i = 0; i < n; i++) list.push({ s: s + ((i + 0.5) / n - 0.5) * (long - 0.7) + (noise(seed + i) - 0.5) * 0.4, side: side + (noise(seed + i * 3) - 0.5) * spread, y: 0.66, turn: noise(seed + i * 5) * 6.28, scale: scale * (0.82 + noise(seed + i * 7) * 0.4) }); };
        put(plants, Math.ceil(long * 1.15), k, 1.1, 1);
        // Orchids and heliconia grow in drifts, so neighbouring planters look different.
        const lean = noise(k * 11);
        put(orchids, Math.ceil(long * (0.35 + lean * 0.65)), k + 50, 1.2, 0.98);
        put(heliconias, Math.ceil(long * (0.9 - lean * 0.6)), k + 90, 0.8, 1.05);
      };

      for (const c of cafes) if (c >= from && c < to) add(cafe(route, c, 36, kit, glow, lights, index), m.interior, false);
      for (let i = 0; i < 4; i++) {
        const s = from + (i + 0.5) * (size / 4), k = Math.round(index * 40 + i * 7 + (onBay ? 0 : 900));
        lantern(s - 8.4, -5.55);
        lantern(s + 2.2, over ? 5.55 : 5.6);
        if (over) { if (i % 2) planter(s, 7.1, 3.6, k); continue; }
        // No palms between the runner and the Merlion, from the start line until she has passed it.
        const lionView = onBay && s > PLACES.merlion - 84 && s < PLACES.merlion + 22;
        const byMerlion = onBay && Math.abs(s - PLACES.merlion) < 15;
        const front = cafes.some((c) => s > c - 7 && s < c + 43);
        planter(s - 3.6, 7, front ? 5.4 : 8, k);
        if (!byMerlion) { planter(s + 5, -6.95, 4.4, k + 5); if (!lionView) palms.push({ s: s - 4.8, side: -6.9, turn: noise(k) * 6.28, scale: 0.92 + noise(k * 3) * 0.3 }); }
        if (!front) { palms.push({ s: s + 4.6, side: 8.2 + noise(k * 5) * 1.6, turn: noise(k * 7) * 6.28, scale: 0.95 + noise(k * 9) * 0.35 }, { s: s - 1, side: 15 + noise(k * 2) * 4, turn: noise(k * 4) * 6.28, scale: 1 + noise(k * 6) * 0.4 }); planter(s + 8.6, 14.5, 6, k + 9); }
      }
      group.add(kit.mesh(m.props));
      const lamps = glow.mesh(m.glow, false); group.add(lamps);
      const halo = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lights.flat(), 3)), m.halo);
      group.add(halo);

      const crown = this.scatter(route, this.shapes.palm.leaves, m.palmLeaf, palms, group, true);
      if (crown) crown.customDepthMaterial = m.palmDepth;
      this.scatter(route, this.shapes.palm.trunk, m.palmBark, palms, group, true);
      this.scatter(route, this.shapes.plant, m.plant, plants, group, false);
      this.scatter(route, this.shapes.orchid, m.orchid, orchids, group, false);
      this.scatter(route, this.shapes.heliconia, m.heliconia, heliconias, group, false);
      this.scene.add(group);
      this.chunks.push({ route, from, group });
    }

    // Shade trees are always drawn: they line the far shore as seen across the water.
    for (let from = 0; from < length; from += 370) {
      const trees: Placing[] = [];
      for (let s = from; s < Math.min(length, from + 370); s += 9.5) {
        const k = Math.round(s * 3.1);
        if (bridge(s) || bridge(s - 12) || bridge(s + 12)) continue;
        trees.push({ s: s + noise(k) * 5, side: 25 + noise(k * 3) * 13, turn: noise(k * 5) * 6.28, scale: 0.8 + noise(k * 7) * 0.5 });
      }
      this.scatter(route, this.shapes.tree.leaves, m.canopy, trees, this.scene, false);
      this.scatter(route, this.shapes.tree.trunk, m.treeBark, trees, this.scene, false);
    }
  }

  private scatter(route: Route, g: THREE.BufferGeometry, material: THREE.Material, list: Placing[], parent: THREE.Object3D, shadow: boolean) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(g, material, list.length), o = new THREE.Object3D();
    list.forEach((p, i) => { route.place(o, p.s, p.side, p.y ?? 0, p.turn); o.scale.setScalar(p.scale); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.castShadow = shadow;
    mesh.computeBoundingSphere();
    parent.add(mesh);
    return mesh;
  }

  private buildCity() {
    const materials = facadeMaterials(), tints = ['#ffffff', '#e6eff8', '#fff0dc', '#d6e4f0', '#ffe9e2'];
    const district = (build: (tower: (x: number, z: number, yaw: number, h: number, w: number, d: number, k: number) => void) => void) => {
      const kits = [new Kit(), new Kit(), new Kit()], used = [false, false, false];
      build((x, z, yaw, h, w, d, k) => {
        const type = k % 3, kit = kits[type], color = tints[k % 5], turn: V3 = [0, yaw, 0], style = Math.floor(noise(k * 3.3) * 5), c = Math.cos(yaw), n = Math.sin(yaw);
        const part = (ox: number, y: number, oz: number, pw: number, ph: number, pd: number, tint = color) => kit.add(facadeBox(pw, ph, pd), { at: [x + ox * c + oz * n, y, z - ox * n + oz * c], turn, color: tint });
        used[type] = true;
        part(0, 5, 0, w * 1.3, 10, d * 1.3);
        if (style === 0) { part(0, h * 0.34, 0, w, h * 0.68, d); part(0, h * 0.8, 0, w * 0.76, h * 0.4, d * 0.76); part(0, h * 1.03, 0, w * 0.5, h * 0.08, d * 0.5); }
        else if (style === 1) { part(-w * 0.2, h / 2, 0, w * 0.6, h, d); part(w * 0.3, h * 0.41, 1.5, w * 0.6, h * 0.82, d * 0.9); }
        else if (style === 2) { part(0, h / 2, 0, w, h, d); part(0, h + 3, 0, w * 1.04, 6, d * 1.04, '#b04a3c'); }
        else if (style === 3) { part(0, h / 2, 0, w * 0.86, h, d * 0.86); kit.rod([x, h, z], [x, h + 26, z], 0.7, '#e9eef0', 0.1); part(0, h * 0.3, 0, w * 1.06, h * 0.6, d * 0.7); }
        else { const g = new THREE.CylinderGeometry(w * 0.52, w * 0.55, h, 20, 1).toNonIndexed(), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.5, uv.getY(i) * Math.round(h / 3.6) * 0.0625); kit.add(g, { at: [x, h / 2, z], color }); part(0, h + 2, 0, w * 0.6, 4, w * 0.6, '#dfe5e8'); }
        part(0, h + 1.4, 0, w * 0.4, 5, d * 0.4, '#cfd6da');
      });
      kits.forEach((kit, i) => { if (used[i]) this.scene.add(kit.mesh(materials[i], false)); });
    };
    let k = 0;
    // The financial district rises behind Fullerton Bay and the south promenade.
    for (let from = PLACES.merlion + 95; from < PLACES.sands - 235; from += 190) district((tower) => {
      for (let s = from; s < Math.min(from + 190, PLACES.sands - 245); s += 27) for (const [near, low, high] of [[64, 45, 96], [112, 90, 165], [176, 130, 230]] as const) {
        k++;
        const f = bay.at(s + noise(k) * 12, near + noise(k * 2) * 22);
        tower(f.x, f.z, f.yaw + (noise(k * 5) - 0.5) * 0.4, low + noise(k * 7) ** 1.3 * (high - low), 18 + noise(k * 11) * 11, 18 + noise(k * 13) * 9, k);
      }
    });
    // North of the bay the buildings are lower and set back behind the theatres.
    district((tower) => { for (let s = PLACES.helixTo + 300; s < bay.length + PLACES.merlion - 78; s += 34) for (const [near, low, high] of [[132, 28, 60], [196, 45, 110]] as const) { k++; const f = bay.at(s, near + noise(k) * 26); tower(f.x, f.z, f.yaw, low + noise(k * 7) * (high - low), 22 + noise(k * 11) * 12, 20, k); } });
    // Hazy skyline beyond, closing every view inland.
    district((tower) => { for (let i = 0; i < 46; i++) { k++; const a = Math.PI * (0.78 + (i / 45) * 0.92), r = 850 + noise(k) * 160; tower(Math.cos(a) * r, Math.sin(a) * r, -a, 50 + noise(k * 7) ** 1.5 * 170, 34, 30, k); } });
    // The far shore seen across the bay from Merlion Park. It is hidden on the ride, which has open sea there.
    const seen = this.scene.children.length;
    district((tower) => { for (let i = 0; i < 34; i++) { k++; const z = -620 + i * 21 + noise(k) * 14, x = 640 + noise(k * 3) * 190; if (z > 40) continue; tower(x, z, noise(k * 5) * 0.6, 48 + noise(k * 7) ** 1.4 * 92, 24, 22, k); } });
    this.farShore = this.scene.children.slice(seen);
    const ground = new Kit();
    ground.box(1500, 3, 900, { at: [-300, -1.6, -1120], color: '#c5bba6' }).box(900, 3, 1700, { at: [-1080, -1.62, 0], color: '#c5bba6' }).box(900, 3, 620, { at: [-420, -1.64, 860], color: '#c5bba6' });
    this.scene.add(ground.mesh(painted({ roughness: 1 }), false));
  }

  private buildLandmarks() {
    const { scene } = this, K = 1.045, on = <T extends THREE.Object3D>(o: T) => { scene.add(o); return o; };
    bay.place(this.merlion.group, PLACES.merlion, -25, 0.35, 1.75);
    this.merlion.group.scale.setScalar(1.75);
    on(this.merlion.group);

    const sands = on(marinaBaySands(this.assets.textures.hotel));
    sands.position.set(372, 0, 245);
    sands.rotation.y = -Math.PI / 2 - 0.12;
    sands.scale.setScalar(1.5);
    const museum = on(artScienceMuseum(this.assets.museum.scene));
    museum.position.set(70, 0.4, 72);
    museum.scale.setScalar(1.05);
    const islet = new Kit();
    islet.add(new THREE.CylinderGeometry(49, 51, 4, 48), { at: [70, -1.6, 72], color: '#d8cdb9' }).box(190, 4, 12, { at: [160, -1.7, 72], color: '#d8cdb9' });
    on(islet.mesh(painted({ roughness: 0.9 }), false));
    on(helixBridge(bay, PLACES.helixFrom - 12, PLACES.helixTo + 12, 16));
    on(bay.place(this.flyer.group, PLACES.helixTo + 175, 92, 0, 0.35));
    on(bay.place(grandstand(), PLACES.helixTo + 262, 32, 0, -Math.PI / 2));
    on(bay.place(esplanade(), PLACES.esplanade, 84, 0, -Math.PI / 2));
    on(bay.place(fullerton(), PLACES.merlion + 48, 58, 0, -Math.PI / 2));

    const { building, gates } = marinaBarrage(96);
    on(coast.place(gates, PLACES.barrage + 34, -9.5, -0.3, 0));
    on(coast.place(building, PLACES.barrage + 20, 58, 0, 2.4));
    const { trunk, rods } = supertreeGeometry(), spots: [number, number, number][] = [
      [-60, 28, 0.85], [-30, 44, 1.15], [-4, 25, 0.95], [18, 52, 1.45], [40, 29, 1.1], [66, 46, 1.35], [92, 27, 0.9], [118, 50, 1.2], [150, 32, 1], [76, 78, 1.5], [4, 84, 1.35], [200, 40, 1.1],
    ];
    const trunks = new THREE.InstancedMesh(trunk, painted({ roughness: 0.9 }), spots.length), canopy = new THREE.InstancedMesh(rods, painted({ roughness: 0.45, emissive: '#7a1f86', emissiveIntensity: 0.55 }), spots.length), o = new THREE.Object3D();
    spots.forEach(([s, side, scale], i) => { coast.place(o, PLACES.gardens + s, side, 0, i); o.scale.setScalar(scale); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix); canopy.setMatrixAt(i, o.matrix); });
    trunks.castShadow = canopy.castShadow = true;
    this.gardens.add(trunks, canopy, this.skyway());
    on(this.gardens);
    on(coast.place(glassDome(34, 32, 52), PLACES.gardens + 150, 128)); on(coast.place(glassDome(30, 46, 38), PLACES.gardens + 60, 150));

    const float = (boat: THREE.Object3D, x: number, z: number, yaw: number, speed: number, scale = 1) => { boat.scale.setScalar(scale); on(boat); this.boats.push({ boat, x: x * K, z: z * K, yaw, speed, reach: 60 }); };
    [['#ffffff', -165, -95, 0.5, 1.25], ['#ffffff', -88, -52, 2.4, 1.2], ['#ffffff', -60, 30, 0.9, 1.2], ['#ffffff', 40, -120, -0.6, 1.4], ['#ffffff', 90, 170, 1.9, 1.1], ['#ffffff', 20, -260, 0.2, 1.2]].forEach(([c, x, z, yaw, scale]) => float(sailboat(c as string), x as number, z as number, yaw as number, 0.9, scale as number));
    float(bumboat(), -150, 10, 0.75, 2.4, 1.15); float(bumboat(), 110, -40, 2.2, 2.2, 1.15);
    float(sailboat('#ff624d'), 620, 520, 1.2, 1, 1.5); float(sailboat('#ffffff'), 800, 260, 0.2, 1, 1.4); float(bumboat(), 760, 60, 0.1, 2, 1.2);
  }
  private gardens = new THREE.Group();

  /** Curved walkway hung between the Supertrees. */
  private skyway() {
    const kit = new Kit(), pts: V3[] = [];
    for (let i = 0; i <= 26; i++) { const f = i / 26, p = coast.at(PLACES.gardens - 30 + f * 102, 46 - Math.sin(f * Math.PI) * 15); pts.push([p.x, 19, p.z]); }
    for (let i = 0; i < 26; i++) { const a = pts[i], b = pts[i + 1], mid: V3 = [(a[0] + b[0]) / 2, 19, (a[2] + b[2]) / 2], yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), d = Math.hypot(b[0] - a[0], b[2] - a[2]); kit.box(2.6, 0.45, d + 0.2, { at: mid, turn: [0, yaw, 0], color: '#f2b84b' }); kit.box(2.7, 0.06, d + 0.2, { at: [mid[0], 20.3, mid[2]], turn: [0, yaw, 0], color: '#ffd98a' }); }
    return kit.mesh(painted({ roughness: 0.5, emissive: '#5a3000', emissiveIntensity: 0.4 }), false);
  }

  /** Follows the player: shadows stay sharp nearby and distant promenade detail is skipped. */
  update(time: number, route: Route, s: number, camera: THREE.Vector3) {
    this.time.value = time;
    this.merlion.update(time);
    this.flyer.update(time);
    this.crowd.update(time, route, s);
    this.sunSprite.position.copy(SUN).multiplyScalar(2700).add(camera);
    for (const { boat, x, z, yaw, speed, reach } of this.boats) {
      const swing = Math.sin((time * speed) / reach + x) * reach, back = Math.cos((time * speed) / reach + x) < 0;
      boat.position.set(x + Math.sin(yaw) * swing, -1.75 + Math.sin(time * 0.9 + x) * 0.12, z + Math.cos(yaw) * swing);
      boat.rotation.set(0, yaw + (back ? Math.PI : 0), Math.sin(time * 0.7 + z) * 0.03);
    }
    for (const c of this.chunks) { const d = c.route.ahead(c.from, s); c.group.visible = c.route === route && d > -CHUNK - 40 && d < 330; }
    for (const o of this.farShore) o.visible = route === bay;
    this.gardens.visible = route === coast || route.ahead(PLACES.sands, s) > -260 && route.ahead(PLACES.sands, s) < 420;
    const f = route.at(s + 7);
    // Snapping to whole steps stops shadow edges from shimmering as the light moves.
    const x = Math.round(f.x * 4) / 4, z = Math.round(f.z * 4) / 4;
    this.sun.target.position.set(x, 0, z);
    this.sun.position.set(x, 0, z).addScaledVector(SUN, 80);
    // Soft light from behind the camera keeps faces and landmarks readable against the sun.
    this.fill.target.position.set(x, 0, z);
    this.fill.position.set(camera.x + (camera.x - x) * 2, 26, camera.z + (camera.z - z) * 2);
  }
}

function haloTexture() {
  return canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,235,190,1)'); g.addColorStop(0.3, 'rgba(255,200,110,.45)'); g.addColorStop(1, 'rgba(255,170,70,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
}
