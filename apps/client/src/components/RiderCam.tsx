import { useEffect, useRef } from 'react';
import type { PedalStatus } from '@escapesquid/shared';
import { cameraManager } from '../motion/CameraManager';

export const PEDAL_MESSAGE: Record<PedalStatus | 'no-rider', string> = {
  'no-rider': 'Move so your head and shoulders are in view',
  'warming-up': 'Keep pedalling while we find your rhythm',
  still: 'Pedal to move',
  pedalling: 'Pedalling detected',
  'head-only': 'Moving your head does not count. Pedal to move',
  bouncing: 'Too much movement. Stay seated and pedal',
  irregular: 'Pedal at a steady pace',
};

const W = 320;
const H = 240;
const WAVE = 56;

/** Mirrored camera view with the tracked shoulder line and its movement over the last few seconds. */
export function RiderCam() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = canvasRef.current!.getContext('2d')!;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const video = cameraManager.getVideo();
      const { reading, shoulders } = cameraManager.ride;
      const color = reading.status === 'pedalling' ? '#00E5D4' : '#FFBD26';

      ctx.fillStyle = '#04101f';
      ctx.fillRect(0, 0, W, H + WAVE);
      if (video?.videoWidth) {
        const scale = Math.max(W / video.videoWidth, H / video.videoHeight);
        const w = video.videoWidth * scale, h = video.videoHeight * scale;
        const x = (W - w) / 2, y = (H - h) / 2;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.clip();
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, x, y, w, h);
        if (shoulders) {
          const [a, b] = shoulders.map((p) => ({ x: x + p.x * w, y: y + p.y * h }));
          ctx.strokeStyle = ctx.fillStyle = color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          for (const p of [a, b]) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      if (reading.trace.length > 1) {
        const peak = Math.max(0.03, ...reading.trace.map(Math.abs));
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        reading.trace.forEach((v, i) => {
          ctx.lineTo((i / (reading.trace.length - 1)) * W, H + WAVE / 2 - (v / peak) * (WAVE / 2 - 6));
        });
        ctx.stroke();
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas ref={canvasRef} width={W} height={H + WAVE} role="img" aria-label="Camera view with shoulder tracking"
      style={{ width: '100%', display: 'block', borderRadius: 6 }} />
  );
}
