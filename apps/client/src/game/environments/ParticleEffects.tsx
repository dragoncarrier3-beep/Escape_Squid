import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';

const PARTICLE_COUNT = 120;

const levelParticles = [
  { color: '#ffe8b0', size: 0.15, speed: 0.3 },
  { color: '#90ff90', size: 0.2, speed: 0.4 },
  { color: '#a0e060', size: 0.18, speed: 0.35 },
  { color: '#80c0ff', size: 0.12, speed: 0.25 },
  { color: '#ff60a0', size: 0.18, speed: 0.5 },
];

export function ParticleEffects() {
  const pointsRef = useRef<THREE.Points>(null);
  const velocities = useRef<Float32Array>();

  const geo = useMemo(() => {
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const sizes = new Float32Array(PARTICLE_COUNT);
    const vels = new Float32Array(PARTICLE_COUNT * 3);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 40;
      positions[i * 3 + 1] = Math.random() * 15 + 1;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
      sizes[i] = 0.1 + Math.random() * 0.2;
      vels[i * 3] = (Math.random() - 0.5) * 0.5;
      vels[i * 3 + 1] = Math.random() * 0.3 + 0.1;
      vels[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
      colors[i * 3] = 1;
      colors[i * 3 + 1] = 0.9;
      colors[i * 3 + 2] = 0.7;
    }

    velocities.current = vels;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    return g;
  }, []);

  useFrame(({ clock }) => {
    if (!pointsRef.current || !velocities.current) return;
    const dist = useGameStore.getState().distance;
    const level = useGameStore.getState().currentLevel;
    const config = levelParticles[level] || levelParticles[0];
    const t = clock.elapsedTime;

    const positions = pointsRef.current.geometry.attributes.position;
    const colors = pointsRef.current.geometry.attributes.color;
    const sizes = pointsRef.current.geometry.attributes.size;
    const vels = velocities.current;
    const col = new THREE.Color(config.color);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      let x = positions.getX(i);
      let y = positions.getY(i);
      let z = positions.getZ(i);

      x += vels[i * 3] * config.speed * 0.016;
      y += Math.sin(t * 2 + i * 0.5) * 0.01;
      z += vels[i * 3 + 2] * config.speed * 0.016;

      if (x > 25) x = -25;
      if (x < -25) x = 25;
      if (y > 18) y = 1;
      if (y < 0.5) y = 18;
      if (z > 35) z = -35;
      if (z < -35) z = 35;

      positions.setXYZ(i, x, y, z);
      colors.setXYZ(i, col.r, col.g, col.b);
      sizes.array[i] = config.size * (0.6 + 0.4 * Math.sin(t * 3 + i * 1.3));
    }

    positions.needsUpdate = true;
    colors.needsUpdate = true;
    sizes.needsUpdate = true;

    pointsRef.current.position.z = -dist;
  });

  return (
    <points ref={pointsRef} geometry={geo}>
      <pointsMaterial
        vertexColors
        size={0.15}
        sizeAttenuation
        transparent
        opacity={0.6}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

export function Fireworks() {
  const pointsRef = useRef<THREE.Points>(null);
  const fireworkData = useRef<{ phase: number; origin: [number, number, number]; color: THREE.Color; active: boolean }[]>([]);

  const geo = useMemo(() => {
    const count = 80;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const data = [];
    for (let burst = 0; burst < 4; burst++) {
      data.push({
        phase: burst * 1.5,
        origin: [(Math.random() - 0.5) * 60, 15 + Math.random() * 10, -40 - Math.random() * 40] as [number, number, number],
        color: new THREE.Color().setHSL(Math.random(), 0.9, 0.6),
        active: true,
      });
    }
    fireworkData.current = data;
    return g;
  }, []);

  useFrame(({ clock }) => {
    if (!pointsRef.current) return;
    const level = useGameStore.getState().currentLevel;
    const dist = useGameStore.getState().distance;
    pointsRef.current.visible = level >= 4;
    if (level < 4) return;

    const t = clock.elapsedTime;
    const positions = pointsRef.current.geometry.attributes.position;
    const colors = pointsRef.current.geometry.attributes.color;
    const sizes = pointsRef.current.geometry.attributes.size;
    let idx = 0;

    for (const fw of fireworkData.current) {
      const cycleT = ((t + fw.phase) % 4) / 4;
      const burstT = Math.max(0, cycleT - 0.2) / 0.8;

      if (burstT <= 0) {
        fw.origin = [(Math.random() - 0.5) * 60, 15 + Math.random() * 10, -40 - Math.random() * 40];
        fw.color.setHSL(Math.random(), 0.9, 0.6);
      }

      const particlesPerBurst = 20;
      for (let p = 0; p < particlesPerBurst && idx < 80; p++) {
        const angle1 = (p / particlesPerBurst) * Math.PI * 2;
        const angle2 = ((p * 7) % particlesPerBurst) / particlesPerBurst * Math.PI;
        const radius = burstT * 8;
        const fade = Math.max(0, 1 - burstT * 1.2);

        positions.setXYZ(idx,
          fw.origin[0] + Math.cos(angle1) * Math.sin(angle2) * radius,
          fw.origin[1] + Math.cos(angle2) * radius - burstT * burstT * 3,
          fw.origin[2] + Math.sin(angle1) * Math.sin(angle2) * radius
        );
        colors.setXYZ(idx, fw.color.r * fade, fw.color.g * fade, fw.color.b * fade);
        sizes.array[idx] = fade * 0.5;
        idx++;
      }
    }

    for (; idx < 80; idx++) {
      sizes.array[idx] = 0;
    }

    positions.needsUpdate = true;
    colors.needsUpdate = true;
    sizes.needsUpdate = true;
    pointsRef.current.position.z = -dist;
  });

  return (
    <points ref={pointsRef} geometry={geo} visible={false}>
      <pointsMaterial
        vertexColors
        size={0.5}
        sizeAttenuation
        transparent
        opacity={0.9}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

export function SpeedLines() {
  const pointsRef = useRef<THREE.Points>(null);

  const geo = useMemo(() => {
    const count = 60;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 12;
      positions[i * 3 + 1] = Math.random() * 5 + 0.5;
      positions[i * 3 + 2] = Math.random() * -20;
      sizes[i] = 0.05 + Math.random() * 0.1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    return g;
  }, []);

  useFrame(() => {
    if (!pointsRef.current) return;
    const { distance, speed } = useGameStore.getState();
    pointsRef.current.position.z = -distance;
    pointsRef.current.visible = speed > 7;

    if (speed > 7) {
      const positions = pointsRef.current.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        let z = positions.getZ(i);
        z += 0.8;
        if (z > 5) z = -20;
        positions.setZ(i, z);
      }
      positions.needsUpdate = true;
    }
  });

  return (
    <points ref={pointsRef} geometry={geo}>
      <pointsMaterial
        color="#ffffff"
        size={0.08}
        sizeAttenuation
        transparent
        opacity={0.4}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}
