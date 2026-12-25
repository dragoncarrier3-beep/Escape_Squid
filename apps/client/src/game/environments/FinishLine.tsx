import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getLevelTimings } from '@escapesquid/shared';
import { useGameStore } from '../../stores/gameStore';

// Section speeds are fixed, so the distance covered by the end of the race is known up front.
function finishDistance(raceDuration: number) {
  return getLevelTimings(raceDuration).reduce((sum, l) => sum + l.speed * (l.endTime - l.startTime), 0);
}

const CROWD_PER_SIDE = 60;
const crowdColors = ['#00E5D4', '#FF615C', '#FFBD26', '#1769FF', '#ffffff', '#ff8fb0'];

function Crowd({ z }: { z: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seats = useMemo(() => {
    const s: { x: number; z: number; y: number; phase: number }[] = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < CROWD_PER_SIDE; i++) {
        const row = i % 3;
        s.push({ x: side * (9 + row * 1.2), y: 0.6 + row * 0.6, z: z + 10 - Math.floor(i / 3) * 2.2, phase: i * 1.7 });
      }
    }
    return s;
  }, [z]);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    seats.forEach((p, i) => {
      dummy.position.set(p.x, p.y + Math.max(0, Math.sin(t * 6 + p.phase)) * 0.25, p.z);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={(m) => {
        (ref as React.MutableRefObject<THREE.InstancedMesh | null>).current = m;
        if (m && !m.instanceColor) {
          const c = new THREE.Color();
          for (let i = 0; i < seats.length; i++) m.setColorAt(i, c.set(crowdColors[i % crowdColors.length]));
        }
      }}
      args={[undefined, undefined, seats.length]}
    >
      <capsuleGeometry args={[0.22, 0.5, 4, 8]} />
      <meshStandardMaterial roughness={0.6} />
    </instancedMesh>
  );
}

function Stands({ z }: { z: number }) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side}>
          {[0, 1, 2].map((row) => (
            <mesh key={row} position={[side * (9 + row * 1.2), row * 0.6 + 0.15, z - 22]}>
              <boxGeometry args={[1.2, 0.3 + row * 0.6, 66]} />
              <meshStandardMaterial color={row % 2 ? '#0b2a52' : '#123a6a'} roughness={0.8} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

function Arch({ z }: { z: number }) {
  const bannerRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (bannerRef.current) {
      (bannerRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35 + Math.sin(clock.elapsedTime * 3) * 0.15;
    }
  });
  return (
    <group position={[0, 0, z]}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 5.6, 3, 0]} castShadow>
          <boxGeometry args={[0.7, 6, 0.7]} />
          <meshStandardMaterial color="#071A35" metalness={0.4} roughness={0.4} />
        </mesh>
      ))}
      <mesh ref={bannerRef} position={[0, 6.2, 0]} castShadow>
        <boxGeometry args={[12, 1.4, 0.6]} />
        <meshStandardMaterial color="#00E5D4" emissive="#00E5D4" emissiveIntensity={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 6.2, 0.31]}>
        <planeGeometry args={[11.4, 0.4]} />
        <meshBasicMaterial color="#071A35" />
      </mesh>
      {/* Checkered finish strip on the track */}
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-7 + i * 0.94 + 0.47, 0.03, (i % 2) * 0.5 - 0.25]}>
          <planeGeometry args={[0.94, 0.5]} />
          <meshBasicMaterial color={i % 2 ? '#ffffff' : '#111111'} />
        </mesh>
      ))}
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh key={`b${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[-7 + i * 0.94 + 0.47, 0.03, (i % 2) * -0.5 + 0.25]}>
          <planeGeometry args={[0.94, 0.5]} />
          <meshBasicMaterial color={i % 2 ? '#111111' : '#ffffff'} />
        </mesh>
      ))}
    </group>
  );
}

export function FinishLine() {
  const level = useGameStore((s) => s.currentLevel);
  const raceDuration = useGameStore((s) => s.raceDuration);
  const z = -finishDistance(raceDuration);
  if (level < 4) return null;
  return (
    <group>
      <Arch z={z} />
      <Stands z={z} />
      <Crowd z={z} />
    </group>
  );
}
