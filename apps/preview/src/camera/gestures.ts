export interface Landmark { x: number; y: number; visibility?: number }
export type Gesture = 'left' | 'right' | 'jump' | 'duck';
export type BodyView = 'none' | 'partial' | 'full';

const NOSE = 0, L_SHOULDER = 11, R_SHOULDER = 12, L_WRIST = 15, R_WRIST = 16, L_HIP = 23, R_HIP = 24;
const SEEN = 0.55;
/** Lean angles in degrees. The gap between them stops a held lean from triggering twice. */
export const LEAN = { trigger: 11, rearm: 5 };
const TILT_SHARE = 0.35;
/** Vertical body movement, in torso lengths. */
const RISE = { trigger: 0.17, rearm: 0.07 };
const DROP = { trigger: 0.32, rearm: 0.16 };
export const CALIBRATION_MS = 1200;

const seen = (p?: Landmark) => !!p && (p.visibility ?? 0) >= SEEN && p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1;

export function bodyView(body: Landmark[] | null | undefined): BodyView {
  if (!body || !seen(body[L_SHOULDER]) || !seen(body[R_SHOULDER])) return 'none';
  return seen(body[NOSE]) && seen(body[L_HIP]) && seen(body[R_HIP]) ? 'full' : 'partial';
}

/** The ride only needs the head and shoulders, so it also works seated on a bike. */
export const upperBodySeen = (body: Landmark[] | null | undefined) => !!body && seen(body[NOSE]) && seen(body[L_SHOULDER]) && seen(body[R_SHOULDER]);

export const HANDS_UP_MS = 1000;
/** Both hands held above the head: the player's button when the computer is out of reach. */
export class HandsUp {
  /** From 0 to 1 while the hands are held up. */
  progress = 0;
  private since = -1;
  private armed = true;

  reset() { this.progress = 0; this.since = -1; this.armed = true; }

  /** Returns true once per raise, after the hands have been held up long enough. */
  read(body: Landmark[] | null, t: number) {
    const up = !!body && seen(body[NOSE]) && [L_WRIST, R_WRIST].every((i) => (body[i]?.visibility ?? 0) >= 0.4 && body[i].y < body[NOSE].y - 0.02);
    if (!up) { this.progress = 0; this.since = -1; this.armed = true; return false; }
    if (!this.armed) return false;
    if (this.since < 0) this.since = t;
    this.progress = Math.min(1, (t - this.since) / HANDS_UP_MS);
    if (this.progress < 1) return false;
    this.armed = false;
    this.progress = 0;
    return true;
  }
}

/** Turns body positions into single, deliberate commands measured against the player's own neutral stance. */
export class GestureReader {
  calibration = 0;
  lean = 0;
  private neutral: { lean: number; hip: number; torso: number } | null = null;
  private samples: { t: number; lean: number; hip: number; torso: number }[] = [];
  private sideArmed = true;
  private verticalArmed = true;

  get ready() { return this.neutral !== null; }

  reset() {
    this.neutral = null;
    this.samples = [];
    this.calibration = this.lean = 0;
    this.sideArmed = this.verticalArmed = true;
  }

  /** `aspect` is frame width / height; `t` is in milliseconds. */
  read(body: Landmark[], aspect: number, t: number): Gesture[] {
    const mid = (a: number, b: number) => ({ x: ((body[a].x + body[b].x) / 2) * aspect, y: (body[a].y + body[b].y) / 2 });
    const shoulder = mid(L_SHOULDER, R_SHOULDER), hip = mid(L_HIP, R_HIP);
    const torso = Math.hypot(shoulder.x - hip.x, shoulder.y - hip.y);
    // The camera image is unmirrored, so the player's left is the right of the frame.
    const degrees = 180 / Math.PI;
    const torsoAngle = Math.atan2(shoulder.x - hip.x, hip.y - shoulder.y) * degrees;
    // People bend at the upper back as well as the hips, which shows as a tilt of the shoulder line.
    const tilt = Math.atan2(body[L_SHOULDER].y - body[R_SHOULDER].y, Math.abs(body[L_SHOULDER].x - body[R_SHOULDER].x) * aspect) * degrees;
    const angle = torsoAngle + tilt * TILT_SHARE;

    if (!this.neutral) {
      this.samples.push({ t, lean: angle, hip: hip.y, torso });
      this.samples = this.samples.filter((s) => t - s.t <= CALIBRATION_MS);
      const spread = (pick: (s: (typeof this.samples)[0]) => number) => { const v = this.samples.map(pick); return Math.max(...v) - Math.min(...v); };
      if (spread((s) => s.lean) > 7 || spread((s) => s.hip) > torso * 0.14) this.samples = this.samples.slice(-1);
      const held = t - this.samples[0].t;
      this.calibration = Math.min(1, held / (CALIBRATION_MS * 0.92));
      if (this.calibration >= 1 && this.samples.length >= 6) {
        const mean = (pick: (s: (typeof this.samples)[0]) => number) => this.samples.reduce((a, s) => a + pick(s), 0) / this.samples.length;
        this.neutral = { lean: mean((s) => s.lean), hip: mean((s) => s.hip), torso: mean((s) => s.torso) };
      }
      return [];
    }

    const out: Gesture[] = [];
    this.lean += (angle - this.neutral.lean - this.lean) * 0.6;
    if (this.sideArmed && Math.abs(this.lean) > LEAN.trigger) {
      out.push(this.lean > 0 ? 'left' : 'right');
      this.sideArmed = false;
    } else if (Math.abs(this.lean) < LEAN.rearm) this.sideArmed = true;

    const drop = (hip.y - this.neutral.hip) / this.neutral.torso;
    if (this.verticalArmed && drop < -RISE.trigger) { out.push('jump'); this.verticalArmed = false; }
    else if (this.verticalArmed && drop > DROP.trigger) { out.push('duck'); this.verticalArmed = false; }
    else if (drop > -RISE.rearm && drop < DROP.rearm) {
      this.verticalArmed = true;
      // Follow slow drift, such as the player shifting toward the camera.
      this.neutral.hip += (hip.y - this.neutral.hip) * 0.01;
    }
    return out;
  }
}
