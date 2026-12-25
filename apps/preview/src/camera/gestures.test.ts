import { describe, expect, it } from 'vitest';
import { bodyView, GestureReader, HandsUp, type Gesture, type Landmark } from './gestures';

const body = ({ lean = 0, tilt = 0, rise = 0, seen = 1, hips = true } = {}): Landmark[] => {
  const torso = 0.25, a = (lean * Math.PI) / 180, aspect = 4 / 3, hipY = 0.6 - rise * torso;
  const dx = (Math.sin(a) * torso) / aspect, sy = hipY - Math.cos(a) * torso;
  const p: Landmark[] = [];
  p[0] = { x: 0.5 + dx * 1.4, y: sy - 0.12, visibility: seen };
  const drop = Math.tan((tilt * Math.PI) / 180) * 0.06 * aspect;
  p[11] = { x: 0.56 + dx, y: sy + drop, visibility: seen }; p[12] = { x: 0.44 + dx, y: sy - drop, visibility: seen };
  p[23] = { x: 0.54, y: hipY, visibility: hips ? seen : 0.1 }; p[24] = { x: 0.46, y: hipY, visibility: hips ? seen : 0.1 };
  return p;
};
class Player {
  reader = new GestureReader();
  t = 0;
  hold(pose: Parameters<typeof body>[0], ms: number) {
    const out: Gesture[] = [];
    for (const end = this.t + ms; this.t < end; this.t += 40) out.push(...this.reader.read(body(pose), 4 / 3, this.t));
    return out;
  }
}
const ready = () => { const p = new Player(); p.hold({}, 1600); expect(p.reader.ready).toBe(true); return p; };

describe('camera gestures', () => {
  it('changes lane once for a held lean, and again only after standing upright', () => {
    const p = ready();
    expect(p.hold({ lean: 18 }, 2000)).toEqual(['left']);
    expect(p.hold({ lean: 0 }, 600)).toEqual([]);
    expect(p.hold({ lean: 18 }, 600)).toEqual(['left']);
    p.hold({}, 600);
    expect(p.hold({ lean: -18 }, 600)).toEqual(['right']);
  });
  it('reads a lean made mostly with the upper back', () => {
    const p = ready();
    expect(p.hold({ lean: 8, tilt: 18 }, 600)).toEqual(['left']);
    p.hold({}, 600);
    expect(p.hold({ lean: -8, tilt: -18 }, 600)).toEqual(['right']);
  });
  it('ignores small posture shifts', () => {
    const p = ready();
    for (const lean of [4, -5, 7, -7, 3]) expect(p.hold({ lean }, 300)).toEqual([]);
  });
  it('does not rearm while the player is still partly leaning', () => {
    const p = ready();
    p.hold({ lean: 18 }, 500);
    expect([...p.hold({ lean: 8 }, 500), ...p.hold({ lean: 18 }, 500)]).toEqual([]);
  });
  it('reads one jump and one crouch', () => {
    const p = ready();
    expect(p.hold({ rise: 0.35 }, 300)).toEqual(['jump']);
    p.hold({}, 400);
    expect(p.hold({ rise: -0.5 }, 700)).toEqual(['duck']);
  });
  it('responds to a lean within 200 ms', () => {
    expect(ready().hold({ lean: 18 }, 200)).toEqual(['left']);
  });
  it('waits for the player to hold still before setting the neutral stance', () => {
    const p = new Player();
    for (let i = 0; i < 10; i++) p.hold({ lean: i % 2 ? 15 : -15 }, 200);
    expect(p.reader.ready).toBe(false);
  });
  it('tells apart no body, a partial view and a full view', () => {
    expect(bodyView(null)).toBe('none');
    expect(bodyView(body({ seen: 0.2 }))).toBe('none');
    expect(bodyView(body({ hips: false }))).toBe('partial');
    expect(bodyView(body())).toBe('full');
  });
});

describe('raised hands', () => {
  const hands = (y: number, seenHands = 1) => { const p = body(); p[15] = { x: 0.6, y, visibility: seenHands }; p[16] = { x: 0.4, y, visibility: seenHands }; return p; };
  const hold = (r: HandsUp, pose: Landmark[], from: number, ms: number) => { let n = 0; for (let t = from; t < from + ms; t += 40) if (r.read(pose, t)) n++; return n; };
  it('answers once for a long hold, and again only after the hands come down', () => {
    const r = new HandsUp();
    expect(hold(r, hands(0.05), 0, 3000)).toBe(1);
    expect(hold(r, hands(0.6), 3000, 300)).toBe(0);
    expect(hold(r, hands(0.05), 3300, 1500)).toBe(1);
  });
  it('ignores a quick wave, one hand, and hands it cannot see', () => {
    const r = new HandsUp();
    expect(hold(r, hands(0.05), 0, 600)).toBe(0);
    const one = hands(0.05); one[16].y = 0.7;
    expect(hold(r, one, 1000, 3000)).toBe(0);
    expect(hold(r, hands(0.05, 0.1), 5000, 3000)).toBe(0);
  });
});

describe('jogging on the spot', () => {
  it('is not read as jumps, leans or crouches', () => {
    const p = ready(), out: Gesture[] = [];
    for (let i = 0; i < 400; i++) { const step = Math.sin(i * 0.04 * 2 * Math.PI * 2.7); out.push(...p.hold({ rise: Math.max(0, step) * 0.12, lean: Math.sin(i * 0.04 * Math.PI * 2.7) * 4, tilt: Math.sin(i * 0.04 * Math.PI * 2.7) * 5 }, 40)); }
    expect(out).toEqual([]);
    expect(p.hold({ rise: 0.35 }, 300)).toEqual(['jump']);
  });
});
