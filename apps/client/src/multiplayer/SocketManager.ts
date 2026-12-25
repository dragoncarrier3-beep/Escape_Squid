import { io, Socket } from 'socket.io-client';
import { RACE_MODES } from '@escapesquid/shared';
import type { PlayerInput, RaceResults, RaceState, ScoreEvent } from '@escapesquid/shared';
import { useGameStore } from '../stores/gameStore';

type ConnectionCallback = (connected: boolean) => void;

function resolveServerUrl(): string {
  const configured = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (configured) return configured;
  if (import.meta.env.DEV) return `${window.location.protocol}//${window.location.hostname}:3001`;
  return window.location.origin;
}

class SocketManager {
  private socket: Socket | null = null;
  private connectionListeners = new Set<ConnectionCallback>();

  get isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  get id(): string | undefined {
    return this.socket?.id;
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  connect(): Socket {
    if (this.socket) {
      if (!this.socket.connected) this.socket.connect();
      return this.socket;
    }

    const socket = io(resolveServerUrl(), {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 10,
    });
    this.socket = socket;

    socket.on('connect', () => this.connectionListeners.forEach((cb) => cb(true)));
    socket.on('disconnect', () => this.connectionListeners.forEach((cb) => cb(false)));

    // Race lifecycle handlers live here, not in a screen, so they survive lobby -> game -> results transitions.
    socket.on('race:countdown', (seconds: number) => {
      useGameStore.setState({ mpCountdown: seconds });
    });

    socket.on('race:start', (state: RaceState) => {
      const store = useGameStore.getState();
      const mode = RACE_MODES.find((m) => m.duration === state.duration) ?? RACE_MODES[0];
      store.setRaceMode(mode);
      useGameStore.setState({ courseSeed: state.seed, mpCountdown: 0, isMultiplayer: true });
      const opponent = Object.values(state.players).find((p) => p.id !== socket.id);
      store.updateOpponent({
        name: opponent?.name ?? 'Opponent', score: 0, lane: 1, distance: 0,
        connected: !!opponent, character: opponent?.character ?? 'male',
      });
      store.setInputMode(store.inputMode === 'camera' ? 'camera' : 'keyboard');
      store.startRace();
    });

    socket.on('race:update', (update: { timeRemaining?: number }) => {
      const s = useGameStore.getState();
      if (!s.isMultiplayer || !s.isRacing || typeof update.timeRemaining !== 'number') return;
      // Server clock is authoritative; only correct noticeable drift to avoid jitter.
      if (Math.abs(s.timeRemaining - update.timeRemaining) > 0.3) {
        useGameStore.setState({ timeRemaining: update.timeRemaining });
      }
    });

    socket.on('race:player-update', (update: { id: string; score?: number; lane?: number; isJumping?: boolean; isSliding?: boolean; distance?: number }) => {
      if (update.id === socket.id) return;
      useGameStore.getState().updateOpponent({
        score: update.score, lane: update.lane, isJumping: update.isJumping,
        isSliding: update.isSliding, distance: update.distance,
      });
    });

    socket.on('room:player-left', () => {
      useGameStore.getState().updateOpponent({ connected: false });
    });

    socket.on('race:finished', (results: RaceResults) => {
      const store = useGameStore.getState();
      store.setRaceResults(results);
      store.endRace();
      useGameStore.setState({ screen: 'results' });
    });

    return socket;
  }

  onConnection(cb: ConnectionCallback): () => void {
    this.connectionListeners.add(cb);
    return () => this.connectionListeners.delete(cb);
  }

  createRoom(name: string, character: string, duration: number) {
    this.socket?.emit('room:create', { name, character, duration });
  }

  joinRoom(code: string, name: string, character: string) {
    this.socket?.emit('room:join', { code, name, character });
  }

  ready() {
    this.socket?.emit('room:ready');
  }

  leaveRoom() {
    this.socket?.emit('room:leave');
  }

  sendInput(input: PlayerInput) {
    this.socket?.emit('race:input', input);
  }

  sendState(distance: number, lane: number) {
    this.socket?.volatile.emit('race:state', { distance, lane });
  }

  sendScoreEvent(event: ScoreEvent) {
    this.socket?.emit('race:score-event', event);
  }

  disconnect() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.connectionListeners.clear();
  }
}

export const socketManager = new SocketManager();
