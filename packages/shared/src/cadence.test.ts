import { describe, expect, it } from 'vitest';
import { readPedalling, type UpperBodySample } from './cadence.js';

interface Motion {
  rpm?: number;
  /** Peak movement in shoulder widths. */
  rock?: number;
  /** Extra left/right difference at the leg-push rate, as seen in real recordings. */
  rockLeak?: number;
  sway?: number;
  bob?: number;
  head?: number;
  headHz?: number;
  noise?: number;
  seconds?: number;
  fps?: number;
  stopAt?: number;
}

const SHOULDER_WIDTH = 220;

function ride({ rpm = 0, rock = 0, rockLeak = 0, sway = 0, bob = 0, head = 0, headHz = 1.3, noise = 0.0015, seconds = 6, fps = 20, stopAt = Infinity }: Motion) {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const jitter = () => random() * 2 * noise * SHOULDER_WIDTH;
  const samples: UpperBodySample[] = [];
  for (let i = 0; i <= seconds * fps; i++) {
    const t = i / fps + random() * 0.01;
    const turn = t < stopAt ? (rpm / 60) * t * Math.PI * 2 : 0;
    const r = Math.sin(turn) * (rock / 2) * SHOULDER_WIDTH + Math.sin(turn * 2) * (rockLeak / 2) * SHOULDER_WIDTH;
    const s = Math.sin(turn) * sway * SHOULDER_WIDTH;
    const b = Math.sin(turn * 2) * bob * SHOULDER_WIDTH;
    const h = Math.sin(t * headHz * Math.PI * 2) * head * SHOULDER_WIDTH;
    samples.push({
      t,
      leftShoulder: { x: 430 + s + jitter(), y: 340 + b + r + jitter() },
      rightShoulder: { x: 210 + s + jitter(), y: 340 + b - r + jitter() },
      nose: { x: 320 + s + jitter(), y: 200 + b + h + jitter() },
    });
  }
  return samples;
}

describe('readPedalling', () => {
  it.each([45, 60, 75, 90, 110])('estimates %i RPM within 4 RPM from shoulder rock', (rpm) => {
    const r = readPedalling(ride({ rpm, rock: 0.05, bob: 0.01 }));
    expect(r.status).toBe('pedalling');
    expect(Math.abs(r.rpm - rpm)).toBeLessThanOrEqual(4);
  });

  it.each([50, 70, 95])('estimates %i RPM when the shoulders only bob', (rpm) => {
    const r = readPedalling(ride({ rpm, bob: 0.03 }));
    expect(r.status).toBe('pedalling');
    expect(Math.abs(r.rpm - rpm)).toBeLessThanOrEqual(4);
  });

  it.each([50, 75, 95])('does not count each leg push as a turn at %i RPM', (rpm) => {
    const r = readPedalling(ride({ rpm, rock: 0.004, rockLeak: 0.02, sway: 0.027, bob: 0.018 }));
    expect(r.status).toBe('pedalling');
    expect(Math.abs(r.rpm - rpm)).toBeLessThanOrEqual(4);
  });

  it.each([[80, 12], [80, 6.5], [55, 6.5]])('works on a slow phone: %i RPM at %f frames per second', (rpm, fps) => {
    const r = readPedalling(ride({ rpm, rock: 0.05, fps }));
    expect(r.status).toBe('pedalling');
    expect(Math.abs(r.rpm - rpm)).toBeLessThanOrEqual(5);
  });

  it('rejects a rider who moves only the head', () => {
    const r = readPedalling(ride({ head: 0.2 }));
    expect(r.status).toBe('head-only');
    expect(r.rpm).toBe(0);
  });

  it('rejects vigorous head movement that shakes the shoulders slightly', () => {
    expect(readPedalling(ride({ rpm: 78, rock: 0.03, head: 0.25 })).status).toBe('head-only');
  });

  it('still counts pedalling with a natural head nod', () => {
    expect(readPedalling(ride({ rpm: 78, rock: 0.05, head: 0.03 })).status).toBe('pedalling');
  });

  it('rejects jumping up and down in front of the camera', () => {
    expect(readPedalling(ride({ rpm: 60, bob: 0.5 })).status).toBe('bouncing');
  });

  it('reports a rider sitting still, including landmark jitter', () => {
    expect(readPedalling(ride({ noise: 0.004 })).status).toBe('still');
  });

  it('notices within two seconds that pedalling stopped', () => {
    expect(readPedalling(ride({ rpm: 75, rock: 0.05, stopAt: 4 })).status).toBe('still');
  });

  it('rejects movement without a steady rhythm', () => {
    const samples = ride({}).map((s, i) => {
      const wander = Math.sin(i * 0.31 + Math.sin(i * 0.17) * 4) * Math.cos(i * i * 0.013) * 10;
      return { ...s, leftShoulder: { x: s.leftShoulder.x, y: s.leftShoulder.y + wander } };
    });
    expect(readPedalling(samples).rpm).toBe(0);
  });

  it('waits for enough movement before giving a reading', () => {
    expect(readPedalling(ride({ rpm: 80, rock: 0.05, seconds: 2 })).status).toBe('warming-up');
  });
});
