import { halve, patchShift } from '@escapesquid/shared';
import type { GrayImage } from '@escapesquid/shared';

interface Point { x: number; y: number }
interface UpperBody { nose: Point; leftShoulder: Point; rightShoulder: Point }

const WIDTH = 320;
/** Below this, a background patch is a plain surface that cannot show camera movement. */
const MIN_TEXTURE = 4;
const median = (v: number[]) => (v.length ? [...v].sort((p, q) => p - q)[v.length >> 1] : 0);
const PARTS = ['nose', 'leftShoulder', 'rightShoulder'] as const;

/**
 * Pose landmarks jitter by about as much as shoulders move while pedalling, so they are used only to
 * locate the body. Movement itself is measured from the image, relative to the background so that
 * shaking the camera does not register.
 */
export class BodyMotionTracker {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
  private previous: [GrayImage, GrayImage] | null = null;
  private anchor: UpperBody | null = null;
  private moved: UpperBody | null = null;

  reset() {
    this.previous = this.anchor = this.moved = null;
  }

  /** Takes landmarks as 0–1 of the frame; returns de-jittered positions in tracker pixels. */
  update(video: HTMLVideoElement, body: UpperBody): UpperBody {
    const height = Math.round((WIDTH * video.videoHeight) / video.videoWidth);
    if (this.canvas.width !== WIDTH || this.canvas.height !== height) {
      this.canvas.width = WIDTH;
      this.canvas.height = height;
      this.reset();
    }
    this.ctx.drawImage(video, 0, 0, WIDTH, height);
    const rgba = this.ctx.getImageData(0, 0, WIDTH, height).data;
    const data = new Float32Array(WIDTH * height);
    for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.59 + rgba[i * 4 + 2] * 0.11;
    const image: GrayImage = { width: WIDTH, height, data };
    const frame: [GrayImage, GrayImage] = [image, halve(image)];

    const pixels = (p: Point) => ({ x: p.x * WIDTH, y: p.y * height });
    if (!this.previous || !this.anchor || !this.moved) {
      this.anchor = { nose: pixels(body.nose), leftShoulder: pixels(body.leftShoulder), rightShoulder: pixels(body.rightShoulder) };
      this.moved = structuredClone(this.anchor);
      this.previous = frame;
      return structuredClone(this.moved);
    }

    const { anchor, moved, previous } = this;
    for (const part of PARTS) {
      const target = pixels(body[part]);
      anchor[part].x += (target.x - anchor[part].x) * 0.1;
      anchor[part].y += (target.y - anchor[part].y) * 0.1;
    }
    const shoulderWidth = Math.abs(anchor.leftShoulder.x - anchor.rightShoulder.x);
    const radius = Math.max(8, shoulderWidth * 0.18);
    const bodyX = (anchor.leftShoulder.x + anchor.rightShoulder.x) / 2;
    const background = [0.07, 0.2, 0.8, 0.93]
      .map((f) => f * WIDTH)
      .filter((x) => Math.abs(x - bodyX) > shoulderWidth * 0.8)
      .flatMap((x) => [0.12, 0.32].map((f) => patchShift(previous, frame, x, f * height, WIDTH * 0.055)))
      .filter((s) => s.texture > MIN_TEXTURE);
    const camera = { dx: median(background.map((s) => s.dx)), dy: median(background.map((s) => s.dy)) };
    for (const part of PARTS) {
      // Shoulder patches sit just below the joint, on the body rather than the wall behind it.
      const drop = part === 'nose' ? 0 : shoulderWidth * 0.12;
      const shift = patchShift(previous, frame, anchor[part].x, anchor[part].y + drop, radius);
      moved[part].x += shift.dx - camera.dx;
      moved[part].y += shift.dy - camera.dy;
    }
    this.previous = frame;
    return structuredClone(moved);
  }
}
