import type { ObstacleType, LevelId } from './config.js';

export interface PlayerState {
  id: string;
  name: string;
  character: 'female' | 'male';
  lane: number;
  positionZ: number;
  isJumping: boolean;
  isSliding: boolean;
  score: number;
  combo: number;
  coins: number;
  alive: boolean;
}

export interface ObstacleData {
  id: number;
  type: ObstacleType;
  lane: number;
  positionZ: number;
  width: number;
  height: number;
}

export interface CollectibleData {
  id: number;
  type: 'coin' | 'golden-orchid' | 'destination-token';
  lane: number;
  positionZ: number;
  collected: boolean;
}

export interface RaceState {
  roomId: string;
  seed: number;
  duration: number;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  timeRemaining: number;
  currentLevel: LevelId;
  players: Record<string, PlayerState>;
}

export interface RoomInfo {
  roomId: string;
  code: string;
  players: { id: string; name: string; character: string; ready: boolean }[];
  hostId: string;
}

export interface RaceResults {
  rankings: {
    playerId: string;
    name: string;
    score: number;
    coins: number;
    obstaclesAvoided: number;
    bestCombo: number;
    levelsCompleted: number;
    disconnected?: boolean;
  }[];
  winner: string;
}

export interface LeaderboardEntry {
  name: string;
  score: number;
  date: string;
}

// Socket.IO event types
export interface ServerToClientEvents {
  'room:created': (room: RoomInfo) => void;
  'room:joined': (room: RoomInfo) => void;
  'room:player-joined': (player: { id: string; name: string; character: string }) => void;
  'room:player-left': (playerId: string) => void;
  'room:player-ready': (playerId: string) => void;
  'race:countdown': (seconds: number) => void;
  'race:start': (state: RaceState) => void;
  'race:update': (state: Partial<RaceState>) => void;
  'race:player-update': (update: { id: string; distance?: number } & Partial<PlayerState>) => void;
  'race:finished': (results: RaceResults) => void;
  'error': (message: string) => void;
}

export interface ClientToServerEvents {
  'room:create': (data: { name: string; character: string; duration?: number }) => void;
  'room:join': (data: { code: string; name: string; character: string }) => void;
  'room:ready': () => void;
  'room:leave': () => void;
  'race:input': (input: PlayerInput) => void;
  'race:score-event': (event: ScoreEvent) => void;
  'race:state': (state: { distance: number; lane: number }) => void;
}

export interface PlayerInput {
  type: 'lane-change' | 'jump' | 'slide';
  value?: number;
  timestamp: number;
}

export interface ScoreEvent {
  type: 'coin' | 'obstacle-avoid' | 'perfect-jump' | 'perfect-duck' | 'golden-orchid' | 'destination-token' | 'collision' | 'level-complete';
  /** Unique per scorable object (e.g. "c42" for coin 42) so the server can reject duplicates. */
  id?: string;
  timestamp: number;
}
