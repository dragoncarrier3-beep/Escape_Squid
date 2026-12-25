import * as THREE from 'three';
import { Ponytail } from './Ponytail';

type ClipName = 'idle' | 'run' | 'crouch_in' | 'victory' | 'wave';
/** Ground covered per second by the run at normal playback, in metres. */
const RUN_CLIP_SPEED = 6.1;
export const JUMP_SECONDS = 0.72;
export const DUCK_SECONDS = 0.95;
const JUMP_HEIGHT = 1.25;
/** The track surface lies this far above zero, so feet stand on it rather than in it. */
export const GROUND = 0.052;

/** Motion-captured runner. Movements are blended by weight, so any change of state is smooth. */
export class Athlete {
  readonly group = new THREE.Group();
  private tilt = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private actions = {} as Record<ClipName, THREE.AnimationAction>;
  private weight: Record<ClipName, number> = { idle: 1, run: 0, crouch_in: 0, victory: 0, wave: 0 };
  private bones: Record<string, THREE.Object3D> = {};
  private jumpTime = -1;
  private duckTime = -1;
  private bent: { bone: THREE.Object3D; from: THREE.Quaternion }[] = [];
  private stumble = 0;
  private roll = 0;
  private hop = 0;
  private tempo: number;
  /** Falls from 1 to 0 after landing, while the knees and hips take up the impact. */
  private absorb = 0;
  private ponytail?: Ponytail;
  onFootstep?: () => void;
  onLand?: () => void;
  private stride = 0;

  constructor(model: THREE.Object3D, clips: THREE.AnimationClip[], { longHair = false, tempo = 1, phase = 0 } = {}) {
    this.tempo = tempo;
    model.scale.setScalar(0.01);
    model.rotation.y = Math.PI;
    model.traverse((o) => {
      this.bones[o.name] = o;
      if ((o as THREE.Mesh).isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }
    });
    this.tilt.add(model);
    this.group.add(this.tilt);
    this.mixer = new THREE.AnimationMixer(model);
    for (const name of Object.keys(this.weight) as ClipName[]) {
      const a = this.mixer.clipAction(clips.find((c) => c.name === name)!);
      a.play();
      a.setEffectiveWeight(this.weight[name]);
      this.actions[name] = a;
    }
    // Runners side by side should not step in perfect unison.
    this.actions.run.time = phase * this.actions.run.getClip().duration;
    this.actions.crouch_in.paused = true;
    this.actions.crouch_in.time = 1.3;
    if (longHair) {
      this.mixer.update(0);
      this.ponytail = new Ponytail(this.bones.Bip01_Head, this.group);
      this.group.add(this.ponytail.group);
    }
  }

  get jumping() { return this.jumpTime >= 0; }
  get ducking() { return this.duckTime >= 0; }
  get height() { return this.jumping ? 4 * JUMP_HEIGHT * (this.jumpTime / JUMP_SECONDS) * (1 - this.jumpTime / JUMP_SECONDS) : 0; }

  jump() { if (this.jumping || this.ducking) return false; this.jumpTime = 0; return true; }
  duck() { if (this.jumping) return false; this.duckTime = 0; return true; }
  hit() { this.stumble = 1; }
  reset() {
    this.jumpTime = this.duckTime = -1;
    this.stumble = this.roll = 0;
  }

  update(dt: number, state: { speed: number; sideways: number; celebrate: boolean; greet?: boolean }) {
    if (this.jumping && (this.jumpTime += dt) >= JUMP_SECONDS) { this.jumpTime = -1; this.absorb = 1; this.onLand?.(); }
    if (this.ducking && (this.duckTime += dt) >= DUCK_SECONDS) this.duckTime = -1;
    this.stumble = Math.max(0, this.stumble - dt * 1.25);

    const moving = Math.min(1, state.speed / 2.5);
    const crouch = this.ducking ? 0.8 : 0;
    const target: Record<ClipName, number> = {
      victory: state.celebrate ? 1 - moving : 0,
      wave: state.greet ? 1 - moving : 0,
      idle: state.celebrate || state.greet ? 0 : 1 - moving,
      run: moving * (1 - crouch),
      crouch_in: moving * crouch,
    };
    if (!state.greet && this.weight.wave < 0.01) this.actions.wave.time = 0;
    const k = 1 - Math.exp(-dt * (moving > 0.05 ? 13 : 5));
    let total = 0;
    for (const n of Object.keys(target) as ClipName[]) total += this.weight[n] += (target[n] - this.weight[n]) * k;
    for (const n of Object.keys(target) as ClipName[]) this.actions[n].setEffectiveWeight(this.weight[n] / total);

    const run = this.actions.run, cycle = run.getClip().duration;
    if (this.jumping) {
      // Hold the airborne part of the stride: leading knee up, trailing leg behind.
      const aim = cycle * 0.5, gap = ((aim - run.time + cycle * 1.5) % cycle) - cycle / 2;
      run.timeScale = 0;
      run.time = (run.time + gap * (1 - Math.exp(-dt * 16)) + cycle) % cycle;
    } else run.timeScale = Math.max(0.6, (state.speed / RUN_CLIP_SPEED) * this.tempo);
    // The mixer skips bones whose clip value has not changed, so undo last frame's extra bends first.
    for (const { bone, from } of this.bent) bone.quaternion.copy(from);
    this.bent = [];
    this.mixer.update(dt);

    const air = this.jumping ? Math.sin((this.jumpTime / JUMP_SECONDS) * Math.PI) : 0;
    const bend = (name: string, angle: number) => {
      if (!angle) return;
      const bone = this.bones[name];
      this.bent.push({ bone, from: bone.quaternion.clone() });
      bone.rotateOnAxis(new THREE.Vector3(0, 0, 1), angle);
    };
    this.absorb = Math.max(0, this.absorb - dt * 4.2);
    const give = Math.sin(this.absorb * Math.PI) * (moving > 0.2 ? 1 : 0), load = this.jumping ? Math.max(0, 1 - this.jumpTime / 0.12) : 0, sink = Math.max(give, load);
    for (const side of ['L', 'R']) { bend(`Bip01_${side}_Thigh`, sink * 0.2); bend(`Bip01_${side}_Calf`, sink * -0.4); }
    bend('Bip01_R_Thigh', air * 0.75); bend('Bip01_R_Calf', air * -0.45); bend('Bip01_L_Calf', air * -0.7);
    this.hop += dt;
    this.group.position.y = GROUND + this.height + this.weight.victory * Math.abs(Math.sin((this.hop * Math.PI) / 0.8)) * 0.09 - give * 0.055;

    const lean = THREE.MathUtils.clamp(state.sideways * -0.045, -0.3, 0.3);
    this.roll += (lean - this.roll) * (1 - Math.exp(-dt * 11));
    const s = this.stumble;
    this.tilt.rotation.set(-0.12 * moving - Math.sin(s * Math.PI) * 0.42, this.roll * 0.9, this.roll + Math.sin(s * 14) * s * 0.12);

    this.ponytail?.update(dt);

    if (!this.jumping && state.speed > 2) {
      const half = Math.floor((run.time / cycle) * 2);
      if (half !== this.stride) { this.stride = half; this.onFootstep?.(); }
    }
  }
}
