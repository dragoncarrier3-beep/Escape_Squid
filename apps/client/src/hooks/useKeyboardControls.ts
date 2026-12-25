import { useEffect } from 'react';
import { useGameStore } from '../stores/gameStore';

export function useKeyboardControls() {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const { isRacing, lane, setLane, jump, slide, setPaused, isPaused, setMuted, isMuted, toggleFullscreen, isMultiplayer } = useGameStore.getState();
      if (isPaused && e.key !== 'Escape' && e.key !== 'm' && e.key !== 'M') return;

      switch (e.key) {
        case 'a':
        case 'A':
        case 'ArrowLeft':
          if (isRacing) setLane(lane - 1);
          break;
        case 'd':
        case 'D':
        case 'ArrowRight':
          if (isRacing) setLane(lane + 1);
          break;
        case ' ':
        case 'ArrowUp':
          e.preventDefault();
          if (isRacing) jump();
          break;
        case 's':
        case 'S':
        case 'ArrowDown':
          if (isRacing) slide();
          break;
        case 'Escape':
          if (isRacing && !isMultiplayer) setPaused(!isPaused);
          break;
        case 'm':
        case 'M':
          setMuted(!isMuted);
          break;
        case 'f':
        case 'F':
          toggleFullscreen();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
