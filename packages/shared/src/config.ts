export interface RaceMode {
  id: string;
  name: string;
  description: string;
  duration: number;
}

export const RACE_MODES: readonly RaceMode[] = [
  { id: 'marina-bay-challenge', name: 'Marina Bay Challenge', description: '5-minute race through Marina Bay', duration: 300 },
  { id: 'quick-test', name: 'Quick Test', description: '60-second sprint (developer testing)', duration: 60 },
  { id: 'extended-challenge', name: 'Extended Challenge', description: '10-minute endurance race', duration: 600 },
] as const;

export const DEFAULT_RACE_MODE = RACE_MODES[0];

export function getLevelTimings(totalDuration: number) {
  const levelCount = 5;
  const perLevel = totalDuration / levelCount;
  return GAME_CONFIG.levels.map((level, i) => ({
    ...level,
    startTime: Math.round(perLevel * i),
    endTime: Math.round(perLevel * (i + 1)),
  }));
}

export const GAME_CONFIG = {
  raceDuration: DEFAULT_RACE_MODE.duration,
  lanes: {
    count: 3,
    width: 2.5,
    positions: [-2.5, 0, 2.5],
  },
  player: {
    baseSpeed: 6,
    sprintSpeed: 10,
    laneChangeSpeed: 8,
    jumpHeight: 2.2,
    jumpDuration: 0.6,
    slideDuration: 0.8,
    gravity: 20,
    collisionSlowdownDuration: 1.0,
    collisionSpeedMultiplier: 0.4,
    invincibilityDuration: 1.5,
  },
  camera: {
    height: 2.4,
    distance: 4.8,
    fov: 60,
    smoothing: 0.08,
    lookAhead: 3.0,
    sprintFovBoost: 5,
  },
  levels: [
    {
      id: 'waterfront-warmup',
      name: 'Waterfront Warm-Up',
      startTime: 0,
      endTime: 60,
      speed: 6,
      difficulty: 'easy',
      obstacleFrequency: 0.5,
    },
    {
      id: 'merlion-promenade',
      name: 'Merlion Promenade',
      startTime: 60,
      endTime: 120,
      speed: 7,
      difficulty: 'easy',
      obstacleFrequency: 0.65,
    },
    {
      id: 'artscience-challenge',
      name: 'ArtScience Challenge',
      startTime: 120,
      endTime: 180,
      speed: 8,
      difficulty: 'medium',
      obstacleFrequency: 0.8,
    },
    {
      id: 'skyline-sprint',
      name: 'Skyline Sprint',
      startTime: 180,
      endTime: 240,
      speed: 9,
      difficulty: 'medium',
      obstacleFrequency: 0.9,
    },
    {
      id: 'championship-finish',
      name: 'Championship Finish',
      startTime: 240,
      endTime: 300,
      speed: 10,
      difficulty: 'hard',
      obstacleFrequency: 1.0,
    },
  ],
  scoring: {
    coin: 10,
    obstacleAvoid: 25,
    perfectJump: 40,
    perfectDuck: 40,
    goldenOrchid: 100,
    destinationToken: 150,
    levelComplete: 200,
    raceComplete: 500,
    collision: -20,
    comboThresholds: [
      { count: 5, multiplier: 1.5 },
      { count: 10, multiplier: 2.0 },
      { count: 20, multiplier: 3.0 },
    ],
  },
  obstacles: {
    minSpacing: 8,
    maxPerRow: 2,
    warningDistance: 20,
    types: ['barrier', 'hurdle', 'overhead', 'roadblock'] as const,
  },
  multiplayer: {
    maxPlayersPerRoom: 2,
    countdownSeconds: 3,
    updateRate: 10,
    roomCodeLength: 6,
  },
  motion: {
    leanThreshold: 0.06,
    jumpThreshold: 0.12,
    squatThreshold: 0.10,
    smoothingFactor: 0.3,
    cooldownMs: 400,
    confidenceThreshold: 0.6,
  },
  cycling: {
    maxSpeed: 45,
    cadenceDecay: 8,
    accelerationRate: 0.4,
    brakeForce: 0.85,
    resistance: 0.15,
    checkpointInterval: 0.5,
  },
  colors: {
    deepNavy: '#071A35',
    turquoise: '#00E5D4',
    coralRed: '#FF615C',
    royalBlue: '#1769FF',
    gold: '#FFBD26',
    white: '#FFFFFF',
  },
  destinations: [
    {
      id: 'singapore',
      name: 'Singapore',
      subtitle: 'Marina Bay Waterfront',
      available: true,
      landmarks: ['Marina Bay Sands', 'Merlion Park', 'Gardens by the Bay', 'ArtScience Museum'],
      // Verified 2026-12-23: the City Ride page names Marina Barrage and Gardens by the Bay.
      bromptonUrl: 'https://www.bromptonexperiences.com/singapore-curated-rides/r0%3A-brompton-city-ride',
      bromptonFallbackUrl: 'https://www.bromptonexperiences.com/singapore-rides',
    },
    { id: 'asia', name: 'Asia', subtitle: 'Future concept', available: false, landmarks: [], bromptonUrl: '', bromptonFallbackUrl: '' },
    { id: 'australia', name: 'Australia', subtitle: 'Future concept', available: false, landmarks: [], bromptonUrl: '', bromptonFallbackUrl: '' },
    { id: 'canada', name: 'Canada', subtitle: 'Future concept', available: false, landmarks: [], bromptonUrl: '', bromptonFallbackUrl: '' },
    { id: 'europe', name: 'Europe', subtitle: 'Future concept', available: false, landmarks: [], bromptonUrl: '', bromptonFallbackUrl: '' },
    { id: 'new-zealand', name: 'New Zealand', subtitle: 'Future concept', available: false, landmarks: [], bromptonUrl: '', bromptonFallbackUrl: '' },
  ],
} as const;

export type ObstacleType = (typeof GAME_CONFIG.obstacles.types)[number];
export type LevelId = (typeof GAME_CONFIG.levels)[number]['id'];
export type Difficulty = 'easy' | 'medium' | 'hard';
