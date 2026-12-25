import { describe, expect, it } from 'vitest';
import { bay, coast, PLACES } from '../world/path';
import { courseSpeed, FULL, LANE_WIDTH, QUICK, type Lane } from './course';
import { MAX_RPM, paceSpeed, paceState, RIDE_SECONDS, ridePoints } from './pace';

describe.each([['full', FULL, 2.8], ['quick', QUICK, 2.5]] as const)('%s run', (_, course, gap) => {
  const { obstacles, coins, seconds } = course;
  it('always leaves a way through: an open lane, or an obstacle that can be jumped or ducked', () => {
    for (const o of obstacles) expect(o.kind !== 'barrier' || o.lanes.length < 3, `at ${o.at}s`).toBe(true);
  });
  it('gives time between obstacles, and none in the first 15 seconds', () => {
    expect(obstacles[0].at).toBeGreaterThan(15);
    for (let i = 1; i < obstacles.length; i++) expect(obstacles[i].at - obstacles[i - 1].at, `before ${obstacles[i].at}s`).toBeGreaterThanOrEqual(gap);
  });
  it('never asks for two lane changes in one gap unless there is time for both', () => {
    let open: Lane[] = [-1, 0, 1], since = 0;
    for (const o of obstacles.filter((x) => x.kind === 'barrier')) {
      const next = ([-1, 0, 1] as Lane[]).filter((l) => !o.lanes.includes(l)), steps = Math.min(...open.flatMap((a) => next.map((b) => Math.abs(a - b))));
      expect(o.at - since, `at ${o.at}s`).toBeGreaterThan(steps * 1.2);
      open = next; since = o.at;
    }
  });
  it('never puts coins inside a barrier or bar', () => {
    for (const o of obstacles.filter((x) => x.kind !== 'hurdle')) {
      expect(coins.filter((c) => Math.abs(c.at - o.at) < 0.3 && o.lanes.includes(Math.round(c.x / LANE_WIDTH) as Lane)), `at ${o.at}s`).toEqual([]);
    }
  });
  it('always moves forward, and gets faster', () => {
    for (let t = 0; t < seconds; t += 0.1) expect(course.distance(t + 0.1)).toBeGreaterThan(course.distance(t));
    expect(courseSpeed(course, seconds - 5)).toBeGreaterThan(courseSpeed(course, 10) + 0.5);
  });
});

describe('routes', () => {
  it('fits the full run in one lap of the bay', () => { expect(FULL.distance(FULL.seconds)).toBeLessThan(bay.length - 40); });
  it('is long enough for the fastest possible ride', () => { expect(coast.length - PLACES.rideStart).toBeGreaterThan(paceSpeed(MAX_RPM) * RIDE_SECONDS + 40); });
});

describe('ride pace', () => {
  it.each([[0, 'Too slow'], [39, 'Too slow'], [40, 'Approaching target'], [59, 'Approaching target'], [60, 'In target zone'], [80, 'In target zone'], [81, 'Too fast'], [100, 'Too fast'], [101, 'Over target']])('%i RPM is "%s"', (rpm, label) => {
    expect(paceState(rpm).label).toBe(label);
    expect(paceState(rpm).inZone).toBe(label === 'In target zone');
  });
  it('scores ten points for each full second in the zone', () => {
    expect(ridePoints(72)).toBe(720);
    expect(ridePoints(0.99)).toBe(0);
  });
  it('never slows down as pace increases', () => {
    for (let r = 0; r < 120; r++) expect(paceSpeed(r + 1)).toBeGreaterThan(paceSpeed(r));
  });
});
