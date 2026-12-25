import { GAME_CONFIG, CADENCE_CONFIG, readPedalling } from '@escapesquid/shared';
import { BodyMotionTracker } from './BodyMotionTracker';
import type { PedalReading, UpperBodySample } from '@escapesquid/shared';
import { useGameStore } from '../stores/gameStore';

export type MotionAction = 'lean-left' | 'lean-right' | 'neutral' | 'jump' | 'squat';

interface NeutralPose {
  shoulderY: number;
  hipY: number;
  shoulderCenterX: number;
  bodyHeight: number;
}

type ActionCallback = (action: MotionAction) => void;

interface Point { x: number; y: number; visibility?: number }

const NO_READING: PedalReading = { status: 'warming-up', rpm: 0, rhythm: 0, trace: [] };
/** Sideways lean, in shoulder widths, that moves the bike to an outer lane and back. */
const RIDE_LEAN = { enter: 0.35, exit: 0.22 };

class CameraManager {
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private poseLandmarker: any = null;
  private running = false;
  private neutralPose: NeutralPose | null = null;
  private lastAction: MotionAction = 'neutral';
  private cooldownUntil = 0;
  private smoothedLean = 0;
  private smoothedHeight = 0;
  private rafId = 0;
  private calibrationSamples: NeutralPose[] = [];
  private listeners: Set<ActionCallback> = new Set();
  private mediapipeReady = false;
  private initPromise: Promise<void> | null = null;

  private cameraPromise: Promise<HTMLVideoElement> | null = null;

  private rideMode = false;
  private rideSamples: UpperBodySample[] = [];
  private bodyMotion = new BodyMotionTracker();
  private rideCentreX: number | null = null;
  private rideLane = 1;
  private lastPedalAt = 0;
  /** Latest ride view, read by the on-screen camera preview. Positions are 0–1 of the frame. */
  ride: { reading: PedalReading; shoulders: [Point, Point] | null } = { reading: NO_READING, shoulders: null };

  requestCamera(): Promise<HTMLVideoElement> {
    if (this.video && this.stream && this.stream.getVideoTracks().some((t) => t.readyState === 'live')) {
      return Promise.resolve(this.video);
    }
    // Single-flight: concurrent callers (e.g. React StrictMode double effects) share one stream.
    if (this.cameraPromise) return this.cameraPromise;

    this.cameraPromise = (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        });
        const video = document.createElement('video');
        video.setAttribute('playsinline', '');
        video.setAttribute('autoplay', '');
        video.muted = true;
        video.srcObject = stream;
        await video.play();
        this.video = video;
        this.stream = stream;
        return video;
      } finally {
        this.cameraPromise = null;
      }
    })();
    return this.cameraPromise;
  }

  async initMediaPipe(): Promise<boolean> {
    if (this.mediapipeReady) return true;
    if (this.initPromise) {
      await this.initPromise;
      return this.mediapipeReady;
    }

    this.initPromise = (async () => {
      try {
        const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
        // Bundled runtime + model (see scripts/prepare-mediapipe.mjs); hosted model only as a fallback.
        const base = import.meta.env.BASE_URL;
        const vision = await FilesetResolver.forVisionTasks(`${base}mediapipe/wasm`);
        const create = (modelAssetPath: string) => PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
        try {
          this.poseLandmarker = await create(`${base}mediapipe/pose_landmarker_lite.task`);
        } catch {
          this.poseLandmarker = await create(
            'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
          );
        }
        this.mediapipeReady = true;
      } catch (err) {
        console.warn('MediaPipe initialization failed:', err);
        this.mediapipeReady = false;
      }
    })();

    await this.initPromise;
    return this.mediapipeReady;
  }

  addListener(cb: ActionCallback) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  startRideTracking() {
    this.rideMode = true;
    this.rideSamples = [];
    this.bodyMotion.reset();
    this.rideCentreX = null;
    this.rideLane = 1;
    this.lastSeen = performance.now();
    this.ride = { reading: NO_READING, shoulders: null };
    this.startTracking();
  }

  /** Handlebar view: only the head and shoulders are expected in frame. */
  private processRideFrame(landmarks: Point[] | null, now: number, video: HTMLVideoElement) {
    const store = useGameStore.getState();
    const nose = landmarks?.[0], ls = landmarks?.[11], rs = landmarks?.[12];
    const confidence = nose && ls && rs
      ? Math.min(nose.visibility ?? 0, ls.visibility ?? 0, rs.visibility ?? 0) : 0;
    this.publishTracking(confidence);

    if (!nose || !ls || !rs || confidence < GAME_CONFIG.motion.confidenceThreshold) {
      this.ride.shoulders = null;
      if (now - this.lastSeen > 1000) {
        this.rideSamples = [];
        this.bodyMotion.reset();
        this.ride.reading = NO_READING;
        store.setRideReading('no-rider', 0);
      }
      return;
    }

    const t = now / 1000;
    this.rideSamples.push({ t, ...this.bodyMotion.update(video, { nose, leftShoulder: ls, rightShoulder: rs }) });
    while (t - this.rideSamples[0].t > CADENCE_CONFIG.windowSeconds) this.rideSamples.shift();

    const reading = readPedalling(this.rideSamples);
    this.ride = { reading, shoulders: [ls, rs] };
    if (reading.status === 'pedalling') {
      this.lastPedalAt = now;
      const previous = store.pedalStatus === 'pedalling' ? store.cyclingCadence : reading.rpm;
      store.setRideReading('pedalling', previous + (reading.rpm - previous) * 0.2);
    } else if (reading.status !== 'irregular' || now - this.lastPedalAt > 1500) {
      // A single uneven push should not stop the bike, so brief irregular readings are ignored.
      store.setRideReading(reading.status, 0);
    }

    const width = Math.abs(ls.x - rs.x) || 1;
    const centre = (ls.x + rs.x) / 2;
    this.rideCentreX ??= centre;
    // The image is unmirrored: the rider's left is the right side of the frame.
    const lean = ((centre - this.rideCentreX) / width) * store.motionSensitivity;
    const limit = this.rideLane === 1 ? RIDE_LEAN.enter : RIDE_LEAN.exit;
    const lane = lean > limit ? 0 : lean < -limit ? 2 : 1;
    if (lane === 1) this.rideCentreX += (centre - this.rideCentreX) * 0.01;
    if (lane !== this.rideLane) {
      this.rideLane = lane;
      if (store.isRacing) store.setLane(lane);
    }
  }

  startTracking() {
    if (this.running) return;
    this.running = true;
    this.processFrame();
  }

  stopTracking() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  async calibrate(frames = 10): Promise<boolean> {
    if (!this.poseLandmarker || !this.video) return false;

    this.calibrationSamples = [];
    return new Promise((resolve) => {
      let collected = 0;
      const collect = () => {
        if (collected >= frames) {
          this.neutralPose = this.averageSamples(this.calibrationSamples);
          this.smoothedLean = 0;
          this.smoothedHeight = 0;
          this.lastSeen = performance.now();
          resolve(this.calibrationSamples.length >= frames / 2);
          return;
        }

        try {
          const result = this.poseLandmarker.detectForVideo(this.video!, performance.now());
          if (result.landmarks?.length > 0) {
            const lm = result.landmarks[0];
            const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
            if (ls && rs && lh && rh) {
              const shoulderY = (ls.y + rs.y) / 2;
              const hipY = (lh.y + rh.y) / 2;
              this.calibrationSamples.push({
                shoulderY,
                hipY,
                shoulderCenterX: (ls.x + rs.x) / 2,
                bodyHeight: Math.abs(hipY - shoulderY),
              });
            }
          }
        } catch {}

        collected++;
        requestAnimationFrame(collect);
      };
      collect();
    });
  }

  private averageSamples(samples: NeutralPose[]): NeutralPose {
    if (samples.length === 0) {
      return { shoulderY: 0.3, hipY: 0.6, shoulderCenterX: 0.5, bodyHeight: 0.3 };
    }
    const avg = (key: keyof NeutralPose) =>
      samples.reduce((s, p) => s + p[key], 0) / samples.length;
    return {
      shoulderY: avg('shoulderY'),
      hipY: avg('hipY'),
      shoulderCenterX: avg('shoulderCenterX'),
      bodyHeight: avg('bodyHeight'),
    };
  }

  get isCalibrated(): boolean {
    return this.neutralPose !== null;
  }

  get hasCamera(): boolean {
    return this.video !== null && this.stream !== null;
  }

  get hasMediaPipe(): boolean {
    return this.mediapipeReady;
  }

  getVideo(): HTMLVideoElement | null {
    return this.video;
  }

  private lastInference = 0;
  private lastSeen = 0;

  private processFrame() {
    if (!this.running) return;

    const now = performance.now();
    // ~20 Hz inference keeps pose detection from starving the render loop.
    if (this.poseLandmarker && this.video && (this.rideMode || this.neutralPose) && now - this.lastInference >= 45) {
      this.lastInference = now;
      try {
        const result = this.poseLandmarker.detectForVideo(this.video, now);
        if (this.rideMode) {
          this.processRideFrame(result.landmarks?.[0] ?? null, now, this.video);
        } else if (result.landmarks?.length > 0) {
          this.processLandmarks(result.landmarks[0]);
        } else {
          this.publishTracking(0);
        }
      } catch {}
    }

    this.rafId = requestAnimationFrame(() => this.processFrame());
  }

  private publishTracking(confidence: number) {
    const now = performance.now();
    if (confidence >= GAME_CONFIG.motion.confidenceThreshold) this.lastSeen = now;
    const lost = now - this.lastSeen > 1000;
    const s = useGameStore.getState();
    if (Math.abs(s.trackingConfidence - confidence) > 0.05 || s.trackingLost !== lost) {
      useGameStore.setState({ trackingConfidence: confidence, trackingLost: lost });
    }
  }

  private processLandmarks(landmarks: any[]) {
    const ls = landmarks[11], rs = landmarks[12];
    const lh = landmarks[23], rh = landmarks[24];
    if (!ls || !rs || !lh || !rh) return;

    const confidence = Math.min(
      ls.visibility || 0, rs.visibility || 0,
      lh.visibility || 0, rh.visibility || 0
    );
    this.publishTracking(confidence);
    if (confidence < GAME_CONFIG.motion.confidenceThreshold) return;

    const shoulderCenterX = (ls.x + rs.x) / 2;
    const shoulderCenterY = (ls.y + rs.y) / 2;

    const now = Date.now();
    if (now < this.cooldownUntil) return;

    const sensitivity = useGameStore.getState().motionSensitivity;
    const factor = GAME_CONFIG.motion.smoothingFactor;
    const leanOffset = shoulderCenterX - this.neutralPose!.shoulderCenterX;
    this.smoothedLean += (leanOffset - this.smoothedLean) * factor;

    // Vertical shoulder displacement in torso lengths: negative = rising (jump), positive = dropping (squat).
    const vertical = (shoulderCenterY - this.neutralPose!.shoulderY) / this.neutralPose!.bodyHeight;
    this.smoothedHeight += (vertical - this.smoothedHeight) * factor;

    const leanThreshold = GAME_CONFIG.motion.leanThreshold / sensitivity;
    let action: MotionAction = 'neutral';

    if (this.smoothedLean < -leanThreshold) {
      action = 'lean-right';
    } else if (this.smoothedLean > leanThreshold) {
      action = 'lean-left';
    }

    // Low-impact alternative: both wrists raised above the nose also counts as a jump.
    const nose = landmarks[0], lw = landmarks[15], rw = landmarks[16];
    const handsUp = nose && lw && rw && (lw.visibility ?? 0) > 0.5 && (rw.visibility ?? 0) > 0.5
      && lw.y < nose.y && rw.y < nose.y;

    if (this.smoothedHeight < -0.25 / sensitivity || handsUp) {
      action = 'jump';
    } else if (this.smoothedHeight > 0.3 / sensitivity) {
      action = 'squat';
    }

    if (action !== this.lastAction) {
      this.lastAction = action;
      this.cooldownUntil = now + GAME_CONFIG.motion.cooldownMs;

      for (const cb of this.listeners) cb(action);

      const store = useGameStore.getState();
      if (store.isRacing) {
        if (action === 'lean-left') store.setLane(store.lane - 1);
        else if (action === 'lean-right') store.setLane(store.lane + 1);
        else if (action === 'jump') store.jump();
        else if (action === 'squat') store.slide();
      }
    }
  }

  releaseCamera() {
    this.stopTracking();
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
      this.video = null;
    }
    if (this.poseLandmarker) {
      this.poseLandmarker.close();
      this.poseLandmarker = null;
    }
    this.mediapipeReady = false;
    this.initPromise = null;
    this.neutralPose = null;
    this.rideMode = false;
    this.rideSamples = [];
    this.ride = { reading: NO_READING, shoulders: null };
    this.calibrationSamples = [];
    this.listeners.clear();
  }
}

export const cameraManager = new CameraManager();
