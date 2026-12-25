export const LANE_WIDTH = 3;
export const COIN_POINTS = 10;
export const HIT_POINTS = 20;

export type Lane = -1 | 0 | 1;
export type ObstacleKind = 'hurdle' | 'barrier' | 'bar';
export interface Obstacle { at: number; kind: ObstacleKind; lanes: Lane[] }
export interface Coin { at: number; x: number; y: number }
export type Cue = 'left' | 'right' | 'jump' | 'duck';
export interface Arrow { at: number; from: Lane; direction: -1 | 1 }
export interface Section { at: number; name: string }

/** A run is a timetable: everything is placed by race time, so every playthrough of a course is identical. */
export interface Course {
  id: 'full' | 'quick';
  seconds: number;
  finishAt: number;
  sections: Section[];
  obstacles: Obstacle[];
  coins: Coin[];
  cues: { from: number; to: number; cue: Cue }[];
  arrows: Arrow[];
  /** Metres covered by race time t when the runner is never slowed. */
  distance(t: number): number;
}

const ALL: Lane[] = [-1, 0, 1];
const COIN_GAP = 0.36;

function trail(from: number, to: number, x: (t: number) => number, y: (t: number) => number = () => 1.1): Coin[] {
  const coins: Coin[] = [];
  for (let t = from; t <= to + 1e-6; t += COIN_GAP) coins.push({ at: t, x: x(t) * LANE_WIDTH, y: y(t) });
  return coins;
}
const lane = (l: number) => () => l;
const arcOver = (at: number) => (t: number) => 1.1 + Math.max(0, 1 - ((t - at) / 0.42) ** 2) * 1.25;
const arc = (at: number, l: number) => trail(at - 0.36, at + 0.36, lane(l), arcOver(at));

/** A gentle one-second start, then a steady climb in speed over the whole course. */
function pacing(from: number, to: number, seconds: number) {
  const gain = (to - from) / seconds;
  return (t: number) => {
    const run = (u: number) => from * u + (gain * u * u) / 2;
    return t < 1 ? (run(1) / 2) * t * t : run(t) - run(1) / 2;
  };
}
export const courseSpeed = (c: Course, t: number) => { const a = Math.max(0, t - 0.05), b = t + 0.05; return (c.distance(b) - c.distance(a)) / (b - a); };

const teaching = {
  cues: [
    { from: 5, to: 7.5, cue: 'left' }, { from: 12, to: 14, cue: 'right' }, { from: 16, to: 18, cue: 'right' },
    { from: 22.8, to: 25, cue: 'jump' }, { from: 35, to: 37.6, cue: 'left' }, { from: 52.6, to: 55, cue: 'duck' },
  ] as Course['cues'],
  arrows: [
    { at: 5.6, from: 0, direction: -1 }, { at: 12, from: -1, direction: 1 }, { at: 16.2, from: 0, direction: 1 }, { at: 20.2, from: 1, direction: -1 },
    { at: 35.4, from: 0, direction: -1 }, { at: 40.6, from: -1, direction: 1 },
  ] as Arrow[],
  obstacles: [
    { at: 25, kind: 'hurdle', lanes: ALL }, { at: 38, kind: 'barrier', lanes: [0, 1] }, { at: 43.5, kind: 'barrier', lanes: [-1, 0] }, { at: 55, kind: 'bar', lanes: ALL },
  ] as Obstacle[],
  coins: [
    ...trail(0.8, 4.8, lane(0)), ...trail(6.4, 11, lane(-1)), ...trail(13, 15.4, lane(0)), ...trail(17, 19.6, lane(1)), ...trail(21, 23.2, lane(0)), ...arc(25, 0),
    ...trail(28.5, 34, lane(0)), ...trail(36.6, 39.4, lane(-1)), ...trail(42.2, 45, lane(1)), ...trail(46.6, 50.5, lane(0)),
  ],
};

export const QUICK: Course = {
  id: 'quick', seconds: 90, finishAt: 88.5,
  distance: pacing(6.4, 7.4, 90),
  sections: [{ at: 0, name: 'Merlion Park' }, { at: 47, name: 'Fullerton Bay' }],
  cues: teaching.cues,
  arrows: [...teaching.arrows, { at: 63.7, from: -1, direction: 1 }, { at: 70, from: 0, direction: -1 }],
  obstacles: [
    ...teaching.obstacles, { at: 59, kind: 'bar', lanes: [0, 1] }, { at: 62.5, kind: 'hurdle', lanes: [-1, 0] }, { at: 66, kind: 'barrier', lanes: [-1, 0] },
    { at: 69, kind: 'hurdle', lanes: [0, 1] }, { at: 72.5, kind: 'barrier', lanes: [0, 1] }, { at: 75.5, kind: 'hurdle', lanes: ALL }, { at: 78.5, kind: 'bar', lanes: ALL },
  ],
  coins: [
    ...teaching.coins, ...trail(56.4, 60, lane(-1)), ...arc(62.5, -1), ...trail(64.9, 67.4, lane(1)), ...trail(70.6, 73.6, lane(-1)), ...arc(75.5, 0),
    // The golden trail weaves across the lanes toward the finish.
    ...trail(80.4, 87.2, (t) => Math.sin(((t - 80.4) / 6.8) * Math.PI * 2)),
  ],
};

/**
 * The full lap. Each later section repeats a short list of moves; `gap` is the seconds given to each,
 * and it shrinks from section to section so the course gets harder without surprising the player.
 */
type Move = ['open', Lane] | ['jump', Lane] | ['jumpAll'] | ['duckAll'] | ['duck', Lane] | ['weave'];
const LAP: { name: string; from: number; to: number; gap: number; moves: Move[] }[] = [
  { name: 'Fullerton Bay', from: 58, to: 82, gap: 4.1, moves: [['open', 1], ['jump', 0], ['open', -1], ['duckAll'], ['weave'], ['open', 0], ['jumpAll'], ['open', 1], ['duck', 0]] },
  { name: 'Financial Centre', from: 86, to: 118, gap: 3.7, moves: [['open', -1], ['open', 0], ['jumpAll'], ['open', 1], ['duckAll'], ['weave'], ['jump', -1], ['open', 0], ['open', 1], ['duck', 0], ['jumpAll']] },
  { name: 'Marina Bay Sands', from: 124, to: 161, gap: 3.4, moves: [['jumpAll'], ['duckAll'], ['open', 1], ['open', 0], ['open', -1], ['weave'], ['jump', 0], ['duckAll'], ['open', 1], ['jumpAll'], ['open', -1]] },
  { name: 'Helix Bridge', from: 167, to: 188, gap: 3.15, moves: [['open', 0], ['open', -1], ['duck', 0], ['jumpAll'], ['weave'], ['open', 1], ['open', 0], ['duckAll'], ['jumpAll'], ['open', -1], ['duck', 0]] },
  { name: 'Esplanade', from: 194, to: 285, gap: 2.9, moves: [['jumpAll'], ['open', 1], ['open', 0], ['duckAll'], ['jump', -1], ['open', 0], ['jumpAll'], ['open', 1], ['duckAll']] },
];

function fullLap(): Course {
  const obstacles = [...teaching.obstacles], coins = [...teaching.coins], arrows = [...teaching.arrows];
  const sections: Section[] = [{ at: 0, name: 'Merlion Park' }];
  let at: Lane = 0;
  for (const part of LAP) {
    sections.push({ at: part.from - 3, name: part.name });
    let t = part.from + part.gap * 0.6;
    for (let i = 0; t < part.to; i++) {
      const [kind, to] = part.moves[i % part.moves.length] as [Move[0], Lane?];
      const target: Lane = to ?? at;
      if (kind === 'weave') {
        const long = Math.min(5.4, part.to - t);
        if (long > 3) coins.push(...trail(t, t + long, (u) => Math.sin(((u - t) / long) * Math.PI * 2)));
        t += Math.max(long, 1) + part.gap * 0.55;
        at = 0;
        continue;
      }
      if (target !== at) arrows.push({ at: t - part.gap * 0.62, from: at, direction: Math.sign(target - at) as -1 | 1 });
      if (kind === 'open') { obstacles.push({ at: t, kind: 'barrier', lanes: ALL.filter((l) => l !== target) }); coins.push(...trail(t - 1.1, t + 0.7, lane(target))); }
      else if (kind === 'jump' || kind === 'jumpAll') { obstacles.push({ at: t, kind: 'hurdle', lanes: kind === 'jumpAll' ? ALL : ALL.filter((l) => Math.abs(l - target) < 2) }); coins.push(...arc(t, target)); }
      else { obstacles.push({ at: t, kind: 'bar', lanes: kind === 'duckAll' ? ALL : ALL.filter((l) => Math.abs(l - target) < 2) }); coins.push(...trail(t + 0.6, t + 1.4, lane(target))); }
      at = target;
      t += part.gap;
    }
  }
  coins.push(...trail(288, 295.8, (t) => Math.sin(((t - 288) / 7.8) * Math.PI * 2)));
  return { id: 'full', seconds: 300, finishAt: 297.5, distance: pacing(6.25, 7.55, 300), sections, obstacles, coins: coins.sort((a, b) => a.at - b.at), arrows, cues: teaching.cues };
}
export const FULL = fullLap();
export const COURSES = { full: FULL, quick: QUICK };
