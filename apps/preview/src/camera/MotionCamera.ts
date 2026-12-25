import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { readPedalling, type PedalReading, type UpperBodySample } from './cadence';
import { bodyView, GestureReader, HandsUp, upperBodySeen, type Gesture, type Landmark } from './gestures';

export type CameraState = 'off' | 'starting' | 'no-body' | 'partial' | 'hold-still' | 'ready' | 'lost';
export const CAMERA_MESSAGE: Record<CameraState, string> = {
  off: '', starting: 'Preparing camera…', 'no-body': 'Step into view', partial: 'Move back slightly',
  'hold-still': 'Hold still', ready: "You're ready!", lost: 'Step back into view',
};
/** The run reads the whole body; the ride reads the rhythm of the head and shoulders. */
export type CameraKind = 'run' | 'ride';
const LOST_AFTER_MS = 700;
/** About 20 readings a second: quick enough to feel direct, with time left to draw the game. */
const READ_EVERY_MS = 46;
const PACE_EVERY_MS = 200;

/** Webcam control. Frames are analysed on this device and never stored or sent. */
export class MotionCamera {
  state: CameraState = 'off';
  readonly gestures = new GestureReader();
  onGesture?: (g: Gesture) => void;
  onState?: (s: CameraState) => void;
  onPace?: (p: PedalReading) => void;
  /** Called while both hands are raised, and with `done` once they have been held up long enough. */
  onHands?: (progress: number, done: boolean) => void;
  kind: CameraKind = 'run';
  private hands = new HandsUp();
  private handsShown = 0;
  private samples: UpperBodySample[] = [];
  private lastPace = 0;
  private video = document.createElement('video');
  private stream: MediaStream | null = null;
  private model: PoseLandmarker | null = null;
  private body: Landmark[] | null = null;
  private lastFrame = -1;
  private lastSeen = 0;
  private raf = 0;
  /** Changes on every start and stop, so a slow start cannot reopen a camera that was already closed. */
  private session = 0;
  private views = new Set<HTMLCanvasElement>();

  private loading: Promise<PoseLandmarker> | null = null;
  private lastRead = 0;

  /** Fetches the tracking model early so the camera is useful as soon as it opens. Does not touch the camera. */
  preload() {
    this.loading ??= (async () => {
      const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      const base = `${import.meta.env.BASE_URL}mediapipe/`;
      const model = await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(`${base}wasm`), {
        baseOptions: { modelAssetPath: `${base}pose_landmarker_lite.task`, delegate: 'GPU' }, runningMode: 'VIDEO', numPoses: 1,
      });
      // The first reading compiles the model, so spend it on a blank picture.
      const blank = document.createElement('canvas');
      blank.width = 64; blank.height = 48; blank.getContext('2d')!.fillRect(0, 0, 64, 48);
      model.detectForVideo(blank, performance.now());
      return model;
    })().catch((e) => { this.loading = null; throw e; });
    return this.loading;
  }

  get active() { return this.stream !== null; }

  async start(kind: CameraKind) {
    this.kind = kind;
    const session = ++this.session;
    this.set('starting');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    if (session !== this.session) { stream.getTracks().forEach((t) => t.stop()); return; }
    this.stream = stream;
    stream.getVideoTracks()[0].addEventListener('ended', () => { if (this.stream === stream) this.set('lost'); });
    this.video.muted = this.video.playsInline = true;
    this.video.srcObject = stream;
    await this.video.play();
    this.model = await this.preload();
    if (session !== this.session) return;
    this.recalibrate();
    this.lastSeen = performance.now();
    this.set('no-body');
    this.loop();
  }

  stop() {
    this.session++;
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.body = null;
    this.recalibrate();
    this.set('off');
  }

  recalibrate() { this.gestures.reset(); this.hands.reset(); this.samples = []; }

  /** Draws the mirrored preview into a canvas until the returned function is called. */
  show(canvas: HTMLCanvasElement) {
    canvas.width = 480; canvas.height = 360;
    this.views.add(canvas);
    return () => this.views.delete(canvas);
  }

  private set(state: CameraState) {
    if (state === this.state) return;
    this.state = state;
    this.onState?.(state);
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (this.model && this.video.readyState >= 2 && this.video.currentTime !== this.lastFrame && performance.now() - this.lastRead > READ_EVERY_MS) {
      this.lastFrame = this.video.currentTime;
      const now = this.lastRead = performance.now();
      this.body = this.model.detectForVideo(this.video, now).landmarks[0] ?? null;
      this.read(now);
    }
    for (const canvas of this.views) this.draw(canvas);
  };

  private read(now: number) {
    const raised = this.hands.read(this.body, now);
    if (raised || this.hands.progress !== this.handsShown) { this.handsShown = this.hands.progress; this.onHands?.(this.hands.progress, raised); }
    if (this.kind === 'ride') return this.readRide(now);
    const view = bodyView(this.body);
    if (view === 'full') {
      this.lastSeen = now;
      const found = this.gestures.read(this.body!, this.video.videoWidth / this.video.videoHeight, now);
      this.set(this.gestures.ready ? 'ready' : 'hold-still');
      found.forEach((g) => this.onGesture?.(g));
    } else if (this.gestures.ready) {
      if (now - this.lastSeen > LOST_AFTER_MS) this.set('lost');
    } else {
      this.gestures.reset();
      this.set(view === 'partial' ? 'partial' : 'no-body');
    }
  }

  private readRide(now: number) {
    const b = this.body;
    if (!upperBodySeen(b)) {
      if (now - this.lastSeen > LOST_AFTER_MS) { this.samples = []; this.set(this.state === 'ready' || this.state === 'lost' ? 'lost' : 'no-body'); }
      return;
    }
    this.lastSeen = now;
    this.set('ready');
    const w = this.video.videoWidth, h = this.video.videoHeight, at = (i: number) => ({ x: b![i].x * w, y: b![i].y * h });
    this.samples.push({ t: now / 1000, leftShoulder: at(11), rightShoulder: at(12), nose: at(0) });
    while (this.samples.length && now / 1000 - this.samples[0].t > 7) this.samples.shift();
    if (now - this.lastPace > PACE_EVERY_MS) { this.lastPace = now; this.onPace?.(readPedalling(this.samples)); }
  }

  private draw(canvas: HTMLCanvasElement) {
    const c = canvas.getContext('2d')!, { width: W, height: H } = canvas, vw = this.video.videoWidth, vh = this.video.videoHeight;
    c.fillStyle = '#09213f'; c.fillRect(0, 0, W, H);
    if (!vw) return;
    const k = Math.max(W / vw, H / vh), w = vw * k, h = vh * k, x0 = (W - w) / 2, y0 = (H - h) / 2;
    c.save(); c.translate(W, 0); c.scale(-1, 1);
    c.drawImage(this.video, x0, y0, w, h);
    const good = this.state === 'ready', colour = good ? '#00e0d5' : '#ffce45';
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2; c.setLineDash([8, 8]);
    c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke();
    if (!good && this.kind === 'run') {
      c.strokeStyle = colour; c.lineWidth = 3;
      c.beginPath(); c.arc(W / 2, H * 0.17, H * 0.085, 0, 7);
      c.moveTo(W * 0.4, H * 0.32); c.quadraticCurveTo(W / 2, H * 0.24, W * 0.6, H * 0.32);
      c.lineTo(W * 0.57, H * 0.62); c.lineTo(W * 0.56, H * 0.97); c.moveTo(W * 0.44, H * 0.97); c.lineTo(W * 0.43, H * 0.62); c.lineTo(W * 0.4, H * 0.32); c.stroke();
    }
    c.setLineDash([]);
    const b = this.body;
    if (b) {
      const at = (i: number) => [x0 + b[i].x * w, y0 + b[i].y * h] as const, ok = (i: number) => (b[i]?.visibility ?? 0) > 0.55;
      c.strokeStyle = c.fillStyle = colour; c.lineWidth = 5; c.lineCap = 'round';
      for (const [p, q] of this.kind === 'run' ? [[11, 12], [23, 24], [11, 23], [12, 24]] : [[11, 12]]) if (ok(p) && ok(q)) { c.beginPath(); c.moveTo(...at(p)); c.lineTo(...at(q)); c.stroke(); }
      for (const i of this.kind === 'run' ? [11, 12, 23, 24] : [0, 11, 12]) if (ok(i)) { c.beginPath(); c.arc(...at(i), 8, 0, 7); c.fill(); }
    }
    c.restore();
    if (this.state === 'hold-still') { c.fillStyle = 'rgba(9,33,63,.8)'; c.fillRect(0, H - 12, W, 12); c.fillStyle = '#00e0d5'; c.fillRect(0, H - 12, W * this.gestures.calibration, 12); }
  }
}
