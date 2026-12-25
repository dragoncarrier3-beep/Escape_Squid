import { describe, it, expect } from 'vitest';
import { GAME_CONFIG, RACE_MODES, DEFAULT_RACE_MODE, getLevelTimings } from './config';

describe('GAME_CONFIG', () => {
  it('defines the five Marina Bay sections in route order', () => {
    expect(GAME_CONFIG.levels.map((l) => l.id)).toEqual([
      'waterfront-warmup', 'merlion-promenade', 'artscience-challenge', 'skyline-sprint', 'championship-finish',
    ]);
  });

  it('section speeds and obstacle frequency never decrease along the route', () => {
    const levels = GAME_CONFIG.levels;
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i].speed).toBeGreaterThanOrEqual(levels[i - 1].speed);
      expect(levels[i].obstacleFrequency).toBeGreaterThanOrEqual(levels[i - 1].obstacleFrequency);
    }
  });

  it('has 3 lanes with matching positions array', () => {
    expect(GAME_CONFIG.lanes.count).toBe(3);
    expect(GAME_CONFIG.lanes.positions).toHaveLength(GAME_CONFIG.lanes.count);
  });

  it('uses the agreed scoring values', () => {
    const s = GAME_CONFIG.scoring;
    expect([s.coin, s.obstacleAvoid, s.perfectJump, s.perfectDuck, s.goldenOrchid, s.destinationToken, s.levelComplete, s.collision, s.raceComplete])
      .toEqual([10, 25, 40, 40, 100, 150, 200, -20, 500]);
  });

  it('combo thresholds are in ascending order', () => {
    const thresholds = GAME_CONFIG.scoring.comboThresholds;
    for (let i = 1; i < thresholds.length; i++) {
      expect(thresholds[i].count).toBeGreaterThan(thresholds[i - 1].count);
      expect(thresholds[i].multiplier).toBeGreaterThan(thresholds[i - 1].multiplier);
    }
  });
});

describe('race modes', () => {
  it('defaults to the five-minute client-facing challenge', () => {
    expect(DEFAULT_RACE_MODE.duration).toBe(300);
    expect(GAME_CONFIG.raceDuration).toBe(300);
  });

  it('offers 1, 5 and 10 minute durations', () => {
    expect(RACE_MODES.map((m) => m.duration).sort((a, b) => a - b)).toEqual([60, 300, 600]);
  });

  it.each(RACE_MODES.map((m) => m.duration))('section timings are contiguous and cover a %is race', (duration) => {
    const timings = getLevelTimings(duration);
    expect(timings).toHaveLength(5);
    expect(timings[0].startTime).toBe(0);
    for (let i = 1; i < timings.length; i++) expect(timings[i].startTime).toBe(timings[i - 1].endTime);
    expect(timings[timings.length - 1].endTime).toBe(duration);
  });
});

describe('destinations', () => {
  it('only Singapore is playable and it links to the official Brompton Experiences site', () => {
    const playable = GAME_CONFIG.destinations.filter((d) => d.available);
    expect(playable.map((d) => d.id)).toEqual(['singapore']);
    expect(playable[0].bromptonUrl).toMatch(/^https:\/\/www\.bromptonexperiences\.com\//);
    expect(playable[0].bromptonFallbackUrl).toBe('https://www.bromptonexperiences.com/singapore-rides');
  });

  it('future regions carry no booking links', () => {
    for (const d of GAME_CONFIG.destinations.filter((x) => !x.available)) expect(d.bromptonUrl).toBe('');
  });
});
