import { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../stores/gameStore';
import { CyclingHUD } from '../components/CyclingHUD';
import { ScorePopups } from '../components/ScorePopups';
import { CountdownOverlay } from '../components/CountdownOverlay';
import { useAudio } from '../audio/useAudio';
import { GAME_CONFIG } from '@escapesquid/shared';
import { EnvironmentLighting } from '../game/environments/EnvironmentLighting';
import { SkyDome } from '../game/environments/SkyDome';
import { WaterEffect } from '../game/environments/WaterEffect';
import { SingaporeSkyline } from '../game/environments/SingaporeSkyline';
import { PalmTree, FlowerBed } from '../game/environments/RunningTrack';
import { FoldingBikeRider } from '../game/player/FoldingBikeRider';
import { Html } from '@react-three/drei';

function CyclingKeyboardControls() {
  useEffect(() => {
    const pressed = new Set<string>();
    const handleDown = (e: KeyboardEvent) => {
      pressed.add(e.key);
      const { isRacing, lane, setLane, cyclingBrake, setPaused, isPaused } = useGameStore.getState();
      if (!isRacing) return;
      switch (e.key) {
        case 'a': case 'A': case 'ArrowLeft':
          setLane(lane - 1); break;
        case 'd': case 'D': case 'ArrowRight':
          setLane(lane + 1); break;
        case ' ':
          e.preventDefault();
          cyclingBrake(); break;
        case 'Escape':
          setPaused(!isPaused); break;
      }
    };
    const handleUp = (e: KeyboardEvent) => { pressed.delete(e.key); };

    const interval = setInterval(() => {
      const { isRacing, isPaused, inputMode, setCyclingCadence } = useGameStore.getState();
      // On a camera ride only real pedalling moves the bike.
      if (!isRacing || isPaused || inputMode === 'camera') return;
      if (pressed.has('w') || pressed.has('W') || pressed.has('ArrowUp')) {
        setCyclingCadence(5);
      }
      if (pressed.has('s') || pressed.has('S') || pressed.has('ArrowDown')) {
        setCyclingCadence(-3);
      }
    }, 100);

    window.addEventListener('keydown', handleDown);
    window.addEventListener('keyup', handleUp);
    return () => {
      window.removeEventListener('keydown', handleDown);
      window.removeEventListener('keyup', handleUp);
      clearInterval(interval);
    };
  }, []);
  return null;
}

const rideMotion = () => {
  const { cyclingSpeed, cyclingCadence } = useGameStore.getState();
  return { speedKmh: cyclingSpeed, cadence: cyclingCadence };
};

function Bicycle() {
  const groupRef = useRef<THREE.Group>(null);
  const currentX = useRef(0);
  const character = useGameStore((s) => s.character);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const { lane, distance } = useGameStore.getState();
    const lateral = (GAME_CONFIG.lanes.positions[lane] || 0) - currentX.current;
    currentX.current += lateral * (1 - Math.pow(0.92, delta * 60));
    groupRef.current.position.set(currentX.current, 0, -distance);
    groupRef.current.rotation.z = -lateral * 0.08;
  });

  return (
    <group ref={groupRef} scale={1.2}>
      <group rotation={[0, Math.PI, 0]}>
        <FoldingBikeRider motion={rideMotion} jersey={character === 'female' ? '#00E5D4' : '#FFBD26'} />
      </group>
    </group>
  );
}

function CyclingChaseCamera() {
  useFrame(({ camera }, delta) => {
    const { distance, lane, cyclingSpeed } = useGameStore.getState();
    const targetX = GAME_CONFIG.lanes.positions[lane] || 0;
    const speedFov = 60 + cyclingSpeed * 0.15;
    const k = 1 - Math.pow(0.95, Math.min(delta, 0.1) * 60);
    // Offset to one side for a three-quarter view so the bike's profile reads clearly.
    camera.position.x += (targetX * 0.5 + 1.6 - camera.position.x) * k;
    camera.position.y += (2.6 - camera.position.y) * k;
    camera.position.z = -distance + 5.5;
    camera.lookAt(targetX * 0.3, 1.2, -distance - 5);
    (camera as THREE.PerspectiveCamera).fov += (speedFov - (camera as THREE.PerspectiveCamera).fov) * 0.05;
    (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
  });
  return null;
}

function CyclingGround() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (ref.current) ref.current.position.z = -useGameStore.getState().distance - 150;
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
      <planeGeometry args={[28, 400]} />
      <meshStandardMaterial color="#5c8a4a" roughness={0.95} />
    </mesh>
  );
}

function CyclingTrack() {
  const SEGMENT_LENGTH = 40;
  const VISIBLE = 8;
  const TRACK_WIDTH = 10;

  function Segment({ index }: { index: number }) {
    const ref = useRef<THREE.Group>(null);
    useFrame(() => {
      if (!ref.current) return;
      const dist = useGameStore.getState().distance;
      const start = Math.floor(dist / SEGMENT_LENGTH) - 1;
      const slot = start + ((((index - start) % VISIBLE) + VISIBLE) % VISIBLE);
      ref.current.position.z = -slot * SEGMENT_LENGTH;
    });

    return (
      <group ref={ref}>
        {/* Road surface */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -SEGMENT_LENGTH / 2]} receiveShadow>
          <planeGeometry args={[TRACK_WIDTH, SEGMENT_LENGTH]} />
          <meshStandardMaterial color="#7a7f86" roughness={0.85} metalness={0.02} />
        </mesh>
        {/* Roadside palms and planters */}
        {[-1, 1].map((side) => (
          <group key={`deco${side}`}>
            <group position={[side * (TRACK_WIDTH / 2 + 2.2), 0.15, -8 - (index % 2) * 10]}><PalmTree /></group>
            <group position={[side * (TRACK_WIDTH / 2 + 2.2), 0.15, -28 - (index % 2) * 6]}><PalmTree /></group>
            <group position={[side * (TRACK_WIDTH / 2 + 3.6), 0.15, -18]} rotation={[0, Math.PI / 2, 0]}><FlowerBed /></group>
          </group>
        ))}
        {/* Center line */}
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -i * 5 - 1]}>
            <planeGeometry args={[0.15, 3]} />
            <meshBasicMaterial color="#fff" transparent opacity={0.4} />
          </mesh>
        ))}
        {/* Bike lane markings */}
        {[-1, 1].map((side) => (
          <mesh key={side} rotation={[-Math.PI / 2, 0, 0]}
            position={[side * (TRACK_WIDTH / 2 - 0.5), 0.02, -SEGMENT_LENGTH / 2]}>
            <planeGeometry args={[0.08, SEGMENT_LENGTH]} />
            <meshBasicMaterial color="#00E5D4" transparent opacity={0.5} />
          </mesh>
        ))}
        {/* Curbs */}
        {[-1, 1].map((side) => (
          <mesh key={`curb${side}`} position={[side * (TRACK_WIDTH / 2 + 0.15), 0.1, -SEGMENT_LENGTH / 2]}>
            <boxGeometry args={[0.3, 0.2, SEGMENT_LENGTH]} />
            <meshStandardMaterial color="#888" roughness={0.7} />
          </mesh>
        ))}
        {/* Sidewalk */}
        {[-1, 1].map((side) => (
          <mesh key={`walk${side}`} rotation={[-Math.PI / 2, 0, 0]}
            position={[side * (TRACK_WIDTH / 2 + 3), 0.15, -SEGMENT_LENGTH / 2]} receiveShadow>
            <planeGeometry args={[5, SEGMENT_LENGTH]} />
            <meshStandardMaterial color="#d2c8b6" roughness={0.85} />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <group>
      {Array.from({ length: VISIBLE }, (_, i) => <Segment key={i} index={i} />)}
      <CyclingGround />
    </group>
  );
}

const COIN_SPACING = 6;
const coinLane = (slot: number) => Math.floor(slot / 6) % 3;

function CyclingCoinTrail() {
  const coinsRef = useRef<THREE.InstancedMesh>(null);
  const COUNT = 30;
  const dummy = useRef(new THREE.Object3D());
  const collected = useRef(new Set<number>());

  useFrame(({ clock }) => {
    if (!coinsRef.current) return;
    const { distance: dist, lane, addScore } = useGameStore.getState();
    const t = clock.elapsedTime;
    const firstSlot = Math.max(3, Math.floor(dist / COIN_SPACING));

    const playerSlot = Math.round(dist / COIN_SPACING);
    if (playerSlot >= 3 && !collected.current.has(playerSlot)
      && Math.abs(playerSlot * COIN_SPACING - dist) < 1.2 && coinLane(playerSlot) === lane) {
      collected.current.add(playerSlot);
      addScore('coin', GAME_CONFIG.scoring.coin);
    }

    for (let i = 0; i < COUNT; i++) {
      const slot = firstSlot + i;
      const x = GAME_CONFIG.lanes.positions[coinLane(slot)] || 0;
      dummy.current.position.set(x, 1 + Math.sin(t * 2 + slot) * 0.15, -slot * COIN_SPACING);
      dummy.current.rotation.set(Math.PI / 2, 0, t * 2 + slot);
      dummy.current.scale.setScalar(collected.current.has(slot) ? 0 : 0.3);
      dummy.current.updateMatrix();
      coinsRef.current.setMatrixAt(i, dummy.current.matrix);
    }
    coinsRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={coinsRef} args={[undefined, undefined, COUNT]} castShadow>
      <cylinderGeometry args={[0.5, 0.5, 0.1, 12]} />
      <meshStandardMaterial color="#FFBD26" metalness={0.8} roughness={0.2}
        emissive="#FFBD26" emissiveIntensity={0.3} />
    </instancedMesh>
  );
}

const CHECKPOINT_LANDMARKS = ['Marina Barrage', 'Gardens by the Bay', 'Merlion Park', 'ArtScience Museum', 'Marina Bay Sands', 'Esplanade', 'Singapore Flyer'];

function CheckpointGate() {
  const checkpoints = useGameStore((s) => s.cyclingCheckpoints);
  const next = checkpoints + 1;
  const z = -next * GAME_CONFIG.cycling.checkpointInterval * 1000;
  const label = CHECKPOINT_LANDMARKS[(next - 1) % CHECKPOINT_LANDMARKS.length];
  return (
    <group position={[0, 0, z]}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 5.4, 2.6, 0]}>
          <boxGeometry args={[0.5, 5.2, 0.5]} />
          <meshStandardMaterial color="#071A35" />
        </mesh>
      ))}
      <mesh position={[0, 5.4, 0]}>
        <boxGeometry args={[11.4, 1.1, 0.4]} />
        <meshStandardMaterial color="#FF615C" emissive="#FF615C" emissiveIntensity={0.3} />
      </mesh>
      <Html position={[0, 5.4, 0.3]} center transform distanceFactor={8} zIndexRange={[5, 0]}>
        <div style={{ color: '#fff', fontWeight: 900, fontSize: 28, fontFamily: 'Orbitron, sans-serif', whiteSpace: 'nowrap', pointerEvents: 'none' }}>
          CHECKPOINT {next} · {label.toUpperCase()}
        </div>
      </Html>
    </group>
  );
}

function CyclingScene() {
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    useGameStore.getState().updateCycling(dt);
  });

  return (
    <>
      <EnvironmentLighting />
      <CyclingChaseCamera />
      <SkyDome />
      <SingaporeSkyline />
      <WaterEffect />
      <CyclingTrack />
      <Bicycle />
      <CyclingCoinTrail />
      <CheckpointGate />
      <fog attach="fog" args={['#d4e8f2', 70, 220]} />
    </>
  );
}

export function CyclingScreen() {
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const startCycling = useGameStore((s) => s.startCycling);
  const isRacing = useGameStore((s) => s.isRacing);

  useAudio();

  useEffect(() => {
    if (!isRacing) startCycling();
  }, []);

  // Camera rides render lighter so that shoulder tracking keeps a usable frame rate.
  const usingCamera = useGameStore((s) => s.inputMode === 'camera');
  const dpr: [number, number] = graphicsQuality === 'low' || usingCamera ? [1, 1] :
    graphicsQuality === 'medium' ? [1, 1.5] : [1, 2];

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', touchAction: 'none' }}>
      <CyclingKeyboardControls />
      <Canvas
        gl={{ antialias: graphicsQuality !== 'low', alpha: false, powerPreference: 'high-performance' }}
        dpr={dpr}
        shadows={graphicsQuality === 'high' && !usingCamera}
      >
        <Suspense fallback={null}>
          <CyclingScene />
        </Suspense>
      </Canvas>
      <CyclingHUD />
      <ScorePopups />
      <CountdownOverlay />
    </div>
  );
}
