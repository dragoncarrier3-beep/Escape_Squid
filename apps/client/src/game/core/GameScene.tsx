import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { PlayerCharacter } from '../player/PlayerCharacter';
import { OpponentRunner } from '../player/OpponentRunner';
import { ChaseCamera } from '../camera/ChaseCamera';
import { RunningTrack } from '../environments/RunningTrack';
import { ObstacleManager } from '../obstacles/ObstacleManager';
import { CoinManager } from '../collectibles/CoinManager';
import { EnvironmentLighting } from '../environments/EnvironmentLighting';
import { SkyDome } from '../environments/SkyDome';
import { SingaporeSkyline } from '../environments/SingaporeSkyline';
import { WaterEffect } from '../environments/WaterEffect';
import { SpeedLines, Fireworks } from '../environments/ParticleEffects';
import { FinishLine } from '../environments/FinishLine';

const fogColors = ['#cfe4f0', '#d4e8f2', '#cde0ec', '#e0d8c8', '#f0d0a8'];
const fogDensities: [number, number][] = [
  [70, 220], [70, 220], [65, 210], [65, 210], [60, 200],
];

function AdaptiveFog() {
  const { scene } = useThree();

  useFrame(() => {
    const level = useGameStore.getState().currentLevel;
    const targetColor = new THREE.Color(fogColors[level] || fogColors[0]);
    const fogDensity = fogDensities[level] || fogDensities[0];

    if (!scene.fog) {
      scene.fog = new THREE.Fog(targetColor, fogDensity[0], fogDensity[1]);
    } else {
      const fog = scene.fog as THREE.Fog;
      fog.color.lerp(targetColor, 0.02);
      fog.near += (fogDensity[0] - fog.near) * 0.02;
      fog.far += (fogDensity[1] - fog.far) * 0.02;
    }
  });

  return null;
}

export function GameScene() {
  const clockRef = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    clockRef.current += dt;
    const s = useGameStore.getState();
    if (s.inputMode === 'camera' && s.trackingLost && !s.isMultiplayer) return;
    s.updateTime(dt);
  });

  return (
    <>
      <EnvironmentLighting />
      <ChaseCamera />
      <SkyDome />
      <SingaporeSkyline />
      <WaterEffect />
      <RunningTrack />
      <PlayerCharacter />
      <OpponentRunner />
      <ObstacleManager />
      <CoinManager />
      <SpeedLines />
      <Fireworks />
      <FinishLine />
      <AdaptiveFog />
    </>
  );
}
