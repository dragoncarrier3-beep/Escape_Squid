/** One camera frame of upper-body positions. Coordinates are in pixels; `t` is in seconds. */
export interface UpperBodySample {
  t: number;
  leftShoulder: { x: number; y: number };
  rightShoulder: { x: number; y: number };
  nose: { x: number; y: number };
}

export type PedalStatus = 'warming-up' | 'still' | 'pedalling' | 'head-only' | 'bouncing' | 'irregular';

export interface PedalReading {
  status: PedalStatus;
  /** Estimated crank revolutions per minute; 0 unless status is 'pedalling'. */
  rpm: number;
  /** 0–1: how closely the movement repeats from one cycle to the next. */
  rhythm: number;
  /** Shoulder rock over the window, in shoulder widths, for display. */
  trace: number[];
}

export const CADENCE_CONFIG = {
  /** Short enough to follow a change of pace within about two seconds. */
  windowSeconds: 4.5,
  minSeconds: 2.8,
  sampleRate: 20,
  minFrameRate: 5,
  minRpm: 35,
  maxRpm: 125,
  minRhythm: 0.55,
  /** Movement sizes, in shoulder widths. */
  minAmplitude: 0.008,
  maxAmplitude: 0.3,
  minHeadAmplitude: 0.06,
  /** Head movement relative to the shoulders beyond this multiple of shoulder movement is not pedalling. */
  maxHeadToShoulder: 4,
} as const;

const C = CADENCE_CONFIG;

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
const amplitude = (v: number[]) => Math.sqrt(2 * mean(v.map((x) => x * x)));

function resample(times: number[], values: number[], count: number): number[] {
  const end = times[times.length - 1];
  const out: number[] = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const t = end - (count - 1 - i) / C.sampleRate;
    while (j < times.length - 2 && times[j + 1] < t) j++;
    const span = times[j + 1] - times[j];
    const f = span > 0 ? Math.min(1, Math.max(0, (t - times[j]) / span)) : 0;
    out.push(values[j] + (values[j + 1] - values[j]) * f);
  }
  return out;
}

/** Light smoothing against landmark jitter, then removal of slow posture drift. */
function bandLimit(v: number[]): number[] {
  const smooth = v.map((_, i) => mean(v.slice(Math.max(0, i - 1), i + 2)));
  const half = C.sampleRate;
  return smooth.map((x, i) => x - mean(smooth.slice(Math.max(0, i - half), i + half + 1)));
}

/** How closely a movement (one or more signals together) matches itself `lag` samples earlier, from -1 to 1. */
function selfMatch(signals: number[][], lag: number): number {
  let ab = 0, aa = 0, bb = 0;
  for (const v of signals) {
    for (let i = lag; i < v.length; i++) {
      ab += v[i] * v[i - lag];
      aa += v[i] * v[i];
      bb += v[i - lag] * v[i - lag];
    }
  }
  return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
}

/** Finds the time after which the whole movement repeats, in samples. */
function findPeriod(signals: number[][], minLag: number, maxLag: number): { lag: number; strength: number } {
  const r = Array.from({ length: maxLag + 2 }, (_, lag) => selfMatch(signals, lag));
  const peaks: number[] = [];
  for (let lag = Math.max(1, minLag); lag <= maxLag; lag++) {
    if (r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1]) peaks.push(lag);
  }
  if (peaks.length === 0) return { lag: 0, strength: 0 };
  const best = Math.max(...peaks.map((l) => r[l]));
  // Every multiple of the true period also matches, so take the shortest strong peak.
  const lag = peaks.find((l) => r[l] >= best * 0.65) ?? peaks[0];
  const curve = r[lag - 1] - 2 * r[lag] + r[lag + 1];
  const offset = curve < 0 ? (r[lag - 1] - r[lag + 1]) / (2 * curve) : 0;
  return { lag: lag + offset, strength: r[lag] };
}

/**
 * Estimates pedalling cadence from a front-facing view of the head and shoulders.
 * Shoulders rock left/right once per crank turn and bob up/down twice per turn (once per leg push).
 */
export function readPedalling(samples: UpperBodySample[]): PedalReading {
  const result = (status: PedalStatus, trace: number[] = [], rpm = 0, rhythm = 0): PedalReading =>
    ({ status, rpm, rhythm, trace });

  if (samples.length < 10) return result('warming-up');
  const end = samples[samples.length - 1].t;
  const recent = samples.filter((s) => end - s.t <= C.windowSeconds);
  const span = end - recent[0].t;
  if (span < C.minSeconds || recent.length < span * C.minFrameRate) return result('warming-up');

  const width = mean(recent.map((s) => Math.hypot(s.leftShoulder.x - s.rightShoulder.x, s.leftShoulder.y - s.rightShoulder.y)));
  if (width <= 0) return result('warming-up');
  const times = recent.map((s) => s.t);
  const count = Math.floor(span * C.sampleRate);
  const signal = (pick: (s: UpperBodySample) => number) => bandLimit(resample(times, recent.map((s) => pick(s) / width), count));

  const midX = (s: UpperBodySample) => (s.leftShoulder.x + s.rightShoulder.x) / 2;
  const midY = (s: UpperBodySample) => (s.leftShoulder.y + s.rightShoulder.y) / 2;
  const rock = signal((s) => s.leftShoulder.y - s.rightShoulder.y);
  const sway = signal(midX);
  const bob = signal(midY);
  const headX = signal((s) => s.nose.x - midX(s));
  const headY = signal((s) => s.nose.y - midY(s));

  const rockSize = amplitude(rock);
  const bobSize = amplitude(bob);
  const shoulderSize = Math.max(rockSize, bobSize);
  const headSize = Math.hypot(amplitude(headX), amplitude(headY));

  if (headSize >= C.minHeadAmplitude && headSize > shoulderSize * C.maxHeadToShoulder) return result('head-only', rock);
  if (shoulderSize < C.minAmplitude) return result('still', rock);
  if (shoulderSize > C.maxAmplitude) return result('bouncing', rock);

  const tail = C.sampleRate * 1.5;
  const tailSize = Math.max(amplitude(rock.slice(-tail)), amplitude(bob.slice(-tail)));
  if (tailSize < Math.max(C.minAmplitude * 0.6, shoulderSize * 0.35)) return result('still', rock);

  const lagFor = (cyclesPerMinute: number) => (60 / cyclesPerMinute) * C.sampleRate;
  const { lag, strength } = findPeriod([rock, sway, bob], Math.floor(lagFor(C.maxRpm * 2)), Math.ceil(lagFor(C.minRpm)));
  if (strength < C.minRhythm) return result('irregular', rock, 0, Math.max(0, strength));

  // When the shoulders mostly bob, the movement repeats at every leg push, which is half a turn.
  const bobsTwice = selfMatch([bob], Math.round(lag / 2)) > 0.4;
  const mostlyBob = bobSize >= C.minAmplitude && Math.hypot(rockSize, amplitude(sway)) < bobSize * 0.7;
  const turn = mostlyBob && !bobsTwice ? lag * 2 : lag;
  const rpm = lagFor(1) / turn;
  if (rpm < C.minRpm * 0.95 || rpm > C.maxRpm * 1.05) return result('irregular', rock, 0, strength);
  return result('pedalling', rock, rpm, strength);
}
