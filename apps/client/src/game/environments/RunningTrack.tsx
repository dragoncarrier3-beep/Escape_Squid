import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGameStore } from '../../stores/gameStore';
import { GAME_CONFIG } from '@escapesquid/shared';

const SEGMENT_LENGTH = 40;
const VISIBLE_SEGMENTS = 8;
const TRACK_WIDTH = GAME_CONFIG.lanes.width * GAME_CONFIG.lanes.count + 2;

const levelTrackColors = [
  { surface: '#e0524a' },
  { surface: '#dc4e46' },
  { surface: '#d84a44' },
  { surface: '#e05048' },
  { surface: '#e4564c' },
];

function TrackSegment({ index }: { index: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const surfaceRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (!groupRef.current) return;
    const dist = useGameStore.getState().distance;
    const level = useGameStore.getState().currentLevel;
    // Recycle segments: segment `index` owns every slot congruent to it, starting one slot behind the player.
    const start = Math.floor(dist / SEGMENT_LENGTH) - 1;
    const slot = start + ((((index - start) % VISIBLE_SEGMENTS) + VISIBLE_SEGMENTS) % VISIBLE_SEGMENTS);
    groupRef.current.position.z = -slot * SEGMENT_LENGTH;

    const colors = levelTrackColors[level] || levelTrackColors[0];
    if (surfaceRef.current) {
      const mat = surfaceRef.current.material as THREE.MeshStandardMaterial;
      mat.color.lerp(new THREE.Color(colors.surface), 0.03);
    }
  });

  const decorations = useMemo(() => {
    const decs: { x: number; z: number; type: string }[] = [];
    const seed = index * 137;
    for (let i = 0; i < 12; i++) {
      const rng = Math.sin(seed + i * 73) * 10000;
      const side = (rng % 2 > 1) ? 1 : -1;
      const dist = TRACK_WIDTH / 2 + 2 + (Math.abs(rng) % 6);
      const typeVal = Math.abs(rng) % 8;
      decs.push({
        x: side * dist,
        z: -i * (SEGMENT_LENGTH / 12),
        type: typeVal < 1.5 ? 'palm' : typeVal < 2.5 ? 'lamp' :
              typeVal < 4 ? 'flower' : typeVal < 5 ? 'bench' :
              typeVal < 6.5 ? 'bush' : 'orchid',
      });
    }
    return decs;
  }, [index]);

  return (
    <group ref={groupRef}>
      <mesh ref={surfaceRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -SEGMENT_LENGTH / 2]} receiveShadow>
        <planeGeometry args={[TRACK_WIDTH, SEGMENT_LENGTH]} />
        <meshStandardMaterial color="#d4453e" roughness={0.7} metalness={0.08} />
      </mesh>

      {[-1, 0, 1].map((offset) => (
        <mesh key={offset} rotation={[-Math.PI / 2, 0, 0]}
          position={[offset * GAME_CONFIG.lanes.width, 0.025, -SEGMENT_LENGTH / 2]}>
          <planeGeometry args={[0.1, SEGMENT_LENGTH]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.6} />
        </mesh>
      ))}

      {Array.from({ length: 4 }).map((_, i) => (
        <mesh key={`dash${i}`} rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.025, -i * (SEGMENT_LENGTH / 4) - 2]}>
          <planeGeometry args={[0.08, 2]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.3} />
        </mesh>
      ))}

      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * (TRACK_WIDTH / 2 + 0.2), 0.25, -SEGMENT_LENGTH / 2]}>
            <boxGeometry args={[0.4, 0.5, SEGMENT_LENGTH]} />
            <meshStandardMaterial color="#1769FF" metalness={0.6} roughness={0.4} emissive="#1769FF" emissiveIntensity={0.08} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]}
            position={[side * (TRACK_WIDTH / 2 + 0.2), 0.51, -SEGMENT_LENGTH / 2]}>
            <planeGeometry args={[0.4, SEGMENT_LENGTH]} />
            <meshStandardMaterial color="#00e5d4" emissive="#00e5d4" emissiveIntensity={0.3} transparent opacity={0.5} />
          </mesh>
        </group>
      ))}

      {[-1, 1].map((side) => (
        <mesh key={`promenade${side}`} rotation={[-Math.PI / 2, 0, 0]}
          position={[side * (TRACK_WIDTH / 2 + 5), -0.02, -SEGMENT_LENGTH / 2]} receiveShadow>
          <planeGeometry args={[10, SEGMENT_LENGTH]} />
          <meshStandardMaterial color="#d2c8b6" roughness={0.85} metalness={0.05} />
        </mesh>
      ))}

      {decorations.map((dec, i) => (
        <group key={i} position={[dec.x, 0, dec.z]}>
          {dec.type === 'palm' && <PalmTree />}
          {dec.type === 'lamp' && <StreetLamp />}
          {dec.type === 'flower' && <FlowerBed />}
          {dec.type === 'bench' && <Bench />}
          {dec.type === 'bush' && <Bush />}
          {dec.type === 'orchid' && <OrchidPlant />}
        </group>
      ))}
    </group>
  );
}

const palmCrown = (() => {
  const fronds = Array.from({ length: 13 }, (_, i) => {
    const length = 2.1 + (i % 3) * 0.25;
    const droop = 0.75 + (i % 2) * 0.55;
    const g = new THREE.PlaneGeometry(0.75, length, 2, 8);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const f = pos.getY(v) / length + 0.5;
      const taper = Math.sin(Math.PI * Math.min(1, f * 0.92 + 0.08)) ** 0.7;
      const x = pos.getX(v) * taper;
      pos.setXYZ(v, x, f * 0.7 - f * f * droop * 1.5 - Math.abs(x) * 0.55, f * length);
    }
    return g.rotateY((i / 13) * Math.PI * 2);
  });
  const merged = mergeGeometries(fronds)!;
  merged.computeVertexNormals();
  return merged;
})();

export function PalmTree() {
  const crownRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (crownRef.current) crownRef.current.rotation.z = Math.sin(clock.elapsedTime * 0.8) * 0.04;
  });

  return (
    <group>
      <mesh position={[0, 2.5, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.18, 5, 8]} />
        <meshStandardMaterial color="#9a7850" roughness={0.9} />
      </mesh>
      <mesh ref={crownRef} geometry={palmCrown} position={[0, 4.95, 0]} castShadow>
        <meshStandardMaterial color="#3f9d45" roughness={0.75} side={THREE.DoubleSide} emissive="#2f7d35" emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
}

export function StreetLamp() {
  return (
    <group>
      <mesh position={[0, 2.5, 0]}>
        <cylinderGeometry args={[0.04, 0.06, 5, 6]} />
        <meshStandardMaterial color="#555" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, 5.2, 0]}>
        <sphereGeometry args={[0.25, 10, 10]} />
        <meshStandardMaterial color="#ffe8b0" emissive="#ffe8b0" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[0, 5, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, 0.8, 4]} />
        <meshStandardMaterial color="#555" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}

export function FlowerBed() {
  return (
    <group>
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[1.4, 0.4, 0.8]} />
        <meshStandardMaterial color="#2a1a0a" roughness={0.95} />
      </mesh>
      {[-0.4, -0.1, 0.2, 0.5].map((x, i) => (
        <mesh key={i} position={[x, 0.55, (i % 2) * 0.15 - 0.07]}>
          <sphereGeometry args={[0.1, 8, 6]} />
          <meshStandardMaterial
            color={['#ff4080', '#ff80c0', '#ffbd26', '#ff6040'][i]}
            emissive={['#ff4080', '#ff80c0', '#ffbd26', '#ff6040'][i]}
            emissiveIntensity={0.15}
            roughness={0.7}
          />
        </mesh>
      ))}
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[1.2, 0.1, 0.6]} />
        <meshStandardMaterial color="#1a4a2a" roughness={0.9} />
      </mesh>
    </group>
  );
}

function Bench() {
  return (
    <group>
      <mesh position={[0, 0.35, 0]}>
        <boxGeometry args={[1.0, 0.06, 0.35]} />
        <meshStandardMaterial color="#6a4020" roughness={0.8} metalness={0.1} />
      </mesh>
      {[-0.4, 0.4].map((x, i) => (
        <mesh key={i} position={[x, 0.17, 0]}>
          <boxGeometry args={[0.06, 0.34, 0.3]} />
          <meshStandardMaterial color="#444" metalness={0.7} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 0.55, -0.15]} rotation={[0.15, 0, 0]}>
        <boxGeometry args={[1.0, 0.35, 0.05]} />
        <meshStandardMaterial color="#6a4020" roughness={0.8} metalness={0.1} />
      </mesh>
    </group>
  );
}

function Bush() {
  return (
    <group>
      {[[-0.2, 0, 0], [0.2, 0, 0.1], [0, 0, -0.1]].map(([x, _, z], i) => (
        <mesh key={i} position={[x, 0.3 + i * 0.05, z]}>
          <sphereGeometry args={[0.3 + i * 0.05, 8, 6]} />
          <meshStandardMaterial
            color={`hsl(${120 + i * 10}, 50%, ${20 + i * 5}%)`}
            roughness={0.9}
          />
        </mesh>
      ))}
    </group>
  );
}

function OrchidPlant() {
  return (
    <group>
      {/* Stem */}
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.02, 0.03, 0.8, 4]} />
        <meshStandardMaterial color="#2a6a2a" roughness={0.8} />
      </mesh>
      {/* Orchid blooms - Singapore's national flower */}
      {[0.5, 0.65, 0.8].map((h, i) => {
        const colors = ['#c040a0', '#d060c0', '#e080d0'];
        return (
          <group key={i} position={[(i - 1) * 0.12, h, 0]}>
            {[0, 1, 2, 3, 4].map((p) => (
              <mesh key={p} position={[Math.cos(p * 1.26) * 0.08, 0, Math.sin(p * 1.26) * 0.08]}
                rotation={[Math.cos(p * 1.26) * 0.3, 0, Math.sin(p * 1.26) * 0.3]}>
                <sphereGeometry args={[0.05, 6, 4]} />
                <meshStandardMaterial color={colors[i]} emissive={colors[i]}
                  emissiveIntensity={0.2} roughness={0.5} />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* Leaves */}
      {[-0.15, 0.15].map((x, i) => (
        <mesh key={i} position={[x, 0.2, 0]} rotation={[0, 0, x * 2]}>
          <boxGeometry args={[0.2, 0.04, 0.06]} />
          <meshStandardMaterial color="#1a5a2a" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function GroundPlane() {
  const leftRef = useRef<THREE.Mesh>(null);
  const rightRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const dist = useGameStore.getState().distance;
    if (leftRef.current) leftRef.current.position.z = -dist;
    if (rightRef.current) rightRef.current.position.z = -dist;
  });

  return (
    <>
      {[-1, 1].map((side) => (
        <mesh key={side} ref={side === -1 ? leftRef : rightRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[side * (TRACK_WIDTH / 2 + 7), -0.08, 0]} receiveShadow>
          <planeGeometry args={[14, 500]} />
          <meshStandardMaterial color="#5e9450" roughness={0.95} metalness={0} />
        </mesh>
      ))}
    </>
  );
}

export function RunningTrack() {
  return (
    <group>
      <GroundPlane />
      {Array.from({ length: VISIBLE_SEGMENTS }, (_, i) => (
        <TrackSegment key={i} index={i} />
      ))}
    </group>
  );
}
