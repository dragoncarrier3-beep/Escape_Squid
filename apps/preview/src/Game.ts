import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { CAMERA_MESSAGE, MotionCamera, type CameraKind, type CameraState } from './camera/MotionCamera';
import type { PedalReading } from './camera/cadence';
import type { Gesture } from './camera/gestures';
import type { Assets } from './core/assets';
import { audio } from './core/audio';
import { Athlete, GROUND } from './game/Athlete';
import { COURSES, type Course } from './game/course';
import { Cyclist } from './game/Cyclist';
import { Effects } from './game/effects';
import { RIDE_SECONDS } from './game/pace';
import { Ride } from './game/Ride';
import { Run, type RunEvents } from './game/Run';
import type { Ui } from './ui/Ui';
import { dress } from './world/crowd';
import { bay, coast, PLACES, type Route } from './world/path';
import { World } from './world/World';

type Mode = 'menu' | 'run' | 'ride';
type Phase = 'idle' | 'countdown' | 'playing' | 'results';
const COUNT_SECONDS = 3;
const LOST_PAUSE_SECONDS = 2;
const MENU_AT = PLACES.merlion - 25;

/** Film-style grade on top of the ACES curve: richer colour, warm highlights and a little more contrast. */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = mix( vec3( l ), c, 1.2 ) * mix( vec3( 0.97, 0.99, 1.05 ), vec3( 1.05, 1.0, 0.93 ), smoothstep( 0.1, 0.8, l ) );
  c = clamp( c, 0.0, 1.0 );
  return mix( c, c * c * ( 3.0 - 2.0 * c ), 0.42 );
}`);

/** The male athlete in a yellow top and dark shorts, moving with the same recorded motion as the runner. */
function trainingPartner(assets: Assets) {
  const model = clone(assets.rider.scene);
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh, material = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!mesh.isSkinnedMesh || material?.name !== 'body') return;
    mesh.material = material.clone();
    (mesh.material as THREE.MeshStandardMaterial).map = dress(material.map!, { who: 'rider', clip: '', at: 0, to: 0, beat: 0, top: [255, 204, 20], legs: [34, 44, 82], sleeves: true });
  });
  return model;
}

/** The hero's corrected run, with the hips raised to suit the partner's longer legs. */
function partnerClips(assets: Assets) {
  return assets.hero.animations.map((c) => {
    const clip = c.clone(), hips = clip.tracks.find((t) => t.name === 'Bip01.position');
    if (hips) hips.values = hips.values.map((v, i) => (i % 3 === 1 ? (v - 2.8) / 0.945 : v));
    return clip;
  });
}

export class Game {
  mode: Mode = 'menu';
  phase: Phase = 'idle';
  paused = false;
  run: Run;
  readonly runs: Record<Course['id'], Run>;
  readonly ride: Ride;
  readonly motion = new MotionCamera();
  readonly renderer: THREE.WebGLRenderer;
  private world: World;
  private athlete: Athlete;
  private mate: Athlete;
  private cyclist: Cyclist;
  private effects = new Effects();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 3600);
  private target = new THREE.Vector3();
  private time = 0;
  private last = 0;
  private counter = 0;
  private cameraMode = false;
  private cameraKind: CameraKind = 'run';
  private lostFor = 0;
  private stopPreview: (() => void) | null = null;
  private slowFrames = { time: 0, frames: 0, level: 0, slow: 0 };
  private finishedFor = 0;

  constructor(canvas: HTMLCanvasElement, assets: Assets, private ui: Ui) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.CustomToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.world = new World(r, assets);
    this.athlete = new Athlete(assets.hero.scene, assets.hero.animations, { longHair: true });
    this.mate = new Athlete(trainingPartner(assets), partnerClips(assets), { tempo: 0.955, phase: 0.27 });
    this.cyclist = new Cyclist(assets.rider);
    const events: RunEvents = {
      score: (n) => ui.points(n),
      hit: () => { ui.points(-20); ui.flash(); },
      section: (_, name) => { audio.play('checkpoint'); ui.toast(name); },
      finished: () => audio.play('finish'),
      done: () => this.showRunResults(),
    };
    this.runs = { full: new Run(COURSES.full, this.athlete, this.mate, this.effects, events), quick: new Run(COURSES.quick, this.athlete, this.mate, this.effects, events) };
    this.run = this.runs.full;
    this.ride = new Ride(this.cyclist, this.effects, {
      checkpoint: (i, name) => ui.toast(`Checkpoint ${i}/2 • ${name}`, 3600),
      finished: () => audio.play('finish'),
      done: () => { this.phase = 'results'; audio.setMusic('results'); this.stopPreview?.(); this.stopPreview = null; ui.rideResults(this.ride, this.cameraMode, { again: () => void ui.transition(() => this.beginRide(this.cameraMode)), menu: () => void ui.transition(() => this.openMenu()) }); },
    });
    this.world.scene.add(this.athlete.group, this.mate.group, this.cyclist.group, this.runs.full.group, this.runs.quick.group, this.ride.group, this.effects.group);
    this.motion.onGesture = (g) => this.gesture(g);
    this.motion.onPace = (p) => this.bodyPace(p);
    this.motion.onHands = (progress, done) => this.handsUp(progress, done);
    this.motion.onState = (s) => this.cameraState(s);
    addEventListener('resize', this.resize);
    addEventListener('keydown', this.keyDown);
    addEventListener('keyup', this.keyUp);
    addEventListener('blur', this.pauseForFocus);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pauseForFocus(); audio.suspend(); } else if (!this.paused) audio.resume(); });
    addEventListener('pagehide', () => this.motion.stop());
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.pause(); });
    this.resize();
  }

  /** Compiles every material before the scene is revealed, so nothing stutters on first sight. */
  async prepare() {
    this.openMenu();
    this.run.group.visible = this.ride.group.visible = this.cyclist.group.visible = this.mate.group.visible = true;
    this.world.update(0, bay, MENU_AT, this.camera.position);
    await this.renderer.compileAsync(this.world.scene, this.camera);
    for (const [route, s] of [[bay, PLACES.runStart], [bay, PLACES.sands], [bay, PLACES.helixFrom + 60], [coast, PLACES.barrage], [coast, PLACES.gardens], [bay, MENU_AT]] as [Route, number][]) {
      const f = route.at(s - 8);
      this.camera.position.set(f.x, 4, f.z);
      this.world.update(0, route, s, this.camera.position);
      this.camera.rotation.set(0, f.yaw, 0);
      this.renderer.render(this.world.scene, this.camera);
      await new Promise((r) => setTimeout(r));
    }
    this.openMenu();
  }

  start() { this.last = performance.now(); this.renderer.setAnimationLoop(this.frame); }

  // ---------- screens ----------

  openMenu = () => {
    this.leaveCamera();
    this.mode = 'menu'; this.phase = 'idle'; this.paused = false;
    audio.setWind(0); audio.setMusic('menu');
    this.run.reset(); this.ride.reset();
    this.runs.full.group.visible = this.runs.quick.group.visible = this.ride.group.visible = this.mate.group.visible = false;
    this.athlete.group.visible = this.cyclist.group.visible = true;
    bay.place(this.athlete.group, MENU_AT + 4.3, 1.0, 0, Math.PI + 0.42);
    this.placeCamera(0, true);
    this.ui.menu({ run: () => void this.ui.transition(this.openRunIntro), ride: () => void this.ui.transition(this.openRideIntro), help: () => this.ui.help(() => this.ui.closeOverlay()) });
  };

  private openRunIntro = () => {
    this.leaveCamera();
    this.stage('run');
    this.ui.runIntro(this.run.course.id, { choose: (id) => { this.run = this.runs[id]; this.stage('run'); }, keyboard: () => void this.ui.transition(() => this.beginRun(false)), camera: () => void this.ui.transition(() => this.openCamera('run')), back: () => void this.ui.transition(this.openMenu) });
  };
  private openRideIntro = () => {
    this.leaveCamera();
    this.stage('ride');
    this.ui.rideIntro({ camera: () => void this.ui.transition(() => this.openCamera('ride')), keyboard: () => void this.ui.transition(() => this.beginRide()), back: () => void this.ui.transition(this.openMenu) });
  };

  private openCamera = (kind: CameraKind) => {
    void this.motion.preload().catch(() => { /* reported when the player enables the camera */ });
    this.cameraKind = kind;
    const canvas = this.ui.cameraIntro(kind, { enable: () => void this.enableCamera(canvas), keyboard: () => this.cameraActions().keyboard(), back: () => void this.ui.transition(kind === 'run' ? this.openRunIntro : this.openRideIntro) });
  };
  private async enableCamera(canvas: HTMLCanvasElement) {
    if (this.motion.active || this.motion.state === 'starting') return;
    this.stopPreview?.();
    this.stopPreview = this.motion.show(canvas);
    try { await this.motion.start(this.cameraKind); } catch (error) {
      const name = (error as DOMException).name;
      this.leaveCamera();
      const detail = name === 'NotAllowedError' ? 'The camera is blocked. You can allow it from the address bar, or play now with the keyboard.'
        : name === 'NotFoundError' ? 'No camera was found on this computer.' : 'The camera could not start. It may be in use by another app.';
      this.ui.cameraStatus('Continue with keyboard', detail, false, this.cameraActions());
    }
  }
  private cameraActions() {
    return {
      start: () => void this.ui.transition(() => (this.cameraKind === 'run' ? this.beginRun(true) : this.beginRide(true))),
      keyboard: () => { this.leaveCamera(); void this.ui.transition(() => (this.cameraKind === 'run' ? this.beginRun(false) : this.beginRide())); },
      again: () => this.motion.recalibrate(),
    };
  }
  private cameraState(state: CameraState) {
    if (this.cameraMode) {
      if (state === 'ready') this.ui.cameraLine('Tracking you', 'on');
      else if (state !== 'off') this.ui.cameraLine(state === 'lost' ? CAMERA_MESSAGE.lost : CAMERA_MESSAGE[state], state === 'lost' ? 'off' : 'wait');
      return;
    }
    if (state === 'off') return;
    const detail: Partial<Record<CameraState, string>> = {
      starting: 'Allow the camera if your browser asks. The first start can take a few seconds.', 'no-body': 'Stand where the camera can see you.',
      partial: 'Your head, shoulders and hips need to be in view.', 'hold-still': 'Stand upright and relaxed for a moment.',
      ready: this.cameraKind === 'run' ? 'Try a lean to each side. Then raise both hands to start.' : 'Pedal to try it. Then raise both hands to start.', lost: 'Step back into view.',
    };
    this.ui.cameraStatus(CAMERA_MESSAGE[state], detail[state] ?? '', state === 'ready', this.cameraActions());
  }
  private gesture(g: Gesture) {
    if (this.mode !== 'run') return;
    if (this.phase === 'idle') { if (!this.cameraMode) this.trial(g); return; }
    if (this.paused || this.phase !== 'playing') return;
    if (g === 'left') this.run.steer(-1); else if (g === 'right') this.run.steer(1); else if (g === 'jump') this.run.jump(); else this.run.duck();
  }
  /** The pedalling rhythm read from the head and shoulders sets the pace of the ride. */
  private bodyPace(p: PedalReading) {
    if (this.phase === 'idle' && !this.cameraMode) { if (p.status === 'pedalling') this.ui.cameraDetail(`Your pace: about ${Math.round(p.rpm)} RPM. Raise both hands to start.`); return; }
    if (this.mode !== 'ride' || !this.cameraMode) return;
    if (p.status === 'pedalling') this.ride.measured = p.rpm;
    else if (p.status !== 'warming-up') this.ride.measured = 0;
  }
  /** Both hands held up is the player's button: start, pause, continue and play again without touching the computer. */
  private handsUp(progress: number, done: boolean) {
    this.ui.hands(progress);
    if (!done || !this.motion.active) return;
    audio.play('click');
    if (this.phase === 'results') void this.ui.transition(() => (this.mode === 'run' ? this.beginRun(true) : this.beginRide(true)));
    else if (this.phase === 'idle' && !this.cameraMode) { if (this.motion.state === 'ready') this.cameraActions().start(); }
    else if (this.paused) this.resume();
    else if (this.active) this.pause();
  }
  /** Shows the player which movement was just read, before the race starts. */
  private trial(g: Gesture) {
    this.ui.cameraStatus({ left: 'Lean left', right: 'Lean right', jump: 'Jump', duck: 'Crouch' }[g], 'Got it. Stand upright before the next move. Raise both hands to start.', true, this.cameraActions());
    audio.play('gear');
  }
  private leaveCamera() {
    this.cameraMode = false;
    this.lostFor = 0;
    this.ride.measured = null;
    this.ui.hands(0);
    this.stopPreview?.();
    this.stopPreview = null;
    if (this.motion.state !== 'off') this.motion.stop();
    this.ui.removeCamera();
  }

  private stage(mode: 'run' | 'ride') {
    this.mode = mode; this.phase = 'idle'; this.paused = false; this.finishedFor = 0;
    this.run.reset(); this.ride.reset();
    for (const r of [this.runs.full, this.runs.quick]) r.group.visible = mode === 'run' && r === this.run;
    this.athlete.group.visible = this.mate.group.visible = mode === 'run';
    this.ride.group.visible = this.cyclist.group.visible = mode === 'ride';
    this.placeCamera(0, true);
  }
  private beginRun(camera: boolean) {
    this.stage('run');
    this.cameraMode = camera && this.motion.active;
    if (!this.cameraMode) this.leaveCamera();
    const canvas = this.ui.runHud(this.run.course, this.cameraMode, { pause: () => this.pause(), cameraOff: () => { this.leaveCamera(); this.ui.toast('Camera off. Use the arrow keys'); } });
    this.resize();
    if (canvas) { this.stopPreview?.(); this.stopPreview = this.motion.show(canvas); this.cameraState(this.motion.state); }
    this.countdown();
  }
  private beginRide(camera = false) {
    this.stage('ride');
    this.cameraMode = camera && this.motion.active;
    if (!this.cameraMode) this.leaveCamera(); else this.ride.measured = 0;
    const canvas = this.ui.rideHud([Ride.marker(0), Ride.marker(1)], this.cameraMode, { pause: () => this.pause(), cameraOff: () => { this.leaveCamera(); this.ui.toast('Camera off. Use the arrow keys'); } });
    this.resize();
    if (canvas) { this.stopPreview?.(); this.stopPreview = this.motion.show(canvas); this.cameraState(this.motion.state); }
    this.countdown();
  }
  private countdown() { this.phase = 'countdown'; this.counter = COUNT_SECONDS + 0.45; audio.setMusic('play'); }

  private showRunResults() {
    this.phase = 'results';
    audio.setMusic('results');
    this.stopPreview?.();
    this.stopPreview = null;
    this.ui.runResults(this.run, this.cameraMode, { again: () => void this.ui.transition(() => this.beginRun(this.cameraMode)), ride: () => void this.ui.transition(this.openRideIntro), menu: () => void this.ui.transition(this.openMenu) });
  }

  private isPlaying() { return this.phase === 'playing'; }

  // ---------- pause ----------

  private get active() { return this.phase === 'countdown' || this.phase === 'playing'; }
  private pauseForFocus = () => { this.ride.pedal = 0; if (this.active) this.pause(); };
  pause() {
    if (!this.active || this.paused) return;
    this.paused = true;
    audio.setWind(0);
    audio.suspend();
    const restart = () => { this.resume(); void this.ui.transition(() => (this.mode === 'run' ? this.beginRun(this.cameraMode) : this.beginRide(this.cameraMode))); };
    this.ui.paused(this.cameraMode, { resume: () => this.resume(), restart, menu: () => { audio.resume(); void this.ui.transition(this.openMenu); } });
  }
  resume() { this.paused = false; this.ui.closeOverlay(); audio.resume(); this.last = performance.now(); }

  // ---------- input ----------

  private keyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (this.active && [' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k) && !this.paused) e.preventDefault();
    if (k === 'ArrowUp' && this.mode === 'ride') this.ride.pedal = 1;
    if (k === 'ArrowDown' && this.mode === 'ride') this.ride.pedal = -1;
    if (e.repeat) return;
    if (k === 'm' || k === 'M') { audio.toggleMute(); this.ui.syncMute(); }
    else if (k === 'f' || k === 'F') { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {})); }
    else if (k === 'Escape' && this.active) { if (this.paused) this.resume(); else this.pause(); }
    else if (k === 'Escape' && this.mode === 'menu') this.ui.closeOverlay();
    if (this.paused || this.phase !== 'playing' || this.mode !== 'run') return;
    if (k === 'ArrowLeft') this.run.steer(-1); else if (k === 'ArrowRight') this.run.steer(1); else if (k === ' ') this.run.jump(); else if (k === 'ArrowDown') this.run.duck();
  };
  private keyUp = (e: KeyboardEvent) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') this.ride.pedal = 0; };

  // ---------- frame ----------

  private frame = () => {
    const now = performance.now(), raw = (now - this.last) / 1000, dt = Math.min(0.1, raw);
    this.last = now;
    if (!this.paused) this.step(dt);
    this.renderer.render(this.world.scene, this.camera);
    this.watchSpeed(raw);
  };

  step(dt: number) {
    this.time += dt;
    // Nobody should lose points because they stepped out of the picture.
    this.lostFor = this.cameraMode && this.active && this.motion.state === 'lost' ? this.lostFor + dt : 0;
    if (this.lostFor > LOST_PAUSE_SECONDS) { this.lostFor = 0; this.pause(); return; }
    if (this.phase === 'countdown') {
      const before = Math.ceil(this.counter);
      this.counter -= dt;
      const after = Math.ceil(this.counter);
      if (after !== before && after <= COUNT_SECONDS) {
        if (after > 0) { this.ui.count(String(after)); audio.count(false); }
        else { this.ui.count('GO!'); audio.count(true); this.phase = 'playing'; }
      }
    }
    const playing = this.isPlaying();
    if (this.mode === 'run') {
      this.run.update(dt, playing || this.phase === 'results');
      // Read the phase again: the update above may just have ended the race and closed the display.
      if (this.isPlaying()) this.ui.updateRun(this.run, this.cameraMode);
      if (this.run.crossed) this.finishedFor += dt;
    } else if (this.mode === 'ride') {
      this.ride.update(dt, playing || this.phase === 'results');
      if (this.isPlaying()) this.ui.updateRide(this.ride, RIDE_SECONDS - this.ride.time);
      if (this.ride.crossed) this.finishedFor += dt;
    } else {
      this.athlete.update(dt, { speed: 0, sideways: 0, celebrate: false, greet: this.time % 15 > 2 && this.time % 15 < 7 });
      // The cyclist rides past every so often instead of balancing on the spot.
      const speed = 4.4, along = ((this.time * speed) % 120) - 7;
      bay.place(this.cyclist.group, MENU_AT + along, -3, GROUND);
      this.cyclist.update(dt, { rpm: 64, speed, turn: 0 });
    }
    this.effects.update(dt);
    this.placeCamera(dt);
    this.world.update(this.time, this.route, this.mode === 'menu' ? MENU_AT : this.mode === 'run' ? this.run.s : this.ride.s, this.camera.position);
  }

  private get route(): Route { return this.mode === 'ride' ? coast : bay; }

  private placeCamera(dt: number, snap = false) {
    const c = this.camera, route = this.route, want = new THREE.Vector3(), look = new THREE.Vector3();
    const put = (v: THREE.Vector3, s: number, side: number, y: number) => { const f = route.at(s, side * route.hand); v.set(f.x, y, f.z); };
    let fov = 60;
    // A brighter light from the camera whenever we look at her face.
    this.world.fill.intensity = this.mode === 'menu' || this.phase === 'countdown' ? 3.6 : 1.85;
    if (this.mode === 'menu') {
      const t = this.time * 0.13;
      put(want, MENU_AT + Math.sin(t) * 0.7, 3.6 + Math.cos(t * 0.8) * 0.4, 1.75 + Math.sin(t * 1.3) * 0.1);
      put(look, MENU_AT + 30, -2.2, 4.6);
      fov = innerWidth > 860 ? 56 : 66;
    } else {
      const s = this.mode === 'run' ? this.run.s : this.ride.s, x = this.mode === 'run' ? this.run.x : 0.4;
      const intro = this.phase === 'countdown' ? THREE.MathUtils.smoothstep(this.counter, 0.6, COUNT_SECONDS) : this.phase === 'idle' ? 1 : 0;
      const outro = THREE.MathUtils.smoothstep(this.finishedFor, 0.1, 2.2);
      const offset = this.mode === 'run' ? 0 : 1.3;
      const riding = this.mode === 'ride';
      put(want, s - (riding ? 5.3 : 2.75) - (riding ? 0 : intro * 0.75), x * 0.8 + offset + (riding ? 0 : 0.42) + intro * 2.4, (riding ? 2.7 : 2.5) - intro * 0.6);
      // The ride aims a little lower, which keeps the cyclist clear of the pace gauge.
      put(look, s + 9, x * 0.62 + offset * 0.35, riding ? 0.35 : 0.45);
      if (this.mode === 'run') fov = 62 + Math.max(0, this.run.speed - 6.7) * 3;
      // The race opens on the runner's face, then the camera swings round behind her.
      const meet = this.mode === 'run' && this.phase === 'countdown' ? THREE.MathUtils.smoothstep(this.counter, 1.0, 2.7) : 0;
      if (meet > 0) {
        const front = new THREE.Vector3(), eyes = new THREE.Vector3(), round = new THREE.Vector3();
        put(front, s + 1.75, x - 0.5, 1.66);
        put(eyes, s, x - 0.6 * meet, 1.5);
        put(round, s - 0.2, x - 2.9, 1.8);
        want.lerp(front, meet).lerp(round, Math.sin(meet * Math.PI) * 0.75);
        look.lerp(eyes, THREE.MathUtils.smoothstep(meet, 0, 0.16));
        fov = THREE.MathUtils.lerp(fov, 40, meet);
      }
      this.run.showCoins(meet < 0.12);
      if (outro > 0) {
        const w2 = new THREE.Vector3(), l2 = new THREE.Vector3();
        put(w2, s + 5.2, x - 2.4, 1.75);
        put(l2, s - 1, x + (innerWidth > 860 ? -2.1 : 0), 1.25);
        want.lerp(w2, outro); look.lerp(l2, outro);
        // Swing around the player rather than through them.
        const f = route.at(s, (x - 3.4) * route.hand);
        want.lerp(new THREE.Vector3(f.x, 2.2, f.z), Math.sin(outro * Math.PI) * 0.6);
      }
    }
    const k = snap || !dt || this.mode === 'menu' ? 1 : 1 - Math.exp(-dt * 11);
    if (snap) { c.position.copy(want); this.target.copy(look); } else {
      // Follow forward motion exactly and ease only the rest, so pace changes never feel laggy.
      c.position.lerp(want, k);
      this.target.lerp(look, k);
    }
    c.lookAt(this.target);
    if (Math.abs(c.fov - fov) > 0.01) { c.fov += (fov - c.fov) * (snap ? 1 : 1 - Math.exp(-dt * 3)); c.updateProjectionMatrix(); }
  }

  private resize = () => {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * [1, 0.85, 0.7, 0.6][this.slowFrames.level] * (this.cameraMode ? 0.85 : 1));
    this.renderer.setSize(innerWidth, innerHeight);
  };

  /** Lowers render resolution step by step when play stays slow. Brief hitches, such as loading, are ignored. */
  private watchSpeed(raw: number) {
    const w = this.slowFrames;
    if (raw > 0.25 || document.hidden || this.paused) return;
    // Tuning on the menu means the change, which costs one long frame, rarely happens during play.
    if (!this.isPlaying() && this.mode !== 'menu') return;
    w.time += raw; w.frames++;
    if (w.time < 3) return;
    const fps = w.frames / w.time;
    w.time = w.frames = 0;
    w.slow = fps < 38 ? w.slow + 1 : 0;
    if (w.slow >= 2 && w.level < 3) { w.level++; w.slow = 0; this.resize(); }
  }
}
