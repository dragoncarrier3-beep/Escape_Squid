import { useEffect } from 'react';
import type { ScoreEvent } from '@escapesquid/shared';
import { onScoreEvent, useGameStore } from '../stores/gameStore';
import { socketManager } from './SocketManager';

const SERVER_SCORED = new Set<ScoreEvent['type']>([
  'coin', 'obstacle-avoid', 'perfect-jump', 'perfect-duck', 'golden-orchid', 'destination-token', 'collision',
]);
const STATE_RATE_MS = 100;

/** Streams this player's inputs, position and score events to the room while a multiplayer race runs. */
export function useMultiplayerSync() {
  const isMultiplayer = useGameStore((s) => s.isMultiplayer);

  useEffect(() => {
    if (!isMultiplayer) return;

    const unsubScore = onScoreEvent((type, id) => {
      if (SERVER_SCORED.has(type as ScoreEvent['type'])) {
        socketManager.sendScoreEvent({ type: type as ScoreEvent['type'], id, timestamp: Date.now() });
      }
    });

    const unsubStore = useGameStore.subscribe((s, prev) => {
      if (!s.isRacing) return;
      if (s.lane !== prev.lane) socketManager.sendInput({ type: 'lane-change', value: s.lane, timestamp: Date.now() });
      if (s.isJumping && !prev.isJumping) socketManager.sendInput({ type: 'jump', timestamp: Date.now() });
      if (s.isSliding && !prev.isSliding) socketManager.sendInput({ type: 'slide', timestamp: Date.now() });
    });

    const interval = setInterval(() => {
      const s = useGameStore.getState();
      if (s.isRacing) socketManager.sendState(s.distance, s.lane);
    }, STATE_RATE_MS);

    return () => {
      unsubScore();
      unsubStore();
      clearInterval(interval);
    };
  }, [isMultiplayer]);
}
