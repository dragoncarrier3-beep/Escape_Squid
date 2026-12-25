import { useEffect } from 'react';
import { onScoreEvent, useGameStore } from '../stores/gameStore';
import type { Screen } from '../stores/gameStore';

type Scene = 'menu' | 'running' | 'cycling' | 'results';

// Cmaj7 – Am7 – Fmaj7 – G6, voiced low; all audio is synthesized, so no licensing is involved.
const CHORDS = [
  [261.63, 329.63, 392.0, 493.88],
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 329.63],
  [196.0, 246.94, 293.66, 329.63],
];
const BASS = [65.41, 55.0, 43.65, 49.0];

class AudioManager {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private ambienceBus!: GainNode;
  private noise!: AudioBuffer;
  private scene: Scene = 'menu';
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private nextStepTime = 0;
  private step = 0;
  private bikeGain: GainNode | null = null;
  private bikeFilter: BiquadFilterNode | null = null;
  private loopTimer: ReturnType<typeof setInterval> | null = null;
  private nextFootstep = 0;
  private nextTick = 0;

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.ambienceBus = ctx.createGain();
    // Gentle compression keeps stacked effects from clipping.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    comp.connect(this.master);
    [this.musicBus, this.sfxBus, this.ambienceBus].forEach((b) => b.connect(comp));

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.applyVolumes();
    useGameStore.subscribe(() => this.applyVolumes());
    this.startAmbience();
    this.startMusic();
    this.loopTimer = setInterval(() => this.updateLoops(), 50);
  }

  private applyVolumes() {
    if (!this.ctx) return;
    const { isMuted, masterVolume, musicVolume, sfxVolume } = useGameStore.getState();
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(isMuted ? 0 : masterVolume, t, 0.05);
    this.musicBus.gain.setTargetAtTime(musicVolume * 0.32, t, 0.1);
    this.sfxBus.gain.setTargetAtTime(sfxVolume, t, 0.05);
    this.ambienceBus.gain.setTargetAtTime(sfxVolume * 0.35, t, 0.2);
  }

  setScene(scene: Scene) {
    this.scene = scene;
    if (scene !== 'cycling') this.stopBike();
  }

  // ---------- primitives ----------

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.1, delay = 0, bus?: GainNode) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    osc.connect(g).connect(bus ?? this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private noiseBurst(dur: number, freq: number, vol: number, filter: BiquadFilterType = 'lowpass', delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  // ---------- music ----------

  private startMusic() {
    if (!this.ctx) return;
    this.nextStepTime = this.ctx.currentTime + 0.1;
    this.musicTimer = setInterval(() => {
      const ctx = this.ctx!;
      const bpm = this.scene === 'running' || this.scene === 'cycling' ? 116 : 92;
      const stepDur = 60 / bpm / 2;
      while (this.nextStepTime < ctx.currentTime + 0.3) {
        this.scheduleStep(this.step, this.nextStepTime, stepDur);
        this.nextStepTime += stepDur;
        this.step = (this.step + 1) % 32;
      }
    }, 100);
  }

  private scheduleStep(step: number, t: number, stepDur: number) {
    const ctx = this.ctx!;
    const bar = Math.floor(step / 8);
    const chord = CHORDS[bar];
    const inRace = this.scene === 'running' || this.scene === 'cycling';

    if (step % 8 === 0) {
      for (const f of chord) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        osc.detune.value = (Math.random() - 0.5) * 8;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.05, t + 0.4);
        g.gain.linearRampToValueAtTime(0.0, t + stepDur * 8);
        osc.connect(g).connect(this.musicBus);
        osc.start(t);
        osc.stop(t + stepDur * 8 + 0.1);
      }
    }
    if (step % 4 === 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = BASS[bar];
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 3.5);
      osc.connect(g).connect(this.musicBus);
      osc.start(t);
      osc.stop(t + stepDur * 4);
    }
    // Plucked arpeggio; denser during races.
    if (inRace || step % 2 === 0) {
      const note = chord[[0, 2, 1, 3, 2, 1, 3, 2][step % 8]] * 2;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = note;
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 1.6);
      osc.connect(g).connect(this.musicBus);
      osc.start(t);
      osc.stop(t + stepDur * 2);
    }
    // Soft shaker on off-beats in races.
    if (inRace && step % 2 === 1) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 7000;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.03, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.06);
      src.connect(f).connect(g).connect(this.musicBus);
      src.start(t, Math.random());
      src.stop(t + 0.08);
    }
  }

  // ---------- ambience & loops ----------

  private startAmbience() {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0.25;
    // Slow swell imitates waves lapping against the promenade.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.15;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(f).connect(g).connect(this.ambienceBus);
    src.start();
    lfo.start();
  }

  private startBike() {
    if (!this.ctx || this.bikeGain) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    this.bikeFilter = ctx.createBiquadFilter();
    this.bikeFilter.type = 'bandpass';
    this.bikeFilter.Q.value = 1.5;
    this.bikeFilter.frequency.value = 300;
    this.bikeGain = ctx.createGain();
    this.bikeGain.gain.value = 0;
    src.connect(this.bikeFilter).connect(this.bikeGain).connect(this.sfxBus);
    src.start();
  }

  private stopBike() {
    if (this.bikeGain) {
      this.bikeGain.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.1);
      const g = this.bikeGain;
      setTimeout(() => g.disconnect(), 500);
    }
    this.bikeGain = null;
    this.bikeFilter = null;
  }

  private updateLoops() {
    if (!this.ctx) return;
    const s = useGameStore.getState();
    const now = this.ctx.currentTime;
    if (!s.isRacing || s.isPaused) {
      if (this.bikeGain) this.bikeGain.gain.setTargetAtTime(0, now, 0.1);
      return;
    }
    if (this.scene === 'running' && !s.isJumping && now >= this.nextFootstep) {
      this.noiseBurst(0.07, 220, 0.12);
      this.nextFootstep = now + Math.max(0.22, 1.9 / Math.max(s.speed, 1));
    }
    if (this.scene === 'cycling') {
      this.startBike();
      const v = s.cyclingSpeed;
      this.bikeGain!.gain.setTargetAtTime(Math.min(0.12, v / 300), now, 0.15);
      this.bikeFilter!.frequency.setTargetAtTime(200 + v * 22, now, 0.15);
      // Freewheel ticking while coasting.
      if (s.cyclingCadence < 5 && v > 3 && now >= this.nextTick) {
        this.noiseBurst(0.015, 4000, 0.05, 'highpass');
        this.nextTick = now + Math.max(0.04, 2.5 / v);
      }
    }
  }

  // ---------- effects ----------

  playCoin() { this.tone(1318.5, 0.18, 'sine', 0.06); this.tone(1975.5, 0.22, 'sine', 0.04, 0.05); }
  playJump() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.14);
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.22);
  }
  playSlide() { this.noiseBurst(0.25, 900, 0.08, 'bandpass'); }
  playCollision() { this.noiseBurst(0.25, 300, 0.25); this.tone(110, 0.25, 'triangle', 0.12); }
  playCombo() { [880, 1108.7, 1318.5].forEach((f, i) => this.tone(f, 0.16, 'sine', 0.05, i * 0.06)); }
  playCheckpoint() { [784, 987.8, 1174.7, 1568].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.06, i * 0.08)); }
  playCountdown(final = false) { this.tone(final ? 880 : 587.3, final ? 0.5 : 0.2, 'triangle', 0.1); }
  playStart() { this.playCountdown(true); }
  playOrchid() { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => this.tone(f, 0.25, 'sine', 0.05, i * 0.07)); }
  playFinish() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.08, i * 0.14));
    // Crowd-like cheer: a swell of band-passed noise.
    this.noiseBurst(1.6, 1400, 0.12, 'bandpass', 0.3);
  }
  playClick() { this.tone(660, 0.05, 'sine', 0.04); }
  playLaneSwitch() { this.noiseBurst(0.08, 1800, 0.04, 'bandpass'); }
}

export const audioManager = new AudioManager();

function sceneFor(screen: Screen): Scene {
  if (screen === 'game') return 'running';
  if (screen === 'cycling') return 'cycling';
  if (screen === 'results' || screen === 'cycling-results') return 'results';
  return 'menu';
}

/** App-level: unlocks audio on the first user gesture and follows the current screen. */
export function useAudioScene() {
  const screen = useGameStore((s) => s.screen);
  useEffect(() => { audioManager.setScene(sceneFor(screen)); }, [screen]);
  useEffect(() => {
    const unlock = () => audioManager.init();
    const events = ['pointerdown', 'keydown', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, unlock));
    return () => events.forEach((e) => window.removeEventListener(e, unlock));
  }, []);
}

/** Gameplay sound effects driven by store changes and score events. */
export function useAudio() {
  useEffect(() => {
    const unsubScore = onScoreEvent((type) => {
      if (type === 'collision') audioManager.playCollision();
      else if (type === 'golden-orchid' || type === 'destination-token') audioManager.playOrchid();
      else if (type === 'checkpoint' || type === 'race-complete') audioManager.playCheckpoint();
      else audioManager.playCoin();
    });
    const unsubStore = useGameStore.subscribe((s, prev) => {
      if (s.combo > prev.combo && (s.combo === 5 || s.combo === 10 || s.combo === 20)) audioManager.playCombo();
      if (s.lane !== prev.lane && s.isRacing) audioManager.playLaneSwitch();
      if (s.isJumping && !prev.isJumping) audioManager.playJump();
      if (s.isSliding && !prev.isSliding) audioManager.playSlide();
    });
    return () => { unsubScore(); unsubStore(); };
  }, []);
}
