import { create } from 'zustand';
import { GAME_CONFIG, RACE_MODES, getLevelTimings } from '@escapesquid/shared';
import type { RaceMode, RaceResults, LeaderboardEntry, PedalStatus } from '@escapesquid/shared';

export type Screen = 'menu' | 'how-to-play' | 'calibration' | 'game' | 'results' | 'multiplayer-lobby' | 'leaderboard' | 'settings' | 'destination-select' | 'ride-setup' | 'cycling' | 'cycling-results' | 'passport';
export type GameMode = 'running' | 'cycling';
export type InputMode = 'keyboard' | 'camera' | 'touch';
export type CharacterType = 'female' | 'male';

interface ScorePopup {
  id: number;
  text: string;
  x: number;
  y: number;
}

interface GameState {
  screen: Screen;
  inputMode: InputMode;
  character: CharacterType;
  playerName: string;

  // Race state
  raceMode: RaceMode;
  raceDuration: number;
  isRacing: boolean;
  isPaused: boolean;
  timeRemaining: number;
  currentLevel: number;
  currentLevelName: string;
  speed: number;
  distance: number;

  // Player state
  lane: number;
  targetLane: number;
  isJumping: boolean;
  isSliding: boolean;
  jumpProgress: number;
  jumpStartTime: number;
  playerY: number;
  isInvincible: boolean;

  // Scoring
  score: number;
  combo: number;
  bestCombo: number;
  coins: number;
  obstaclesAvoided: number;
  comboMultiplier: number;
  scorePopups: ScorePopup[];

  // Audio
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  isMuted: boolean;

  // Multiplayer
  isMultiplayer: boolean;
  roomCode: string;
  opponentName: string;
  opponentScore: number;
  opponentLane: number;
  opponentIsJumping: boolean;
  opponentIsSliding: boolean;
  opponentDistance: number;
  opponentConnected: boolean;
  opponentCharacter: CharacterType;
  mpCountdown: number;
  courseSeed: number;
  /** performance.now() timestamp at which the race clock starts (after the pre-race countdown). */
  raceStartAt: number;

  // Results
  raceResults: RaceResults | null;
  personalBest: number;

  // Leaderboard
  leaderboard: LeaderboardEntry[];

  // Game mode
  gameMode: GameMode;

  // Cycling state
  cyclingSpeed: number;
  cyclingCadence: number;
  cyclingDistance: number;
  cyclingTargetCadence: number;
  cyclingCheckpoints: number;
  cyclingMaxSpeed: number;
  cyclingZoneTime: number;
  cyclingCadenceIntegral: number;
  cyclingElapsed: number;
  cyclingBestDistance: number;
  pedalStatus: PedalStatus | 'no-rider';

  // Motion tracking
  motionSensitivity: number;
  trackingConfidence: number;
  trackingLost: boolean;

  // Settings
  cameraEnabled: boolean;
  reducedMotion: boolean;
  graphicsQuality: 'low' | 'medium' | 'high';
  showWebcamPreview: boolean;
  fullscreen: boolean;

  // Actions
  setScreen: (screen: Screen) => void;
  setInputMode: (mode: InputMode) => void;
  setRaceMode: (mode: RaceMode) => void;
  setCharacter: (c: CharacterType) => void;
  setPlayerName: (name: string) => void;
  startRace: () => void;
  endRace: () => void;
  updateTime: (dt: number) => void;
  setLane: (lane: number) => void;
  jump: () => void;
  slide: () => void;
  addScore: (type: string, points: number, eventId?: string) => void;
  collision: () => void;
  setMuted: (m: boolean) => void;
  setVolume: (type: 'master' | 'music' | 'sfx', v: number) => void;
  setRaceResults: (r: RaceResults | null) => void;
  setLeaderboard: (l: LeaderboardEntry[]) => void;
  toggleFullscreen: () => void;
  setGraphicsQuality: (q: 'low' | 'medium' | 'high') => void;
  setShowWebcamPreview: (show: boolean) => void;
  setReducedMotion: (r: boolean) => void;
  setCameraEnabled: (enabled: boolean) => void;
  setMultiplayer: (mp: boolean) => void;
  setRoomCode: (code: string) => void;
  updateOpponent: (data: Partial<{name: string; score: number; lane: number; isJumping: boolean; isSliding: boolean; distance: number; connected: boolean; character: CharacterType}>) => void;
  setPaused: (p: boolean) => void;
  setGameMode: (mode: GameMode) => void;
  startCycling: () => void;
  updateCycling: (dt: number) => void;
  setCyclingCadence: (delta: number) => void;
  setRideReading: (status: PedalStatus | 'no-rider', rpm: number) => void;
  cyclingBrake: () => void;
  reset: () => void;
}

let popupIdCounter = 0;

export type ScoreEventListener = (type: string, eventId?: string) => void;
const scoreEventListeners = new Set<ScoreEventListener>();
export function onScoreEvent(cb: ScoreEventListener) {
  scoreEventListeners.add(cb);
  return () => { scoreEventListeners.delete(cb); };
}
const emitScoreEvent = (type: string, eventId?: string) => scoreEventListeners.forEach((cb) => cb(type, eventId));

export const useGameStore = create<GameState>((set, get) => ({
  screen: 'menu',
  inputMode: 'keyboard',
  character: 'female',
  playerName: '',

  raceMode: RACE_MODES[0],
  raceDuration: RACE_MODES[0].duration,
  isRacing: false,
  isPaused: false,
  timeRemaining: RACE_MODES[0].duration,
  currentLevel: 0,
  currentLevelName: 'Marina Bay',
  speed: GAME_CONFIG.player.baseSpeed,
  distance: 0,

  lane: 1,
  targetLane: 1,
  isJumping: false,
  isSliding: false,
  jumpProgress: 0,
  jumpStartTime: 0,
  playerY: 0,
  isInvincible: false,

  score: 0,
  combo: 0,
  bestCombo: 0,
  coins: 0,
  obstaclesAvoided: 0,
  comboMultiplier: 1,
  scorePopups: [],

  masterVolume: 0.7,
  musicVolume: 0.5,
  sfxVolume: 0.7,
  isMuted: false,

  isMultiplayer: false,
  roomCode: '',
  opponentName: '',
  opponentScore: 0,
  opponentLane: 1,
  opponentIsJumping: false,
  opponentIsSliding: false,
  opponentDistance: 0,
  opponentConnected: false,
  opponentCharacter: 'male',
  mpCountdown: 0,
  courseSeed: 0,
  raceStartAt: 0,

  raceResults: null,
  personalBest: (() => { try { return parseInt(localStorage.getItem('escapesquid_pb') || '0', 10); } catch { return 0; } })(),

  leaderboard: [],

  gameMode: 'running',

  cyclingSpeed: 0,
  cyclingCadence: 0,
  cyclingDistance: 0,
  cyclingTargetCadence: 70,
  cyclingCheckpoints: 0,
  cyclingMaxSpeed: 0,
  cyclingZoneTime: 0,
  cyclingCadenceIntegral: 0,
  cyclingElapsed: 0,
  cyclingBestDistance: (() => { try { return parseFloat(localStorage.getItem('escapesquid_ride_best_km') || '0'); } catch { return 0; } })(),

  pedalStatus: 'warming-up',

  motionSensitivity: 1,
  trackingConfidence: 0,
  trackingLost: false,

  cameraEnabled: false,
  reducedMotion: false,
  graphicsQuality: 'high',
  showWebcamPreview: true,
  fullscreen: false,

  setScreen: (screen) => set({ screen }),
  setInputMode: (inputMode) => set({ inputMode }),
  setRaceMode: (mode) => set({ raceMode: mode, raceDuration: mode.duration }),
  setCharacter: (character) => set({ character }),
  setPlayerName: (playerName) => set({ playerName }),

  startRace: () => set((state) => ({
    isRacing: true,
    isPaused: false,
    gameMode: 'running',
    courseSeed: state.isMultiplayer ? state.courseSeed : Math.floor(Math.random() * 1_000_000),
    raceStartAt: performance.now() + (state.isMultiplayer ? 0 : 3000),
    opponentDistance: 0,
    timeRemaining: state.raceDuration,
    currentLevel: 0,
    currentLevelName: GAME_CONFIG.levels[0].name,
    speed: GAME_CONFIG.levels[0].speed,
    distance: 0,
    lane: 1,
    targetLane: 1,
    isJumping: false,
    isSliding: false,
    jumpProgress: 0,
    jumpStartTime: 0,
    playerY: 0,
    isInvincible: false,
    score: 0,
    combo: 0,
    bestCombo: 0,
    coins: 0,
    obstaclesAvoided: 0,
    comboMultiplier: 1,
    scorePopups: [],
    raceResults: null,
    screen: 'game',
  })),

  endRace: () => {
    const state = get();
    if (state.gameMode === 'cycling') {
      set({ isRacing: false });
      return;
    }
    if (state.score > state.personalBest) {
      localStorage.setItem('escapesquid_pb', String(state.score));
    }
    set({
      isRacing: false,
      personalBest: Math.max(state.score, state.personalBest),
    });
  },

  updateTime: (dt) => {
    const state = get();
    if (!state.isRacing || state.isPaused || performance.now() < state.raceStartAt) return;

    const now = performance.now();
    if (state.isJumping && now - state.jumpStartTime >= GAME_CONFIG.player.jumpDuration * 1000) {
      set({ isJumping: false, jumpProgress: 0, playerY: 0 });
    }
    if (state.isSliding && now - state.jumpStartTime >= GAME_CONFIG.player.slideDuration * 1000) {
      set({ isSliding: false });
    }

    const newTime = Math.max(0, state.timeRemaining - dt);
    const elapsed = state.raceDuration - newTime;

    const levels = getLevelTimings(state.raceDuration);
    let levelIdx = 0;
    for (let i = levels.length - 1; i >= 0; i--) {
      if (elapsed >= levels[i].startTime) {
        levelIdx = i;
        break;
      }
    }

    const level = levels[levelIdx];

    set({
      timeRemaining: newTime,
      currentLevel: levelIdx,
      currentLevelName: level.name,
      speed: level.speed,
      distance: state.distance + state.speed * dt,
    });

    // In multiplayer the server owns the clock and announces the finish.
    if (newTime <= 0 && !state.isMultiplayer) {
      get().addScore('race-complete', GAME_CONFIG.scoring.raceComplete);
      get().endRace();
      set({ screen: 'results' });
    }
  },

  setLane: (lane) => {
    const clamped = Math.max(0, Math.min(2, lane));
    set({ lane: clamped, targetLane: clamped });
  },

  jump: () => {
    const state = get();
    if (state.isJumping || state.isSliding) return;
    set({ isJumping: true, jumpProgress: 0, jumpStartTime: performance.now() });
  },

  slide: () => {
    const state = get();
    if (state.isJumping || state.isSliding) return;
    set({ isSliding: true, jumpStartTime: performance.now() });
  },

  addScore: (type, points, eventId) => {
    const state = get();
    emitScoreEvent(type, eventId);
    const newCombo = state.combo + 1;
    let multiplier = 1;
    for (const threshold of GAME_CONFIG.scoring.comboThresholds) {
      if (newCombo >= threshold.count) multiplier = threshold.multiplier;
    }

    const finalPoints = Math.round(points * multiplier);
    const id = ++popupIdCounter;
    let text = `+${finalPoints}`;
    if (type === 'perfect-jump') text = `PERFECT JUMP! +${finalPoints}`;
    if (type === 'perfect-duck') text = `PERFECT DUCK! +${finalPoints}`;
    if (type === 'checkpoint') text = `CHECKPOINT! +${finalPoints}`;
    if (type === 'destination-token') text = `LANDMARK! +${finalPoints}`;
    if (type === 'race-complete') text = `FINISH! +${finalPoints}`;
    if (type === 'golden-orchid') text = `ORCHID! +${finalPoints}`;
    if (multiplier > 1) text += ` ${multiplier}x`;

    const popup: ScorePopup = { id, text, x: 0.5, y: 0.4 };

    set({
      score: state.score + finalPoints,
      combo: newCombo,
      bestCombo: Math.max(state.bestCombo, newCombo),
      comboMultiplier: multiplier,
      coins: type === 'coin' ? state.coins + 1 : state.coins,
      obstaclesAvoided: (type === 'obstacle-avoid' || type === 'perfect-jump' || type === 'perfect-duck') ? state.obstaclesAvoided + 1 : state.obstaclesAvoided,
      scorePopups: [...state.scorePopups.slice(-4), popup],
    });

    setTimeout(() => {
      set((s) => ({ scorePopups: s.scorePopups.filter((p) => p.id !== id) }));
    }, 1200);
  },

  collision: () => {
    const state = get();
    if (state.isInvincible) return;
    emitScoreEvent('collision');

    set({
      combo: 0,
      comboMultiplier: 1,
      score: Math.max(0, state.score + GAME_CONFIG.scoring.collision),
      isInvincible: true,
    });

    setTimeout(() => set({ isInvincible: false }), GAME_CONFIG.player.invincibilityDuration * 1000);
  },

  setMuted: (isMuted) => set({ isMuted }),
  setVolume: (type, v) => {
    if (type === 'master') set({ masterVolume: v });
    else if (type === 'music') set({ musicVolume: v });
    else set({ sfxVolume: v });
  },

  setRaceResults: (raceResults) => set({ raceResults }),
  setLeaderboard: (leaderboard) => set({ leaderboard }),

  toggleFullscreen: () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
      set({ fullscreen: false });
    } else {
      document.documentElement.requestFullscreen();
      set({ fullscreen: true });
    }
  },

  setGraphicsQuality: (graphicsQuality) => set({ graphicsQuality }),
  setShowWebcamPreview: (showWebcamPreview) => set({ showWebcamPreview }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setCameraEnabled: (cameraEnabled) => set({ cameraEnabled }),
  setMultiplayer: (isMultiplayer) => set({ isMultiplayer }),
  setRoomCode: (roomCode) => set({ roomCode }),
  updateOpponent: (data) => set((s) => ({
    opponentName: data.name ?? s.opponentName,
    opponentScore: data.score ?? s.opponentScore,
    opponentLane: data.lane ?? s.opponentLane,
    opponentIsJumping: data.isJumping ?? s.opponentIsJumping,
    opponentIsSliding: data.isSliding ?? s.opponentIsSliding,
    opponentDistance: data.distance ?? s.opponentDistance,
    opponentConnected: data.connected ?? s.opponentConnected,
    opponentCharacter: data.character ?? s.opponentCharacter,
  })),
  setPaused: (isPaused) => set({ isPaused }),

  setGameMode: (gameMode) => set({ gameMode }),

  startCycling: () => set((state) => ({
    isRacing: true,
    isPaused: false,
    gameMode: 'cycling',
    raceStartAt: performance.now() + 3000,
    timeRemaining: state.raceDuration,
    currentLevel: 0,
    currentLevelName: 'Waterfront Start',
    speed: 0,
    distance: 0,
    lane: 1,
    targetLane: 1,
    isJumping: false,
    isSliding: false,
    jumpProgress: 0,
    jumpStartTime: 0,
    playerY: 0,
    isInvincible: false,
    score: 0,
    combo: 0,
    bestCombo: 0,
    coins: 0,
    obstaclesAvoided: 0,
    comboMultiplier: 1,
    scorePopups: [],
    raceResults: null,
    cyclingSpeed: 0,
    cyclingCadence: 0,
    cyclingDistance: 0,
    cyclingTargetCadence: 70,
    cyclingCheckpoints: 0,
    cyclingMaxSpeed: 0,
    cyclingZoneTime: 0,
    cyclingCadenceIntegral: 0,
    cyclingElapsed: 0,
    screen: 'cycling',
  })),

  updateCycling: (dt) => {
    const state = get();
    if (!state.isRacing || state.isPaused || performance.now() < state.raceStartAt) return;

    const cfg = GAME_CONFIG.cycling;
    // Momentum model: cadence sets a target speed; actual speed eases toward it,
    // with rolling resistance pulling it down when the rider stops pedaling.
    const targetSpeed = Math.min(cfg.maxSpeed, state.cyclingCadence * cfg.accelerationRate);
    const easing = targetSpeed > state.cyclingSpeed ? 0.8 : 0.35;
    let newSpeed = state.cyclingSpeed + (targetSpeed - state.cyclingSpeed) * Math.min(1, dt * easing);
    newSpeed -= cfg.resistance * dt;
    const clampedSpeed = Math.max(0, Math.min(cfg.maxSpeed, newSpeed));
    const distIncrementKm = (clampedSpeed / 3600) * dt;

    // Simulated pedalling fades when the key is released; the camera reports its own stops.
    const decay = state.inputMode === 'camera' ? 0 : cfg.cadenceDecay;
    const newCadence = Math.max(0, state.cyclingCadence - decay * dt);
    const newDist = state.cyclingDistance + distIncrementKm;
    const newTime = Math.max(0, state.timeRemaining - dt);

    const newCheckpoints = Math.floor(newDist / cfg.checkpointInterval);
    if (newCheckpoints > state.cyclingCheckpoints) {
      state.addScore('checkpoint', GAME_CONFIG.scoring.levelComplete);
    }

    const inZone = state.cyclingCadence >= 60 && state.cyclingCadence <= 90;
    let zoneTime = inZone ? state.cyclingZoneTime + dt : 0;
    if (zoneTime >= 5) {
      zoneTime -= 5;
      state.addScore('cadence-zone', 50);
    }

    const levels = getLevelTimings(state.raceDuration);
    const elapsed = state.raceDuration - newTime;
    let levelIdx = 0;
    for (let i = levels.length - 1; i >= 0; i--) {
      if (elapsed >= levels[i].startTime) { levelIdx = i; break; }
    }

    set({
      cyclingSpeed: clampedSpeed,
      cyclingCadence: newCadence,
      cyclingDistance: newDist,
      cyclingCheckpoints: newCheckpoints,
      cyclingMaxSpeed: Math.max(state.cyclingMaxSpeed, clampedSpeed),
      cyclingZoneTime: zoneTime,
      cyclingCadenceIntegral: state.cyclingCadenceIntegral + state.cyclingCadence * dt,
      cyclingElapsed: state.cyclingElapsed + dt,
      distance: state.distance + (clampedSpeed / 3.6) * dt,
      timeRemaining: newTime,
      currentLevel: levelIdx,
      currentLevelName: levels[levelIdx].name,
      speed: clampedSpeed / 3.6,
    });

    if (newTime <= 0) {
      get().addScore('race-complete', GAME_CONFIG.scoring.raceComplete);
      const best = Math.max(get().cyclingBestDistance, newDist);
      try { localStorage.setItem('escapesquid_ride_best_km', String(best)); } catch {}
      try { localStorage.setItem('escapesquid_passport_singapore_ride', 'true'); } catch {}
      try { localStorage.setItem('escapesquid_voucher_brompton', 'true'); } catch {}
      set({ cyclingBestDistance: best });
      get().endRace();
      set({ screen: 'cycling-results' });
    }
  },

  setCyclingCadence: (delta) => {
    const state = get();
    set({ cyclingCadence: Math.max(0, Math.min(120, state.cyclingCadence + delta)) });
  },

  setRideReading: (pedalStatus, rpm) => set({ pedalStatus, cyclingCadence: rpm }),

  cyclingBrake: () => {
    const state = get();
    set({
      cyclingSpeed: Math.max(0, state.cyclingSpeed * 0.85),
      cyclingCadence: Math.max(0, state.cyclingCadence * 0.7),
    });
  },

  reset: () => set((state) => ({
    isRacing: false,
    isPaused: false,
    timeRemaining: state.raceDuration,
    currentLevel: 0,
    currentLevelName: 'Marina Bay',
    speed: GAME_CONFIG.player.baseSpeed,
    distance: 0,
    lane: 1,
    targetLane: 1,
    isJumping: false,
    isSliding: false,
    jumpProgress: 0,
    jumpStartTime: 0,
    playerY: 0,
    isInvincible: false,
    score: 0,
    combo: 0,
    bestCombo: 0,
    coins: 0,
    obstaclesAvoided: 0,
    comboMultiplier: 1,
    scorePopups: [],
    raceResults: null,
    screen: 'menu',
    isMultiplayer: false,
  })),
}));

