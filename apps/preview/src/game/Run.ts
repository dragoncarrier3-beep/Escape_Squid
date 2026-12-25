import * as THREE from 'three';
import { audio } from '../core/audio';
import { canvasTexture } from '../world/kit';
import { bay, PLACES } from '../world/path';
import type { Athlete } from './Athlete';
import { COIN_POINTS, courseSpeed, HIT_POINTS, LANE_WIDTH, type Course, type Cue, type Lane } from './course';
import type { Effects } from './effects';
import { arch, finishLine, laneArrows, obstacleParts, startLine } from './props';

export interface RunEvents { score(points: number): void; hit(): void; section(index: number, name: string): void; finished(): void; done(): void }
const STOP_SECONDS = 1.9;
const VIEW = 125;
/** Seconds the training partner stays in front: about 8 metres. */
const PARTNER_LEAD = 1.25;

export class Run {
  readonly group = new THREE.Group();
  time = 0;
  score = 0;
  coins = 0;
  hits = 0;
  lane: Lane = 0;
  s: number = PLACES.runStart;
  x = 0;
  speed = 0;
  section = 0;
  crossed = false;
  private lag = 0;
  private slowed = 0;
  private distance = 0;
  private taken = new Set<number>();
  private struck = new Set<number>();
  private ended = false;
  private coinMesh: THREE.InstancedMesh;
  private coinGlow: THREE.Points;
  private coinAt: number[];
  private obstacleAt: number[];
  private finish: number;
  private props: { index: number; lane: Lane; object: THREE.Object3D; fall: number }[] = [];
  private scenery: { s: number; object: THREE.Object3D }[] = [];
  private partner = { x: LANE_WIDTH, lane: 1 as Lane, distance: 0 };
  private o = new THREE.Object3D();
  private at = new THREE.Vector3();

  constructor(readonly course: Course, private athlete: Athlete, private mate: Athlete, private effects: Effects, private events: RunEvents) {
    const parts = obstacleParts(), start = PLACES.runStart, far = (t: number) => start + course.distance(t);
    this.coinAt = course.coins.map((c) => course.distance(c.at));
    this.obstacleAt = course.obstacles.map((o) => course.distance(o.at));
    this.finish = course.distance(course.finishAt);
    course.obstacles.forEach((ob, index) => ob.lanes.forEach((lane) => this.props.push({ index, lane, object: parts[ob.kind](), fall: -1 })));
    const set = (object: THREE.Object3D, s: number, x = 0) => { this.scenery.push({ s, object: bay.place(object, s, x) }); this.group.add(object); };
    for (const p of this.props) set(p.object, start + this.obstacleAt[p.index], p.lane * LANE_WIDTH);
    // The start is a painted line, so nothing hides the opening view of the bay.
    set(startLine(), start + 0.8);
    course.sections.slice(1).forEach((sec, i) => set(arch(sec.name.toUpperCase(), `SECTION ${i + 2} OF ${course.sections.length}`, ['#00908a', '#1f5fae', '#7a3f97', '#00908a', '#1f5fae'][i % 5]), far(sec.at)));
    set(arch('FINISH', '', '#e8482f', true), start + this.finish);
    set(finishLine(), start + this.finish);
    for (const a of course.arrows) set(laneArrows(a.direction), far(a.at), a.from * LANE_WIDTH + a.direction * 0.4);

    this.coinMesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.36, 0.105, 9, 24), new THREE.MeshStandardMaterial({ color: '#ffb816', metalness: 0.8, roughness: 0.2, emissive: '#ff9a00', emissiveIntensity: 0.6 }), course.coins.length);
    this.coinMesh.castShadow = true;
    this.coinMesh.frustumCulled = false;
    const glow = canvasTexture(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 14, 64, 64, 64); g.addColorStop(0, 'rgba(255,190,60,.05)'); g.addColorStop(0.42, 'rgba(255,205,90,.75)'); g.addColorStop(0.62, 'rgba(255,170,40,.28)'); g.addColorStop(1, 'rgba(255,150,20,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
    this.coinGlow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(course.coins.length * 3), 3)), new THREE.PointsMaterial({ map: glow, size: 1.9, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.coinGlow.frustumCulled = false;
    this.group.add(this.coinMesh, this.coinGlow);
  }

  /** Coins step aside while the camera introduces the runner. */
  showCoins(on: boolean) { this.coinMesh.visible = this.coinGlow.visible = on; }

  reset() {
    this.time = this.score = this.coins = this.hits = this.x = this.speed = this.lag = this.slowed = this.distance = this.section = 0;
    this.lane = 0;
    this.s = PLACES.runStart;
    this.crossed = this.ended = false;
    this.partner = { x: LANE_WIDTH, lane: 1, distance: 3 };
    this.taken.clear();
    this.struck.clear();
    for (const p of this.props) p.fall = -1;
    this.athlete.onFootstep = () => audio.step();
    this.athlete.onLand = () => audio.play('land');
    this.athlete.reset();
    this.mate.reset();
    this.effects.clear();
    this.pose(0);
    this.showNearby(0);
    this.drawCoins();
  }

  steer(direction: -1 | 1) {
    const next = Math.max(-1, Math.min(1, this.lane + direction)) as Lane;
    if (next === this.lane || this.crossed) return;
    this.lane = next;
  }
  jump() { if (!this.crossed && this.athlete.jump()) audio.play('jump'); }
  duck() { if (!this.crossed && this.athlete.duck()) audio.play('jump', 0.7); }

  get cue(): Cue | null { return this.course.cues.find((c) => this.time >= c.from && this.time < c.to && !this.cueDone(c.cue))?.cue ?? null; }
  private cueDone(cue: Cue) {
    const wanted = this.course.coins.find((c) => c.at > this.time + 0.4), lane = wanted ? Math.round(wanted.x / LANE_WIDTH) : this.lane;
    return (cue === 'left' && this.lane <= lane) || (cue === 'right' && this.lane >= lane) || (cue === 'jump' && this.athlete.jumping) || (cue === 'duck' && this.athlete.ducking);
  }
  get progress() { return Math.min(1, this.distance / this.finish); }

  update(dt: number, running: boolean) {
    if (running) this.advance(dt);
    this.pose(running ? dt : 0, dt);
    this.runMate(running ? dt : 0, dt);
    this.drawCoins();
    this.showNearby(dt);
  }

  /** Sections and props far from the runner are skipped; a struck obstacle is knocked clear and tips over. */
  private showNearby(dt: number) {
    for (const { s, object } of this.scenery) { const d = bay.ahead(s, this.s); object.visible = d > -14 && d < VIEW; }
    for (const p of this.props) {
      if (p.fall >= 0) p.fall = Math.min(1, p.fall + dt * 1.5);
      const k = Math.max(0, p.fall), slide = 1 - (1 - k) ** 2;
      if (!p.object.visible) continue;
      bay.place(p.object, PLACES.runStart + this.obstacleAt[p.index] + slide * 5.2, p.lane * LANE_WIDTH + slide * (this.x > p.lane * LANE_WIDTH ? -1.1 : 1.1), Math.sin(k * Math.PI) * 0.9);
      p.object.rotation.order = 'YXZ';
      p.object.rotation.x = -slide * Math.PI * 0.5;
      p.object.rotation.z = slide * 0.5;
    }
  }

  private advance(dt: number) {
    const { course } = this;
    this.time += dt;
    // A hit costs a moment of pace, then the runner catches back up to the course timing.
    this.slowed = Math.max(0, this.slowed - dt);
    this.lag = this.slowed > 0 ? this.lag + dt * 3.2 : Math.max(0, this.lag - dt * 1.3);

    const before = this.distance;
    if (this.time < course.finishAt) this.distance = Math.max(before, course.distance(this.time) - this.lag);
    else {
      const t = Math.min(STOP_SECONDS, this.time - course.finishAt), v = courseSpeed(course, course.finishAt);
      this.distance = Math.max(before, this.finish + v * t - (v * t * t) / (2 * STOP_SECONDS));
    }
    this.speed = (this.distance - before) / dt;
    this.s = PLACES.runStart + this.distance;
    if (!this.crossed) { this.collect(before); this.collide(before); }

    const next = course.sections[this.section + 1];
    if (next && !this.crossed && this.distance >= course.distance(next.at)) { this.section++; this.events.section(this.section, next.name); }
    if (!this.crossed && this.time >= course.finishAt) {
      this.crossed = true;
      const f = bay.at(this.s + 5);
      this.effects.celebrate(this.at.set(f.x, 0, f.z));
      this.events.finished();
    }
    if (!this.ended && this.time >= course.seconds + 1.4) { this.ended = true; this.events.done(); }
  }

  private passed(before: number, target: number) { return before < target && this.distance >= target; }

  private collect(before: number) {
    this.course.coins.forEach((c, i) => {
      if (this.taken.has(i) || !this.passed(before, this.coinAt[i] - 0.25)) return;
      if (Math.abs(this.x - c.x) > 1.6 || Math.abs(this.athlete.height + 1.1 - c.y) > 1.05) return;
      this.taken.add(i);
      this.coins++;
      this.score += COIN_POINTS;
      const f = bay.at(PLACES.runStart + this.coinAt[i], c.x);
      this.effects.sparkle(this.at.set(f.x, c.y, f.z));
      audio.coin();
      this.events.score(COIN_POINTS);
    });
  }

  private collide(before: number) {
    this.course.obstacles.forEach((o, i) => {
      if (this.struck.has(i) || !this.passed(before, this.obstacleAt[i] - 0.2)) return;
      if (!o.lanes.some((l) => Math.abs(this.x - l * LANE_WIDTH) < 1.45)) return;
      if ((o.kind === 'hurdle' && this.athlete.height > 0.3) || (o.kind === 'bar' && this.athlete.ducking)) return;
      this.struck.add(i);
      this.hits++;
      const knocked = this.props.filter((p) => p.index === i).sort((a, b) => Math.abs(this.x - a.lane * LANE_WIDTH) - Math.abs(this.x - b.lane * LANE_WIDTH))[0];
      knocked.fall = 0;
      this.score = Math.max(0, this.score - HIT_POINTS);
      this.slowed = 0.5;
      this.athlete.hit();
      audio.play('hit');
      this.events.hit();
    });
  }

  private pose(dt: number, animation = 0) {
    const old = this.x;
    this.x += (this.lane * LANE_WIDTH - this.x) * (1 - Math.exp(-dt * 9));
    bay.place(this.athlete.group, this.s, this.x);
    this.athlete.update(animation, { speed: dt ? this.speed : 0, sideways: dt ? (this.x - old) / dt : 0, celebrate: this.crossed });
  }

  /** The training partner runs a little ahead, clears the course, and leaves the coin lane to the player. */
  private runMate(dt: number, animation: number) {
    const p = this.partner, { course } = this, lead = 0.45 + (PARTNER_LEAD - 0.45) * Math.min(1, this.time / 7) ** 0.8, t = this.time + lead, before = p.distance;
    if (dt) {
      const d = course.distance(Math.min(t, course.seconds + 20)), past = d - this.finish;
      p.distance = Math.max(before, past > 0 ? this.finish + 10 * (1 - Math.exp(-past / 10)) : d);
      const o = course.obstacles.find((x) => x.at > t - 0.1), coin = course.coins.find((c) => c.at > t), taken = coin ? Math.round(coin.x / LANE_WIDTH) : 0;
      if (o && o.at - t < 2) {
        const open = ([-1, 0, 1] as Lane[]).filter((l) => !o.lanes.includes(l));
        if (o.kind === 'barrier' && !open.includes(p.lane)) p.lane = open[0];
        if (o.lanes.includes(p.lane) && o.at - t < 0.36 && o.at > t) { if (o.kind === 'hurdle') this.mate.jump(); else if (o.kind === 'bar') this.mate.duck(); }
      } else if (p.lane === taken) p.lane = taken === 1 ? 0 : 1;
    }
    const old = p.x;
    p.x += (p.lane * LANE_WIDTH - p.x) * (1 - Math.exp(-dt * 4.5));
    bay.place(this.mate.group, PLACES.runStart + p.distance, p.x);
    const speed = dt ? (p.distance - before) / dt : 0;
    this.mate.update(animation, { speed, sideways: dt ? (p.x - old) / dt : 0, celebrate: this.crossed && speed < 1.5 });
  }

  private drawCoins() {
    const spin = performance.now() * 0.0032, glow = this.coinGlow.geometry.attributes.position as THREE.BufferAttribute;
    let shown = 0;
    this.course.coins.forEach((c, i) => {
      const s = PLACES.runStart + this.coinAt[i], d = this.coinAt[i] - this.distance;
      if (d < -6 || d > 110 || this.taken.has(i)) return;
      bay.place(this.o, s, c.x, c.y + Math.sin(spin * 1.1 + i * 0.5) * 0.07, Math.sin(spin * 0.8 + i * 0.22) * 0.75);
      this.o.updateMatrix();
      glow.setXYZ(shown, this.o.position.x, this.o.position.y, this.o.position.z);
      this.coinMesh.setMatrixAt(shown++, this.o.matrix);
    });
    this.coinMesh.count = shown;
    this.coinMesh.instanceMatrix.needsUpdate = glow.needsUpdate = true;
    this.coinGlow.geometry.setDrawRange(0, shown);
  }
}
