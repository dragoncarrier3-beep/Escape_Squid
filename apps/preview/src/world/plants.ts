import * as THREE from 'three';
import { Kit, canvasTexture, noise } from './kit';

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

export function frondTexture() {
  return canvasTexture(256, 512, (c) => {
    c.lineCap = 'round';
    for (let i = 0; i < 96; i++) {
      const v = i / 96, y = 508 - v * 494, reach = 122 * Math.sin(Math.PI * Math.min(1, 0.18 + v * 0.82)) ** 0.7;
      for (const side of [-1, 1]) {
        const g = c.createLinearGradient(128, y, 128 + side * reach, y - 40), l = 17 + noise(i * 3 + side) * 13;
        g.addColorStop(0, `hsl(104,48%,${l}%)`); g.addColorStop(1, `hsl(72,62%,${l + 17}%)`);
        c.strokeStyle = g; c.lineWidth = 5.4 - v * 2.2;
        const drop = noise(i * 7 + side) * 30;
        c.beginPath(); c.moveTo(128, y); c.quadraticCurveTo(128 + side * reach * 0.6, y - 34, 128 + side * reach, y - 34 - drop); c.stroke();
      }
    }
    c.strokeStyle = '#b5a95e'; c.lineWidth = 6; c.beginPath(); c.moveTo(128, 510); c.lineTo(128, 14); c.stroke();
  });
}

export function barkTexture() {
  return canvasTexture(64, 512, (c) => {
    c.fillStyle = '#a08561'; c.fillRect(0, 0, 64, 512);
    for (let y = 0; y < 512; y += 11) {
      const l = noise(y) * 14, g = c.createLinearGradient(0, y, 0, y + 11);
      g.addColorStop(0, `rgb(${92 + l},${70 + l},${46 + l})`); g.addColorStop(0.35, `rgb(${178 + l},${148 + l},${108 + l})`); g.addColorStop(1, `rgb(${138 + l},${110 + l},${78 + l})`);
      c.fillStyle = g; c.fillRect(0, y, 64, 11);
    }
    for (let i = 0; i < 260; i++) { c.fillStyle = i % 2 ? 'rgba(60,42,26,.25)' : 'rgba(240,215,170,.18)'; c.fillRect(noise(i) * 64, noise(i * 3) * 512, 1.5, 8 + noise(i * 5) * 20); }
  });
}

export function leafTexture() {
  return canvasTexture(256, 256, (c) => {
    for (let i = 0; i < 620; i++) {
      const a = noise(i) * 6.28, r = Math.sqrt(noise(i * 3)) * 110, depth = i / 620;
      c.save(); c.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.86); c.rotate(noise(i * 7) * 6.28);
      c.fillStyle = `hsl(${74 + noise(i * 5) * 32},${46 + noise(i * 9) * 18}%,${13 + depth * 22 + noise(i * 11) * 10}%)`;
      c.beginPath(); c.ellipse(0, 0, 4.4, 11, 0, 0, 7); c.fill(); c.restore();
    }
  });
}

export function palmGeometry() {
  const kit = new Kit();
  for (let i = 0; i < 20; i++) {
    const ring = i < 10 ? 0 : i < 17 ? 1 : 2, count = [10, 7, 3][ring], a = (i / count) * Math.PI * 2 + ring * 0.35 + noise(i) * 0.22;
    const len = [3.9, 3.5, 2.6][ring] * (0.9 + noise(i * 5) * 0.2), lift = [0.35, 1.0, 1.9][ring], droop = [0.62, 0.46, 0.4][ring];
    const g = new THREE.PlaneGeometry(1.35, len, 2, 6), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const v = p.getY(k) / len + 0.5, x = p.getX(k), r = v * len;
      p.setXYZ(k, x, 6.95 + lift * r * 0.62 - droop * r * r * 0.28 - Math.abs(x) * 0.55, r * (1 - v * v * 0.2));
    }
    g.rotateY(a);
    kit.add(g);
  }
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

/** Broad umbrella-shaped rain tree, typical of Singapore's parks. */
export function shadeTree() {
  const trunk = new Kit(), leaves = new Kit();
  trunk.rod([0, 0, 0], [0.1, 3.4, 0], 0.34, '#6f5a44', 0.24, 6);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28 + noise(i) * 0.4; trunk.rod([0.1, 3.2, 0], [Math.cos(a) * 3, 6 + noise(i * 3), Math.sin(a) * 3], 0.15, '#6f5a44', 0.05, 4); }
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 44) * 4.4, g = new THREE.PlaneGeometry(3.5, 3.1);
    g.rotateX(-0.4 - noise(i) * 1.1); g.rotateY(noise(i * 3) * 6.28);
    leaves.add(g, { at: [Math.cos(a) * r, 7.9 - r * r * 0.1 + noise(i * 5) * 1.1, Math.sin(a) * r] });
  }
  return { trunk: trunk.geometry(), leaves: softNormals(leaves.geometry(), 0.9, 0.34, 5.6) };
}

/** Arching strap leaves in a rosette, shaded dark at the heart and bright at the tips. */
export function leafyPlant() {
  const kit = new Kit(), at: THREE.Vector2[] = [];
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + noise(i) * 0.5, len = 0.85 + noise(i * 3) * 0.5, wide = 0.13 + noise(i * 5) * 0.08, up = 0.75 + noise(i * 7) * 0.75;
    const g = new THREE.PlaneGeometry(1, len, 2, 5), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const v = p.getY(k) / len + 0.5, w = wide * Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.9)) ** 0.75, x = p.getX(k) * 2 * w;
      p.setXYZ(k, x, up * v * len - 0.75 * v * v * len * 0.75 + Math.abs(x) * 0.35, v * len * 0.85);
      at.push(new THREE.Vector2(v, Math.abs(p.getX(k)) * 2));
    }
    g.computeVertexNormals(); g.rotateY(a);
    kit.add(g);
  }
  const g = kit.geometry(), p = g.attributes.position, c = g.attributes.color as THREE.BufferAttribute, tone = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const out = Math.min(1, Math.hypot(p.getX(i), p.getZ(i)) / 0.95), leaf = Math.floor(i / 60);
    tone.setHSL(0.29 - out * 0.06 + noise(leaf) * 0.03, 0.66, 0.05 + out * 0.13 + noise(leaf * 3) * 0.035);
    c.setXYZ(i, tone.r, tone.g, tone.b);
  }
  return g;
}

/** Arching sprays of large magenta orchids. */
export function orchidTexture() {
  return canvasTexture(512, 512, (c) => {
    const bloom = (x: number, y: number, r: number, turn: number, k: number) => {
      c.save(); c.translate(x, y); c.rotate(turn);
      const petal = (a: number, w: number, h: number) => {
        c.save(); c.rotate(a);
        const g = c.createLinearGradient(0, 0, 0, -h);
        g.addColorStop(0, '#fbd3f0'); g.addColorStop(0.28, k > 0.5 ? '#f04fc0' : '#e233a6'); g.addColorStop(1, k > 0.5 ? '#c81c93' : '#a90f7c');
        c.fillStyle = g; c.strokeStyle = 'rgba(110,6,84,.55)'; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-w, -h * 0.25, -w, -h, 0, -h); c.bezierCurveTo(w, -h, w, -h * 0.25, 0, 0); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(255,215,245,.35)'; for (const o of [-0.35, 0, 0.35]) { c.beginPath(); c.moveTo(0, -h * 0.1); c.lineTo(w * o, -h * 0.8); c.stroke(); }
        c.restore();
      };
      for (const a of [0, 2.2, -2.2]) petal(a, r * 0.42, r);
      for (const a of [1.35, -1.35]) petal(a, r * 0.72, r * 1.02);
      c.fillStyle = '#7d0a5e'; c.beginPath(); c.ellipse(0, r * 0.2, r * 0.2, r * 0.27, 0, 0, 7); c.fill();
      c.fillStyle = '#ffd84f'; c.beginPath(); c.arc(0, r * 0.04, r * 0.1, 0, 7); c.fill(); c.restore();
    };
    for (let s = 0; s < 7; s++) {
      const x0 = 256 + (s - 3) * 22, lean = (s - 3) * 62, top = 70 + Math.abs(s - 3) * 34 + noise(s) * 30;
      c.strokeStyle = '#4e7a2c'; c.lineWidth = 5; c.beginPath(); c.moveTo(x0, 512); c.quadraticCurveTo(x0 + lean * 0.35, top + 40, x0 + lean, top + 40); c.stroke();
    }
    for (let s = 0; s < 7; s++) {
      const x0 = 256 + (s - 3) * 22, lean = (s - 3) * 62, top = 70 + Math.abs(s - 3) * 34 + noise(s) * 30;
      for (let i = 0; i < 6; i++) { const t = 0.42 + i * 0.116, u = 1 - t, x = u * u * x0 + 2 * u * t * (x0 + lean * 0.35) + t * t * (x0 + lean), y = u * u * 512 + (2 * u * t + t * t) * (top + 40); bloom(x + (noise(s * 9 + i) - 0.5) * 34, y + (noise(s * 5 + i * 3) - 0.5) * 22, 33 - i * 2.2 + noise(i + s) * 7, (noise(s + i * 7) - 0.5) * 1.1, noise(s * 3 + i)); }
    }
  });
}

/** Upright red heliconia: stacked, boat-shaped bracts with yellow edges. */
export function heliconiaTexture() {
  return canvasTexture(512, 512, (c) => {
    for (const [x, top, lean] of [[256, 40, 0], [150, 130, -0.16], [365, 105, 0.17], [205, 200, -0.06], [318, 215, 0.08]] as const) {
      c.save(); c.translate(x, 512); c.rotate(lean);
      const h = 512 - top;
      c.strokeStyle = '#5b8a2e'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -h * 0.5); c.stroke();
      for (let i = 0; i < 9; i++) {
        const y = -h * (0.42 + i * 0.062), side = i % 2 ? 1 : -1, len = 74 - i * 6;
        const g = c.createLinearGradient(0, y, side * len, y - 52);
        g.addColorStop(0, '#c9140f'); g.addColorStop(0.55, '#ff4a22'); g.addColorStop(1, '#ffb52e');
        c.fillStyle = g; c.strokeStyle = 'rgba(120,10,6,.5)'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(0, y + 16); c.quadraticCurveTo(side * len * 0.55, y + 10, side * len, y - 56 + i * 2); c.quadraticCurveTo(side * len * 0.2, y - 26, 0, y - 20); c.fill(); c.stroke();
      }
      c.restore();
    }
  });
}

/** Two crossed cards standing on the ground, lit softly from above. */
export function cardGeometry(width: number, height: number) {
  const kit = new Kit();
  for (const a of [0.4, 1.97]) { const g = new THREE.PlaneGeometry(width, height); g.translate(0, height / 2, 0); g.rotateY(a); kit.add(g); }
  return softNormals(kit.geometry(), 1, 0.35);
}
