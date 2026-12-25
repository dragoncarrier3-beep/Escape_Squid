import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { GAME_CONFIG } from '@escapesquid/shared';

interface Obstacle {
  id: number;
  type: 'barrier' | 'hurdle' | 'overhead';
  lane: number;
  z: number;
  passed: boolean;
  hit: boolean;
  wasJumped: boolean;
  wasDucked: boolean;
  threatened: boolean;
}

// Shared with the coin spawner so collectibles are never placed inside obstacles.
export const activeObstacles: { current: Obstacle[] } = { current: [] };

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

export function ObstacleManager() {
  const obstaclesRef = useRef<Obstacle[]>([]);
  const nextSpawnZ = useRef(15);
  const idCounter = useRef(0);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const { distance, lane, isJumping, isSliding, isInvincible, currentLevel, isRacing, courseSeed } = useGameStore.getState();
    if (!isRacing) return;
    activeObstacles.current = obstaclesRef.current;

    const freq = GAME_CONFIG.levels[currentLevel]?.obstacleFrequency || 0.6;
    const spacing = GAME_CONFIG.obstacles.minSpacing / freq;

    while (nextSpawnZ.current < distance + 80) {
      const rng = seededRandom((idCounter.current * 137 + 42 + courseSeed) % 0x7fffffff);
      const obstacleLane = Math.floor(rng() * 3);

      const types: Obstacle['type'][] = ['barrier', 'hurdle', 'overhead'];
      const typeIdx = Math.floor(rng() * types.length);
      let type = types[typeIdx];

      if (currentLevel === 0 && type === 'overhead') type = 'barrier';

      const secondLane = rng() < 0.3 && currentLevel > 0 ?
        (obstacleLane + (rng() < 0.5 ? 1 : 2)) % 3 : -1;

      obstaclesRef.current.push({
        id: idCounter.current++,
        type,
        lane: obstacleLane,
        z: nextSpawnZ.current,
        passed: false,
        hit: false,
        wasJumped: false, wasDucked: false, threatened: false,
      });

      if (secondLane >= 0 && secondLane !== obstacleLane) {
        const occupiedLanes = new Set([obstacleLane, secondLane]);
        const freeLanes = [0, 1, 2].filter(l => !occupiedLanes.has(l));
        if (freeLanes.length === 0) {
          // Don't add second obstacle if it would block all lanes
        } else {
          const secondType = type === 'hurdle' ? 'overhead' : type === 'overhead' ? 'hurdle' : 'barrier';
          obstaclesRef.current.push({
            id: idCounter.current++,
            type: secondType,
            lane: secondLane,
            z: nextSpawnZ.current,
            passed: false,
            hit: false,
            wasJumped: false, wasDucked: false, threatened: false,
          });
        }
      }

      nextSpawnZ.current += spacing;
    }

    const playerZ = distance;
    const laneX = GAME_CONFIG.lanes.positions[lane];
    const store = useGameStore.getState();

    for (const obs of obstaclesRef.current) {
      const relZ = obs.z - playerZ;
      if (relZ > 60 || relZ < -5) continue;

      const obsX = GAME_CONFIG.lanes.positions[obs.lane];
      const inSameLane = Math.abs(laneX - obsX) < GAME_CONFIG.lanes.width * 0.6;
      const inRange = relZ > -0.8 && relZ < 0.8;

      // An obstacle only counts as dodged if it was in the player's lane shortly before reaching them.
      if (inSameLane && relZ > 0 && relZ < 8) obs.threatened = true;

      if (inSameLane && inRange && !obs.passed && !obs.hit) {
        let avoided = false;
        if (obs.type === 'hurdle' && isJumping) { avoided = true; obs.wasJumped = true; }
        if (obs.type === 'overhead' && isSliding) { avoided = true; obs.wasDucked = true; }

        if (!avoided) {
          obs.hit = true;
          if (!isInvincible) {
            store.collision();
          }
        }
      }

      if (relZ < -0.8 && !obs.passed) {
        obs.passed = true;
        if (!obs.hit && obs.threatened) {
          const s = GAME_CONFIG.scoring;
          if (obs.wasJumped) store.addScore('perfect-jump', s.perfectJump, `o${obs.id}`);
          else if (obs.wasDucked) store.addScore('perfect-duck', s.perfectDuck, `o${obs.id}`);
          else store.addScore('obstacle-avoid', s.obstacleAvoid, `o${obs.id}`);
        }
      }
    }

    obstaclesRef.current = obstaclesRef.current.filter((obs) => obs.z - playerZ > -10);

    if (!groupRef.current) return;
    const children = groupRef.current.children;
    let childIdx = 0;

    for (const obs of obstaclesRef.current) {
      const relZ = obs.z - playerZ;
      if (relZ > 50 || relZ < -1) continue;

      if (childIdx < children.length) {
        const group = children[childIdx] as THREE.Group;
        group.visible = true;
        group.position.set(GAME_CONFIG.lanes.positions[obs.lane], 0, -obs.z);
        group.userData.type = obs.type;
        group.scale.set(1, 1, 1);
        if (obs.hit) group.scale.set(0.5, 0.5, 0.5);

        // Show/hide sub-meshes based on type
        const barrier = group.children[0] as THREE.Group;
        const hurdle = group.children[1] as THREE.Group;
        const overhead = group.children[2] as THREE.Group;
        if (barrier) barrier.visible = obs.type === 'barrier';
        if (hurdle) hurdle.visible = obs.type === 'hurdle';
        if (overhead) overhead.visible = obs.type === 'overhead';

        childIdx++;
      }
    }

    for (let i = childIdx; i < children.length; i++) {
      children[i].visible = false;
    }
  });

  const pool = useMemo(() => Array.from({ length: 30 }, (_, i) => i), []);

  return (
    <group ref={groupRef}>
      {pool.map((i) => (
        <ObstacleMesh key={i} />
      ))}
    </group>
  );
}

function ObstacleMesh() {
  return (
    <group visible={false}>
      {/* Barrier - orange with chevron stripes */}
      <group>
        <mesh position={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[1.8, 1.0, 0.3]} />
          <meshStandardMaterial color="#ff7030" roughness={0.5} emissive="#ff5020" emissiveIntensity={0.1} />
        </mesh>
        {/* Chevron stripes */}
        {[-0.3, 0, 0.3].map((y, i) => (
          <mesh key={i} position={[0, 0.35 + i * 0.22, 0.16]} castShadow>
            <boxGeometry args={[1.8, 0.1, 0.02]} />
            <meshStandardMaterial color="#ffffff" roughness={0.5} emissive="#ffffff" emissiveIntensity={0.1} />
          </mesh>
        ))}
        {/* Orange posts */}
        <mesh position={[-0.85, 0.5, 0]} castShadow>
          <boxGeometry args={[0.1, 1.0, 0.1]} />
          <meshStandardMaterial color="#ff8040" roughness={0.5} />
        </mesh>
        <mesh position={[0.85, 0.5, 0]} castShadow>
          <boxGeometry args={[0.1, 1.0, 0.1]} />
          <meshStandardMaterial color="#ff8040" roughness={0.5} />
        </mesh>
        {/* Warning light on top */}
        <mesh position={[0, 1.05, 0]}>
          <sphereGeometry args={[0.08, 8, 6]} />
          <meshStandardMaterial color="#ffaa00" emissive="#ffaa00" emissiveIntensity={0.8} />
        </mesh>
      </group>

      {/* Hurdle - red/white striped bar */}
      <group>
        <mesh position={[0, 0.6, 0]} castShadow>
          <boxGeometry args={[1.8, 0.12, 0.12]} />
          <meshStandardMaterial color="#dd2020" roughness={0.4} emissive="#cc1010" emissiveIntensity={0.1} />
        </mesh>
        {/* White stripes on hurdle bar */}
        {[-0.6, 0, 0.6].map((x, i) => (
          <mesh key={i} position={[x, 0.6, 0.065]} castShadow>
            <boxGeometry args={[0.2, 0.12, 0.01]} />
            <meshStandardMaterial color="#ffffff" roughness={0.5} />
          </mesh>
        ))}
        {/* Hurdle legs */}
        <mesh position={[-0.85, 0.3, 0]} castShadow>
          <boxGeometry args={[0.08, 0.6, 0.08]} />
          <meshStandardMaterial color="#cc2020" roughness={0.5} />
        </mesh>
        <mesh position={[0.85, 0.3, 0]} castShadow>
          <boxGeometry args={[0.08, 0.6, 0.08]} />
          <meshStandardMaterial color="#cc2020" roughness={0.5} />
        </mesh>
        {/* Base feet */}
        <mesh position={[-0.85, 0.02, 0.15]}>
          <boxGeometry args={[0.12, 0.04, 0.4]} />
          <meshStandardMaterial color="#999" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[0.85, 0.02, 0.15]}>
          <boxGeometry args={[0.12, 0.04, 0.4]} />
          <meshStandardMaterial color="#999" metalness={0.6} roughness={0.4} />
        </mesh>
      </group>

      {/* Overhead - duck under beam */}
      <group>
        <mesh position={[0, 1.8, 0]} castShadow>
          <boxGeometry args={[1.8, 0.2, 0.2]} />
          <meshStandardMaterial color="#ff5030" roughness={0.4} emissive="#ff4020" emissiveIntensity={0.15} />
        </mesh>
        {/* Vertical poles */}
        <mesh position={[-0.85, 0.9, 0]} castShadow>
          <boxGeometry args={[0.08, 1.8, 0.08]} />
          <meshStandardMaterial color="#888" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0.85, 0.9, 0]} castShadow>
          <boxGeometry args={[0.08, 1.8, 0.08]} />
          <meshStandardMaterial color="#888" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* Warning signs */}
        <mesh position={[0, 1.8, 0.11]}>
          <planeGeometry args={[0.6, 0.15]} />
          <meshStandardMaterial color="#ffcc00" emissive="#ffcc00" emissiveIntensity={0.4} />
        </mesh>
      </group>
    </group>
  );
}
