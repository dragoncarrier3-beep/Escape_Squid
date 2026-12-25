import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { GAME_CONFIG } from '@escapesquid/shared';
import { activeObstacles } from '../obstacles/ObstacleManager';

interface Coin {
  id: number;
  lane: number;
  z: number;
  type: 'coin' | 'golden-orchid' | 'destination-token';
  collected: boolean;
  arc: number;
}

function obstacleAt(lane: number, z: number) {
  return activeObstacles.current.find((o) => o.lane === lane && Math.abs(o.z - z) < 2);
}

export function CoinManager() {
  const coinsRef = useRef<Coin[]>([]);
  const nextSpawnZ = useRef(8);
  const idCounter = useRef(0);
  const groupRef = useRef<THREE.Group>(null);
  const rotationRef = useRef(0);

  useFrame((_, delta) => {
    const { distance, lane, isRacing, isJumping, currentLevel, courseSeed } = useGameStore.getState();
    if (!isRacing) return;

    rotationRef.current += delta * 3;

    while (nextSpawnZ.current < distance + 60) {
      const rng = Math.sin(idCounter.current * 97 + 17 + (courseSeed % 9973)) * 10000;
      const coinLane = Math.floor(Math.abs(rng) % 3);

      let type: Coin['type'] = 'coin';
      if (Math.abs(rng) % 50 < 2 && currentLevel >= 1) type = 'golden-orchid';
      else if (Math.abs(rng) % 80 < 1 && currentLevel >= 2) type = 'destination-token';

      const trailLen = type === 'coin' ? 3 + Math.floor(Math.abs(rng) % 3) : 1;
      for (let t = 0; t < trailLen; t++) {
        const z = nextSpawnZ.current + t * 1.5;
        const obs = obstacleAt(coinLane, z);
        idCounter.current++;
        if (obs && obs.type !== 'hurdle') continue;
        coinsRef.current.push({
          id: idCounter.current,
          lane: coinLane,
          z,
          type,
          collected: false,
          // Coins over a hurdle form an arc that is only reachable mid-jump.
          arc: obs ? Math.max(0, 1 - Math.abs(obs.z - z) / 2) : 0,
        });
      }

      nextSpawnZ.current += 5 + Math.abs(rng) % 4;
    }

    const playerZ = distance;
    const laneX = GAME_CONFIG.lanes.positions[lane];
    const store = useGameStore.getState();

    for (const coin of coinsRef.current) {
      if (coin.collected) continue;
      const relZ = coin.z - playerZ;
      if (relZ > 50 || relZ < -3) continue;

      const coinX = GAME_CONFIG.lanes.positions[coin.lane];
      const inLane = Math.abs(laneX - coinX) < GAME_CONFIG.lanes.width * 0.7;
      const inRange = relZ > -0.6 && relZ < 0.6;

      if (inLane && inRange && (coin.arc === 0 || isJumping)) {
        coin.collected = true;
        const points = coin.type === 'golden-orchid' ? GAME_CONFIG.scoring.goldenOrchid :
          coin.type === 'destination-token' ? GAME_CONFIG.scoring.destinationToken :
          GAME_CONFIG.scoring.coin;
        store.addScore(coin.type, points, `c${coin.id}`);
      }
    }

    coinsRef.current = coinsRef.current.filter((c) => c.z - playerZ > -5 && !c.collected);

    if (!groupRef.current) return;
    const children = groupRef.current.children;
    let childIdx = 0;

    for (const coin of coinsRef.current) {
      const relZ = coin.z - playerZ;
      if (relZ > 40 || relZ < -3 || coin.collected) continue;

      if (childIdx < children.length) {
        const mesh = children[childIdx];
        mesh.visible = true;
        mesh.position.set(
          GAME_CONFIG.lanes.positions[coin.lane],
          1.0 + coin.arc * 1.8 + Math.sin(rotationRef.current + coin.id) * 0.15,
          -coin.z
        );
        mesh.rotation.y = rotationRef.current;

        const scale = coin.type === 'golden-orchid' ? 1.5 : coin.type === 'destination-token' ? 1.3 : 1;
        mesh.scale.setScalar(scale);
        childIdx++;
      }
    }

    for (let i = childIdx; i < children.length; i++) {
      children[i].visible = false;
    }
  });

  const pool = useMemo(() => Array.from({ length: 40 }, (_, i) => i), []);

  return (
    <group ref={groupRef}>
      {pool.map((i) => (
        <CoinMesh key={i} />
      ))}
    </group>
  );
}

function CoinMesh() {
  return (
    <group visible={false}>
      {/* Ring-shaped coin (torus) matching reference */}
      <mesh castShadow>
        <torusGeometry args={[0.28, 0.08, 12, 24]} />
        <meshStandardMaterial
          color="#FFBD26"
          metalness={0.9}
          roughness={0.1}
          emissive="#FFBD26"
          emissiveIntensity={0.5}
        />
      </mesh>
      {/* Inner emboss detail */}
      <mesh>
        <torusGeometry args={[0.16, 0.03, 8, 16]} />
        <meshStandardMaterial
          color="#FFD060"
          metalness={0.85}
          roughness={0.15}
          emissive="#FFD060"
          emissiveIntensity={0.3}
        />
      </mesh>
    </group>
  );
}
