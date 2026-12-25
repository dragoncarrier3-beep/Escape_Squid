export interface GrayImage { width: number; height: number; data: Float32Array }

/** Averages 2x2 pixel blocks. */
export function halve(image: GrayImage): GrayImage {
  const width = image.width >> 1, height = image.height >> 1;
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * 2 * image.width + x * 2;
      data[y * width + x] = (image.data[i] + image.data[i + 1] + image.data[i + image.width] + image.data[i + image.width + 1]) / 4;
    }
  }
  return { width, height, data };
}

/** Lucas-Kanade: refines the shift (dx, dy) of the square patch around (cx, cy) between two frames. */
function refine(from: GrayImage, to: GrayImage, cx: number, cy: number, radius: number, dx: number, dy: number) {
  const { width: w, height: h } = from;
  const x0 = Math.max(1, Math.round(cx - radius)), x1 = Math.min(w - 2, Math.round(cx + radius));
  const y0 = Math.max(1, Math.round(cy - radius)), y1 = Math.min(h - 2, Math.round(cy + radius));
  const a = from.data, b = to.data;

  let texture = 0;
  for (let step = 0; step < 5; step++) {
    let xx = 0, xy = 0, yy = 0, ex = 0, ey = 0, n = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const u = x + dx, v = y + dy;
        const iu = Math.floor(u), iv = Math.floor(v);
        if (iu < 0 || iv < 0 || iu >= w - 1 || iv >= h - 1) continue;
        const i = y * w + x, j = iv * w + iu, fu = u - iu, fv = v - iv;
        const gx = (a[i + 1] - a[i - 1]) / 2, gy = (a[i + w] - a[i - w]) / 2;
        const value = (b[j] * (1 - fu) + b[j + 1] * fu) * (1 - fv) + (b[j + w] * (1 - fu) + b[j + w + 1] * fu) * fv;
        const diff = a[i] - value;
        xx += gx * gx; xy += gx * gy; yy += gy * gy;
        ex += gx * diff; ey += gy * diff;
        n++;
      }
    }
    texture = n > 0 ? Math.min(xx, yy) / n : 0;
    // The added weight keeps featureless patches (a plain wall) at zero shift instead of a random one.
    xx += n * 0.5; yy += n * 0.5;
    const det = xx * yy - xy * xy;
    if (n === 0 || det <= 0) break;
    const sx = (yy * ex - xy * ey) / det, sy = (xx * ey - xy * ex) / det;
    dx += sx; dy += sy;
    if (Math.abs(sx) + Math.abs(sy) < 0.01) break;
  }
  return { dx, dy, texture };
}

/**
 * How far the patch around (cx, cy) moved between two frames, in pixels, to sub-pixel precision.
 * `texture` is near zero where there is too little detail to measure.
 */
export function patchShift(from: [GrayImage, GrayImage], to: [GrayImage, GrayImage], cx: number, cy: number, radius: number) {
  const coarse = refine(from[1], to[1], cx / 2, cy / 2, radius / 2, 0, 0);
  const shift = refine(from[0], to[0], cx, cy, radius, coarse.dx * 2, coarse.dy * 2);
  return Math.hypot(shift.dx, shift.dy) > radius ? { dx: 0, dy: 0, texture: 0 } : shift;
}
