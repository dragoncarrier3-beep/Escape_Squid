import { describe, expect, it } from 'vitest';
import { halve, patchShift, type GrayImage } from './flow.js';

const frame = (dx: number, dy: number, plain = false): [GrayImage, GrayImage] => {
  const width = 160, height = 120;
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x - dx, v = y - dy;
      data[y * width + x] = plain ? 128 : 128 + 40 * Math.sin(u * 0.21) * Math.cos(v * 0.17) + 30 * Math.sin((u + v * 1.7) * 0.11);
    }
  }
  const image = { width, height, data };
  return [image, halve(image)];
};

describe('patchShift', () => {
  it.each([[0.2, -0.3], [1.4, 2.1], [-3, 4]])('measures a shift of (%f, %f) pixels', (dx, dy) => {
    const s = patchShift(frame(0, 0), frame(dx, dy), 80, 60, 20);
    expect(Math.abs(s.dx - dx)).toBeLessThan(0.15);
    expect(Math.abs(s.dy - dy)).toBeLessThan(0.15);
  });

  it('reports no movement for a plain surface', () => {
    const s = patchShift(frame(0, 0, true), frame(3, 3, true), 80, 60, 20);
    expect(Math.hypot(s.dx, s.dy)).toBe(0);
  });
});
