import { Suspense, useEffect, useRef, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { useGameStore } from '../stores/gameStore';
import { GameScene } from '../game/core/GameScene';
import { GameHUD } from '../components/GameHUD';
import { ScorePopups } from '../components/ScorePopups';
import { CountdownOverlay } from '../components/CountdownOverlay';
import { useKeyboardControls } from '../hooks/useKeyboardControls';
import { useTouchControls } from '../hooks/useTouchControls';
import { useAudio } from '../audio/useAudio';
import { useMultiplayerSync } from '../multiplayer/useMultiplayerSync';

export function GameScreen() {
  const isRacing = useGameStore((s) => s.isRacing);
  const inputMode = useGameStore((s) => s.inputMode);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const startRace = useGameStore((s) => s.startRace);
  const containerRef = useRef<HTMLDivElement>(null);

  useKeyboardControls();
  useTouchControls(containerRef);
  useAudio();
  useMultiplayerSync();

  useEffect(() => {
    if (!isRacing) {
      startRace();
    }
  }, []);

  const dpr: [number, number] = graphicsQuality === 'low' ? [1, 1] :
    graphicsQuality === 'medium' ? [1, 1.5] : [1, 2];

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative', touchAction: 'none' }}>
      <Canvas
        gl={{ antialias: graphicsQuality !== 'low', alpha: false, powerPreference: 'high-performance' }}
        dpr={dpr}
        shadows={graphicsQuality === 'high'}
      >
        <Suspense fallback={null}>
          <GameScene />
        </Suspense>
      </Canvas>

      <GameHUD />
      <ScorePopups />
      <CountdownOverlay />
    </div>
  );
}
