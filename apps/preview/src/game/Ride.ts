import * as THREE from 'three';
import { audio } from '../core/audio';
import { coast, PLACES } from '../world/path';
import { GROUND } from './Athlete';
import type { Cyclist } from './Cyclist';
import type { Effects } from './effects';
import { MAX_RPM, paceSpeed, paceState, RIDE_SECONDS, ridePoints } from './pace';
import { arch, finishLine } from './props';

export interface RideEvents { checkpoint(index: number, name: string): void; finished(): void; done(): void }
export const CHECKPOINTS = [{ name: 'Marina Barrage', at: 214 }, { name: 'Gardens by the Bay', at: 420 }];
const TYPICAL_DISTANCE = 580;
const FINAL_STRETCH = 8;

export class Ride {
  readonly group = new THREE.Group();
  time = 0;
  rpm = 0;
  speed = 0;
  distance = 0;
  zoneSeconds = 0;
  reached = 0;
  crossed = false;
  pedal: -1 | 0 | 1 = 0;
  /** Pace measured by the camera, or null when the keyboard sets it. */
  measured: number | null = null;
  private ended = false;
  private finish: THREE.Group;
  private finishAt = 0;
  private at = new THREE.Vector3();

  constructor(private cyclist: Cyclist, private effects: Effects, private events: RideEvents) {
    CHECKPOINTS.forEach((c, i) => this.group.add(coast.place(arch(c.name.toUpperCase(), `CHECKPOINT ${i + 1} OF 2`, i ? '#7a3f97' : '#00968f'), PLACES.rideStart + c.at)));
    this.group.add(coast.place(arch('SINGAPORE CITY RIDE', 'START', '#09213f'), PLACES.rideStart + 5));
    this.finish = arch('FINISH', '', '#ff624d', true);
    this.finish.add(finishLine());
    this.finish.visible = false;
    this.group.add(this.finish);
  }

  get s() { return PLACES.rideStart + this.distance; }
  get score() { return ridePoints(this.zoneSeconds); }
  get pace() { return paceState(this.rpm); }
  get next() { return CHECKPOINTS[this.reached]?.name ?? 'Finish'; }
  get progress() {
    if (!this.finishAt) return Math.min(0.92, this.distance / TYPICAL_DISTANCE);
    const from = Math.min(0.92, (this.finishAt - this.speed * FINAL_STRETCH) / TYPICAL_DISTANCE), k = Math.min(1, Math.max(0, 1 - (RIDE_SECONDS - this.time) / FINAL_STRETCH));
    return from + (1 - from) * k;
  }
  static marker(i: number) { return CHECKPOINTS[i].at / TYPICAL_DISTANCE; }

  reset() {
    this.time = this.rpm = this.speed = this.distance = this.zoneSeconds = this.reached = this.pedal = this.finishAt = 0;
    this.crossed = this.ended = this.finish.visible = false;
    this.effects.clear();
    this.place(0);
  }

  update(dt: number, running: boolean) {
    if (running) this.advance(dt);
    this.place(dt, running);
  }

  private advance(dt: number) {
    this.time += dt;
    if (!this.crossed) {
      const change = this.measured !== null && !this.pedal ? THREE.MathUtils.clamp((this.measured - this.rpm) * 2.6, -48, 48) : this.pedal > 0 ? 24 : this.pedal < 0 ? -30 : -1.4;
      this.rpm = THREE.MathUtils.clamp(this.rpm + change * dt, 0, MAX_RPM);
      if (this.pace.inZone) this.zoneSeconds += Math.min(dt, RIDE_SECONDS - (this.time - dt));
    } else this.rpm = Math.max(0, this.rpm - 55 * dt);

    if (!this.finishAt) this.speed += (paceSpeed(this.rpm) - this.speed) * (1 - Math.exp(-dt * 1.1));
    else if (this.crossed) this.speed = Math.max(0, this.speed - dt * 5);
    // The finish is set from the rider's own speed, so every ride ends as the clock runs out.
    if (!this.finishAt && this.time >= RIDE_SECONDS - FINAL_STRETCH) {
      this.speed = Math.max(3.5, this.speed);
      this.finishAt = this.distance + this.speed * FINAL_STRETCH;
      coast.place(this.finish, PLACES.rideStart + this.finishAt);
      this.finish.visible = true;
    }
    this.distance += this.speed * dt;
    audio.setWind(this.speed);

    const next = CHECKPOINTS[this.reached];
    if (!this.crossed && next && this.distance >= next.at) { this.reached++; audio.play('checkpoint'); this.events.checkpoint(this.reached, next.name); }
    if (!this.crossed && this.time >= RIDE_SECONDS) {
      this.crossed = true;
      const f = coast.at(this.s + 5);
      this.effects.celebrate(this.at.set(f.x, 0, f.z));
      this.events.finished();
    }
    if (!this.ended && this.time >= RIDE_SECONDS + 2.2) { this.ended = true; audio.setWind(0); this.events.done(); }
  }

  private place(dt: number, running = false) {
    const here = coast.at(this.s), ahead = coast.at(this.s + 6);
    coast.place(this.cyclist.group, this.s, 0.4, GROUND);
    if (this.finish.visible) {
      const grow = Math.min(1, (this.time - (RIDE_SECONDS - FINAL_STRETCH)) * 1.6);
      this.finish.scale.set(1, 1 - (1 - grow) ** 3 || 0.001, 1);
    }
    this.cyclist.update(dt, { rpm: running ? this.rpm : 0, speed: running ? this.speed : 0, turn: ahead.yaw - here.yaw });
  }
}
