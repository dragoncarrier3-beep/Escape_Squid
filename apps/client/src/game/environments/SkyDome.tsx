import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';

// Five Marina Bay sections: tropical daylight that warms toward a golden finish.
const levelSkyColors = [
  { top: '#2a6fd0', mid: '#6fb0ec', low: '#bfe3f5', horizon: '#f5e6c8', starOpacity: 0 },
  { top: '#2a70d8', mid: '#70b8f0', low: '#c8ecf8', horizon: '#f8eed0', starOpacity: 0 },
  { top: '#2668c8', mid: '#68a8e8', low: '#b8dcf0', horizon: '#f6e2c0', starOpacity: 0 },
  { top: '#2462c0', mid: '#5c9ee0', low: '#b0d4ec', horizon: '#f8d8a8', starOpacity: 0 },
  { top: '#2a5cb8', mid: '#6a9ad8', low: '#f0c890', horizon: '#ffb070', starOpacity: 0 },
];

export function SkyDome() {
  const meshRef = useRef<THREE.Mesh>(null);
  const starsRef = useRef<THREE.Points>(null);
  const currentStarOpacity = useRef(0.15);

  const skyGeo = useMemo(() => {
    const geo = new THREE.SphereGeometry(180, 48, 32);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

  const starGeo = useMemo(() => {
    const count = 600;
    const positions = new Float32Array(count * 3);
    const baseSizes = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.65 + 0.35);
      const r = 170;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      baseSizes[i] = 0.4 + Math.random() * 1.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(baseSizes, 1));
    return geo;
  }, []);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const level = useGameStore.getState().currentLevel;
    const dist = useGameStore.getState().distance;
    const sky = levelSkyColors[level] || levelSkyColors[0];

    meshRef.current.position.z = -dist;

    const positions = meshRef.current.geometry.attributes.position;
    const colors = meshRef.current.geometry.attributes.color;

    const topCol = new THREE.Color(sky.top);
    const midCol = new THREE.Color(sky.mid);
    const lowCol = new THREE.Color(sky.low);
    const horizonCol = new THREE.Color(sky.horizon);

    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i);
      const t = (y + 180) / 360;

      let col: THREE.Color;
      if (t > 0.75) {
        col = midCol.clone().lerp(topCol, (t - 0.75) / 0.25);
      } else if (t > 0.58) {
        col = lowCol.clone().lerp(midCol, (t - 0.58) / 0.17);
      } else if (t > 0.48) {
        col = horizonCol.clone().lerp(lowCol, (t - 0.48) / 0.1);
      } else {
        col = horizonCol.clone();
        col.multiplyScalar(0.7 + 0.3 * Math.max(0, t / 0.48));
      }
      colors.setXYZ(i, col.r, col.g, col.b);
    }
    colors.needsUpdate = true;

    currentStarOpacity.current += (sky.starOpacity - currentStarOpacity.current) * 0.02;

    if (starsRef.current) {
      starsRef.current.position.z = -dist;
      const mat = starsRef.current.material as THREE.PointsMaterial;
      mat.opacity = currentStarOpacity.current;

      const t = clock.elapsedTime;
      const starSizes = starsRef.current.geometry.attributes.size;
      for (let i = 0; i < starSizes.count; i++) {
        const flicker = 0.6 + 0.4 * Math.sin(t * 2 + i * 1.1);
        starSizes.array[i] = (0.4 + ((i * 137) % 100) / 100 * 1.8) * flicker;
      }
      starSizes.needsUpdate = true;
    }
  });

  return (
    <>
      <mesh ref={meshRef} geometry={skyGeo}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} />
      </mesh>
      <points ref={starsRef} geometry={starGeo}>
        <pointsMaterial color="#ffffff" size={1.5} sizeAttenuation transparent opacity={0.15} />
      </points>
    </>
  );
}
