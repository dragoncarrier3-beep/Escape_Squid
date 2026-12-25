import * as THREE from 'three';
import { Kit, noise } from './kit';

/** Sways the top of plants in the wind, on the GPU. */
export function addWind(material: THREE.Material, time: { value: number }, strength: number, from: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float windPhase = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.21;
      #else
        float windPhase = 0.0;
      #endif
      float windAmount = max(0.0, position.y - ${from.toFixed(2)}) * ${strength.toFixed(4)};
      transformed.x += sin(uTime * 1.3 + windPhase + position.z * 0.6) * windAmount;
      transformed.z += cos(uTime * 1.05 + windPhase + position.x * 0.6) * windAmount;`);
  };
}

/** Lights flat cards as part of a rounded mass instead of one by one. */
function softNormals(g: THREE.BufferGeometry, up: number, spread: number, centreY = 0) {
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i) * spread, up + (p.getY(i) - centreY) * spread, p.getZ(i) * spread).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

export function palmGeometry() {
  const kit = new Kit();
  // Four tiers: old leaves hang against the trunk, young ones stand up in the middle.
  const tiers = [{ n: 7, len: 3.5, up: -0.25, fall: 0.95 }, { n: 8, len: 4.0, up: 0.42, fall: 0.8 }, { n: 7, len: 3.8, up: 0.95, fall: 0.62 }, { n: 4, len: 3.0, up: 1.65, fall: 0.4 }];
  tiers.forEach(({ n, len: long, up, fall }, tier) => {
    for (let i = 0; i < n; i++) {
      const k0 = tier * 11 + i, a = ((i + tier * 0.37) / n) * Math.PI * 2 + (noise(k0) - 0.5) * 0.3, len = long * (0.88 + noise(k0 * 5) * 0.24), wide = len * 0.44;
      const g = new THREE.PlaneGeometry(wide, len, 2, 8), p = g.attributes.position;
      // Walk along the leaf, bending it a little more at each step.
      const path: [number, number][] = [[0, 0]], steps = 8;
      for (let s = 0; s < steps; s++) { const t = (s + 0.5) / steps, angle = Math.atan(up) - fall * t * 1.75 * (0.85 + noise(k0 * 3) * 0.3); path.push([path[s][0] + (Math.cos(angle) * len) / steps, path[s][1] + (Math.sin(angle) * len) / steps]); }
      for (let k = 0; k < p.count; k++) { const at = path[Math.round((p.getY(k) / len + 0.5) * steps)], x = p.getX(k); p.setXYZ(k, x, 6.95 + at[1] - Math.abs(x) * 0.42, 0.05 + at[0]); }
      g.rotateY(a);
      kit.add(g);
    }
  });
  const leaves = softNormals(kit.geometry(), 2.2, 0.5, 6);
  const trunk = new Kit(), t = new THREE.CylinderGeometry(0.115, 0.19, 7, 9, 9, true), tp = t.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const v = tp.getY(i) / 7 + 0.5, flare = 1 + 0.5 * Math.max(0, 0.08 - v) * 8;
    tp.setXYZ(i, tp.getX(i) * flare + 0.5 * v * v - 0.5, v * 7, tp.getZ(i) * flare);
  }
  t.computeVertexNormals();
  trunk.add(t);
  for (let i = 0; i < 4; i++) trunk.add(new THREE.SphereGeometry(0.16, 7, 5), { at: [Math.cos(i * 1.57) * 0.24, 6.7, Math.sin(i * 1.57) * 0.24], color: i % 2 ? '#a9b85c' : '#c08f52' });
  return { leaves, trunk: trunk.geometry() };
}

/** Broad rain tree with a full, rounded crown, typical of Singapore's parks. */
export function shadeTree() {
  const trunk = new Kit(), leaves = new Kit();
  trunk.rod([0, 0, 0], [0.12, 3.5, 0], 0.4, '#ffffff', 0.27, 9).rod([0, 0, 0], [0, 0.5, 0], 0.62, '#ffffff', 0.4, 9);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28 + noise(i) * 0.5, reach = 2.2 + noise(i * 3) * 0.9; trunk.rod([0.12, 3.3, 0], [Math.cos(a) * reach * 0.5, 4.9, Math.sin(a) * reach * 0.5], 0.17, '#ffffff', 0.1, 6).rod([Math.cos(a) * reach * 0.5, 4.8, Math.sin(a) * reach * 0.5], [Math.cos(a) * reach, 6.4 + noise(i * 5), Math.sin(a) * reach], 0.1, '#ffffff', 0.04, 5); }
  // Leaf clusters sit on a flattened dome and face outward, with a few hanging below its edge.
  for (let i = 0; i < 52; i++) {
    const v = 1 - (i + 0.5) / 52 * 1.28, a = i * 2.39996, ring = Math.sqrt(Math.max(0, 1 - v * v)), size = 2.7 + noise(i * 3) * 0.8;
    const g = new THREE.PlaneGeometry(size, size);
    g.rotateZ(noise(i * 5) * 6.28); g.rotateX(-Math.asin(Math.max(-1, Math.min(1, v))) * 0.85 + (noise(i * 7) - 0.5) * 0.7); g.rotateY(Math.PI / 2 - a + (noise(i * 9) - 0.5) * 0.7);
    leaves.add(g, { at: [Math.cos(a) * ring * 3.7, 6.5 + v * 2.15, Math.sin(a) * ring * 3.7] });
  }
  return { trunk: trunk.geometry(), leaves: softNormals(leaves.geometry(), 0.7, 0.42, 6.2) };
}

/** Arching strap leaves in a rosette, shaded dark at the heart and bright at the tips. */
export function leafyPlant() {
  const kit = new Kit(), at: THREE.Vector2[] = [];
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + noise(i) * 0.5, len = 0.85 + noise(i * 3) * 0.5, wide = len * (0.34 + noise(i * 5) * 0.08), up = 0.75 + noise(i * 7) * 0.75;
    const g = new THREE.PlaneGeometry(1, len, 2, 5), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const v = p.getY(k) / len + 0.5, x = p.getX(k) * wide;
      p.setXYZ(k, x, up * v * len - 0.75 * v * v * len * 0.75 + Math.abs(x) * 0.35, v * len * 0.85);
      at.push(new THREE.Vector2(v, Math.abs(p.getX(k)) * 2));
    }
    g.computeVertexNormals(); g.rotateY(a);
    kit.add(g);
  }
  const g = kit.geometry(), p = g.attributes.position, c = g.attributes.color as THREE.BufferAttribute, tone = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const out = Math.min(1, Math.hypot(p.getX(i), p.getZ(i)) / 0.95), leaf = Math.floor(i / 60);
    // The leaf picture carries the colour; this only shades the heart of the plant.
    tone.setScalar(0.2 + out * 0.62 + noise(leaf * 3) * 0.12);
    c.setXYZ(i, tone.r, tone.g, tone.b);
  }
  return g;
}

/** Two crossed cards standing on the ground, lit softly from above. */
export function cardGeometry(width: number, height: number) {
  const kit = new Kit();
  for (const a of [0.4, 1.45, 2.5]) { const g = new THREE.PlaneGeometry(width, height); g.translate(0, height / 2, 0); g.rotateY(a); kit.add(g); }
  return softNormals(kit.geometry(), 1, 0.35);
}
