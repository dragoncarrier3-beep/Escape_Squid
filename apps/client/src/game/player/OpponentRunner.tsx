import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { GAME_CONFIG } from '@escapesquid/shared';
import { useGameStore } from '../../stores/gameStore';

export function OpponentRunner() {
  const isMultiplayer = useGameStore((s) => s.isMultiplayer);
  const name = useGameStore((s) => s.opponentName);
  const connected = useGameStore((s) => s.opponentConnected);
  const character = useGameStore((s) => s.opponentCharacter);

  const groupRef = useRef<THREE.Group>(null);
  const limbsRef = useRef<THREE.Group>(null);
  const shownZ = useRef(0);
  const shownX = useRef(0);
  const jumpStart = useRef(0);
  const phase = useRef(0);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const s = useGameStore.getState();
    const dt = Math.min(delta, 0.1);

    // Dead-reckon with the shared section speed, then ease toward the latest server position.
    shownZ.current += s.speed * dt;
    shownZ.current += (s.opponentDistance - shownZ.current) * (1 - Math.pow(0.9, dt * 60));
    const targetX = GAME_CONFIG.lanes.positions[s.opponentLane] ?? 0;
    shownX.current += (targetX - shownX.current) * (1 - Math.pow(0.85, dt * 60));

    if (s.opponentIsJumping && jumpStart.current === 0) jumpStart.current = performance.now();
    let y = 0;
    if (jumpStart.current) {
      const t = (performance.now() - jumpStart.current) / 1000 / GAME_CONFIG.player.jumpDuration;
      if (t >= 1) jumpStart.current = 0;
      else y = Math.sin(t * Math.PI) * GAME_CONFIG.player.jumpHeight;
    }

    groupRef.current.position.set(shownX.current, y, -shownZ.current);
    groupRef.current.scale.y = s.opponentIsSliding ? 0.55 : 1;

    phase.current += dt * s.speed * 2;
    limbsRef.current?.children.forEach((limb, i) => {
      limb.rotation.x = Math.sin(phase.current + (i % 2) * Math.PI) * 0.6;
    });
  });

  if (!isMultiplayer || !connected) return null;
  const jersey = character === 'male' ? '#FFBD26' : '#FF615C';

  return (
    <group ref={groupRef} scale={1.4}>
      <group rotation={[0, Math.PI, 0]}>
        <mesh position={[0, 1.05, 0]}>
          <capsuleGeometry args={[0.2, 0.55, 6, 12]} />
          <meshStandardMaterial color={jersey} transparent opacity={0.75} roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.72, 0]}>
          <sphereGeometry args={[0.19, 12, 10]} />
          <meshStandardMaterial color="#c99470" transparent opacity={0.75} />
        </mesh>
        <group ref={limbsRef}>
          {[-0.12, 0.12].map((x) => (
            <group key={`l${x}`} position={[x, 0.75, 0]}>
              <mesh position={[0, -0.35, 0]}>
                <capsuleGeometry args={[0.07, 0.45, 4, 8]} />
                <meshStandardMaterial color="#1a1a2a" transparent opacity={0.75} />
              </mesh>
            </group>
          ))}
          {[-0.32, 0.32].map((x) => (
            <group key={`a${x}`} position={[x, 1.3, 0]}>
              <mesh position={[0, -0.25, 0]}>
                <capsuleGeometry args={[0.05, 0.32, 4, 8]} />
                <meshStandardMaterial color={jersey} transparent opacity={0.75} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
      <Html position={[0, 2.35, 0]} center distanceFactor={10} zIndexRange={[10, 0]}>
        <div style={{
          padding: '2px 8px', borderRadius: 6, background: 'rgba(7,26,53,0.8)', whiteSpace: 'nowrap',
          color: jersey, fontSize: 13, fontWeight: 800, fontFamily: 'Inter, sans-serif', pointerEvents: 'none',
        }}>
          {name || 'Opponent'}
        </div>
      </Html>
    </group>
  );
}
