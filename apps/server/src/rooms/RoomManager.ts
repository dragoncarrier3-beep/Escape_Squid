import { Server, Socket } from 'socket.io';
import { GAME_CONFIG, RACE_MODES } from '@escapesquid/shared';
import type { PlayerInput, ScoreEvent, RaceState, PlayerState, RaceResults, LeaderboardEntry } from '@escapesquid/shared';

type Ranking = RaceResults['rankings'][number];

interface RoomPlayer {
  socket: Socket;
  name: string;
  character: string;
  ready: boolean;
  state: PlayerState;
  distance: number;
  bestCombo: number;
  obstaclesAvoided: number;
  scoredIds: Set<string>;
  recentEvents: number[];
  lastCollision: number;
}

interface Room {
  id: string;
  code: string;
  hostId: string;
  players: Map<string, RoomPlayer>;
  departed: Ranking[];
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  duration: number;
  seed: number;
  raceStartTime: number;
  raceTimer: ReturnType<typeof setInterval> | null;
  countdownTimer: ReturnType<typeof setInterval> | null;
  timeRemaining: number;
  lastActivity: number;
}

const SCORE_EVENT_POINTS: Record<ScoreEvent['type'], number> = {
  coin: GAME_CONFIG.scoring.coin,
  'obstacle-avoid': GAME_CONFIG.scoring.obstacleAvoid,
  'perfect-jump': GAME_CONFIG.scoring.perfectJump,
  'perfect-duck': GAME_CONFIG.scoring.perfectDuck,
  'golden-orchid': GAME_CONFIG.scoring.goldenOrchid,
  'destination-token': GAME_CONFIG.scoring.destinationToken,
  'level-complete': GAME_CONFIG.scoring.levelComplete,
  collision: GAME_CONFIG.scoring.collision,
};

const MAX_EVENTS_PER_SECOND = 15;
const MAX_RUN_SPEED = Math.max(...GAME_CONFIG.levels.map((l) => l.speed));
const TICK_MS = 250;
const STALE_ROOM_MS = 10 * 60 * 1000;

function generateCode(length: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < length; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function sanitizeName(name: unknown): string {
  const clean = typeof name === 'string' ? name.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 16) : '';
  return clean || 'Player';
}

function newPlayerState(id: string, name: string, character: string): PlayerState {
  return {
    id, name, character: character === 'male' ? 'male' : 'female',
    lane: 1, positionZ: 0, isJumping: false, isSliding: false,
    score: 0, combo: 0, coins: 0, alive: true,
  };
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private playerRooms = new Map<string, string>();
  private leaderboard: LeaderboardEntry[] = [];

  constructor(private io: Server) {
    setInterval(() => this.cleanupStaleRooms(), 60_000).unref();
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  getLeaderboard(): LeaderboardEntry[] {
    return this.leaderboard.slice(0, 20);
  }

  createRoom(socket: Socket, rawName: string, character: string, duration?: number): void {
    this.leaveRoom(socket);
    const name = sanitizeName(rawName);
    let code = generateCode(GAME_CONFIG.multiplayer.roomCodeLength);
    while (this.findRoomByCode(code)) code = generateCode(GAME_CONFIG.multiplayer.roomCodeLength);
    const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const validDuration = RACE_MODES.some((m) => m.duration === duration) ? duration! : GAME_CONFIG.raceDuration;

    const room: Room = {
      id: roomId, code, hostId: socket.id, players: new Map(), departed: [],
      status: 'waiting', duration: validDuration, seed: 0,
      raceStartTime: 0, raceTimer: null, countdownTimer: null,
      timeRemaining: validDuration, lastActivity: Date.now(),
    };
    room.players.set(socket.id, this.newRoomPlayer(socket, name, character));

    this.rooms.set(roomId, room);
    this.playerRooms.set(socket.id, roomId);
    socket.join(roomId);

    socket.emit('room:created', {
      roomId, code, hostId: socket.id, duration: room.duration,
      players: [{ id: socket.id, name, character, ready: false }],
    });
  }

  joinRoom(socket: Socket, code: string, rawName: string, character: string): void {
    const room = typeof code === 'string' ? this.findRoomByCode(code) : undefined;
    if (!room) return void socket.emit('error', 'Room not found');
    if (room.players.size >= GAME_CONFIG.multiplayer.maxPlayersPerRoom) return void socket.emit('error', 'Room is full');
    if (room.status !== 'waiting') return void socket.emit('error', 'Race already in progress');

    this.leaveRoom(socket);
    const name = sanitizeName(rawName);
    room.players.set(socket.id, this.newRoomPlayer(socket, name, character));
    room.lastActivity = Date.now();
    this.playerRooms.set(socket.id, room.id);
    socket.join(room.id);

    socket.emit('room:joined', {
      roomId: room.id, code: room.code, hostId: room.hostId, duration: room.duration,
      players: this.playerList(room),
    });
    socket.to(room.id).emit('room:player-joined', { id: socket.id, name, character });
  }

  playerReady(socket: Socket): void {
    const room = this.getPlayerRoom(socket.id);
    const player = room?.players.get(socket.id);
    if (!room || !player) return;

    if (room.status === 'finished') {
      // First ready after a race starts a rematch lobby.
      room.status = 'waiting';
      room.departed = [];
      for (const p of room.players.values()) p.ready = false;
      this.io.to(room.id).emit('room:rematch', this.playerList(room));
    }
    if (room.status !== 'waiting') return;

    player.ready = true;
    room.lastActivity = Date.now();
    this.io.to(room.id).emit('room:player-ready', socket.id);

    const players = Array.from(room.players.values());
    if (players.length === GAME_CONFIG.multiplayer.maxPlayersPerRoom && players.every((p) => p.ready)) {
      this.startCountdown(room);
    }
  }

  private startCountdown(room: Room): void {
    room.status = 'countdown';
    let count = GAME_CONFIG.multiplayer.countdownSeconds;
    this.io.to(room.id).emit('race:countdown', count);

    room.countdownTimer = setInterval(() => {
      count--;
      if (count > 0) {
        this.io.to(room.id).emit('race:countdown', count);
      } else {
        clearInterval(room.countdownTimer!);
        room.countdownTimer = null;
        this.startRace(room);
      }
    }, 1000);
  }

  private startRace(room: Room): void {
    room.status = 'racing';
    room.seed = Math.floor(Math.random() * 1_000_000);
    room.raceStartTime = Date.now();
    room.timeRemaining = room.duration;

    const players: Record<string, PlayerState> = {};
    for (const [id, p] of room.players) {
      p.state = newPlayerState(id, p.name, p.character);
      p.distance = 0;
      p.bestCombo = 0;
      p.obstaclesAvoided = 0;
      p.scoredIds.clear();
      p.recentEvents = [];
      p.lastCollision = 0;
      players[id] = p.state;
    }

    const raceState: RaceState = {
      roomId: room.id, seed: room.seed, duration: room.duration, status: 'racing',
      timeRemaining: room.duration, currentLevel: GAME_CONFIG.levels[0].id, players,
    };
    this.io.to(room.id).emit('race:start', raceState);

    room.raceTimer = setInterval(() => {
      const elapsed = (Date.now() - room.raceStartTime) / 1000;
      room.timeRemaining = Math.max(0, room.duration - elapsed);
      this.io.to(room.id).emit('race:update', { timeRemaining: room.timeRemaining });
      if (room.timeRemaining <= 0) this.endRace(room);
    }, TICK_MS);
  }

  private endRace(room: Room): void {
    if (room.raceTimer) clearInterval(room.raceTimer);
    room.raceTimer = null;
    room.status = 'finished';
    room.lastActivity = Date.now();

    const finishers: Ranking[] = Array.from(room.players.entries()).map(([id, p]) => {
      p.state.score += GAME_CONFIG.scoring.raceComplete;
      return this.toRanking(id, p);
    });
    const rankings = [...finishers.sort((a, b) => b.score - a.score), ...room.departed];
    const results: RaceResults = { rankings, winner: rankings[0]?.playerId || '' };

    for (const r of finishers) this.addToLeaderboard(r.name, r.score);
    this.io.to(room.id).emit('race:finished', results);
  }

  handleInput(socket: Socket, input: PlayerInput): void {
    const room = this.getPlayerRoom(socket.id);
    const player = room?.players.get(socket.id);
    if (!room || !player || room.status !== 'racing' || !input) return;

    if (input.type === 'lane-change' && Number.isInteger(input.value)) {
      player.state.lane = Math.max(0, Math.min(2, input.value!));
    } else if (input.type === 'jump') {
      player.state.isJumping = true;
      setTimeout(() => { player.state.isJumping = false; }, GAME_CONFIG.player.jumpDuration * 1000);
    } else if (input.type === 'slide') {
      player.state.isSliding = true;
      setTimeout(() => { player.state.isSliding = false; }, GAME_CONFIG.player.slideDuration * 1000);
    } else {
      return;
    }

    socket.to(room.id).emit('race:player-update', {
      id: socket.id,
      lane: player.state.lane,
      isJumping: player.state.isJumping,
      isSliding: player.state.isSliding,
    });
  }

  handleState(socket: Socket, state: { distance: number; lane: number }): void {
    const room = this.getPlayerRoom(socket.id);
    const player = room?.players.get(socket.id);
    if (!room || !player || room.status !== 'racing' || typeof state?.distance !== 'number') return;

    // Reject implausible progress: nobody can outrun the fastest section speed.
    const elapsed = (Date.now() - room.raceStartTime) / 1000;
    const maxDistance = elapsed * MAX_RUN_SPEED * 1.15 + 5;
    player.distance = Math.max(0, Math.min(state.distance, maxDistance));
    if (Number.isInteger(state.lane)) player.state.lane = Math.max(0, Math.min(2, state.lane));

    socket.to(room.id).emit('race:player-update', {
      id: socket.id, distance: player.distance, lane: player.state.lane,
    });
  }

  handleScoreEvent(socket: Socket, event: ScoreEvent): void {
    const room = this.getPlayerRoom(socket.id);
    const player = room?.players.get(socket.id);
    if (!room || !player || room.status !== 'racing' || !event) return;
    if (!(event.type in SCORE_EVENT_POINTS)) return;

    const now = Date.now();
    player.recentEvents = player.recentEvents.filter((t) => now - t < 1000);
    if (player.recentEvents.length >= MAX_EVENTS_PER_SECOND) return;
    player.recentEvents.push(now);

    if (event.type === 'collision') {
      if (now - player.lastCollision < GAME_CONFIG.player.invincibilityDuration * 1000 - 100) return;
      player.lastCollision = now;
      player.state.combo = 0;
      player.state.score = Math.max(0, player.state.score + SCORE_EVENT_POINTS.collision);
    } else {
      if (typeof event.id !== 'string' || event.id.length > 32 || player.scoredIds.has(event.id)) return;
      player.scoredIds.add(event.id);

      player.state.combo++;
      player.bestCombo = Math.max(player.bestCombo, player.state.combo);
      let multiplier = 1;
      for (const t of GAME_CONFIG.scoring.comboThresholds) {
        if (player.state.combo >= t.count) multiplier = t.multiplier;
      }
      player.state.score += Math.round(SCORE_EVENT_POINTS[event.type] * multiplier);
      if (event.type === 'coin') player.state.coins++;
      if (event.type === 'obstacle-avoid' || event.type === 'perfect-jump' || event.type === 'perfect-duck') {
        player.obstaclesAvoided++;
      }
    }

    this.io.to(room.id).emit('race:player-update', {
      id: socket.id, score: player.state.score, combo: player.state.combo, coins: player.state.coins,
    });
  }

  leaveRoom(socket: Socket): void {
    const room = this.getPlayerRoom(socket.id);
    if (!room) return;
    const player = room.players.get(socket.id);

    if (room.status === 'racing' && player) {
      room.departed.push({ ...this.toRanking(socket.id, player), disconnected: true });
    }
    room.players.delete(socket.id);
    this.playerRooms.delete(socket.id);
    socket.leave(room.id);
    socket.to(room.id).emit('room:player-left', socket.id);

    if (room.status === 'countdown') {
      if (room.countdownTimer) clearInterval(room.countdownTimer);
      room.countdownTimer = null;
      room.status = 'waiting';
      for (const p of room.players.values()) p.ready = false;
    }
    if (room.hostId === socket.id) {
      const next = room.players.keys().next();
      if (!next.done) room.hostId = next.value;
    }
    if (room.players.size === 0) this.destroyRoom(room);
  }

  handleDisconnect(socket: Socket): void {
    this.leaveRoom(socket);
  }

  private destroyRoom(room: Room) {
    if (room.raceTimer) clearInterval(room.raceTimer);
    if (room.countdownTimer) clearInterval(room.countdownTimer);
    for (const id of room.players.keys()) this.playerRooms.delete(id);
    this.rooms.delete(room.id);
  }

  private cleanupStaleRooms() {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      if (room.status !== 'racing' && now - room.lastActivity > STALE_ROOM_MS) {
        this.io.to(room.id).emit('error', 'Room closed due to inactivity');
        this.destroyRoom(room);
      }
    }
  }

  private newRoomPlayer(socket: Socket, name: string, character: string): RoomPlayer {
    return {
      socket, name, character, ready: false,
      state: newPlayerState(socket.id, name, character),
      distance: 0, bestCombo: 0, obstaclesAvoided: 0,
      scoredIds: new Set(), recentEvents: [], lastCollision: 0,
    };
  }

  private toRanking(id: string, p: RoomPlayer): Ranking {
    return {
      playerId: id, name: p.name, score: p.state.score, coins: p.state.coins,
      obstaclesAvoided: p.obstaclesAvoided, bestCombo: p.bestCombo,
      levelsCompleted: GAME_CONFIG.levels.length,
    };
  }

  private playerList(room: Room) {
    return Array.from(room.players.entries()).map(([id, p]) => ({
      id, name: p.name, character: p.character, ready: p.ready,
    }));
  }

  private findRoomByCode(code: string): Room | undefined {
    const upper = code.toUpperCase();
    for (const room of this.rooms.values()) if (room.code === upper) return room;
    return undefined;
  }

  private getPlayerRoom(playerId: string): Room | undefined {
    const roomId = this.playerRooms.get(playerId);
    return roomId ? this.rooms.get(roomId) : undefined;
  }

  private addToLeaderboard(name: string, score: number): void {
    this.leaderboard.push({ name, score, date: new Date().toISOString() });
    this.leaderboard.sort((a, b) => b.score - a.score);
    if (this.leaderboard.length > 100) this.leaderboard = this.leaderboard.slice(0, 100);
  }
}
