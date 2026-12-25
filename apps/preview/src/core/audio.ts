const FILES = { music: 'music.mp3', step0: 'step0.ogg', step1: 'step1.ogg', step2: 'step2.ogg', step3: 'step3.ogg', jump: 'jump.ogg', land: 'land.ogg', hit: 'hit.ogg', start: 'start.ogg', checkpoint: 'checkpoint.ogg', finish: 'finish.ogg', stamp: 'stamp.ogg', click: 'click.wav', hover: 'hover.wav', gear: 'gear.ogg' };
type Sound = keyof typeof FILES;
/** The part of the music file that repeats: exactly 36 bars at 128 bpm, with a little spare audio on each side. */
const LOOP_START = 0.25, LOOP_SECONDS = 67.5;
const LEVEL: Partial<Record<Sound, number>> = { step0: 0.35, step1: 0.35, step2: 0.35, step3: 0.35, jump: 1, land: 0.5, hit: 1.15, start: 0.7, checkpoint: 0.7, finish: 0.8, stamp: 0.9, click: 1, hover: 0.45, gear: 0.35 };

/** All sound. Nothing plays until the first click or key press, as browsers require. */
class GameAudio {
  muted = false;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private wind!: GainNode;
  private windTone!: BiquadFilterNode;
  private buffers = new Map<Sound, AudioBuffer>();
  private musicSource: AudioBufferSourceNode | null = null;
  private streak = 0;
  private lastCoin = 0;

  constructor() {
    try { this.muted = localStorage.getItem('sd-muted') === '1'; } catch { /* storage may be blocked */ }
    const unlock = () => { this.open(); for (const e of ['pointerdown', 'keydown']) removeEventListener(e, unlock); };
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, unlock);
  }

  private async open() {
    if (this.ctx) return;
    const ctx = this.ctx = new AudioContext();
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(ctx.destination);
    this.music = ctx.createGain();
    this.music.gain.value = 0.2;
    this.music.connect(this.master);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noise; src.loop = true;
    this.windTone = ctx.createBiquadFilter();
    this.windTone.type = 'bandpass'; this.windTone.frequency.value = 400; this.windTone.Q.value = 0.6;
    this.wind = ctx.createGain();
    this.wind.gain.value = 0;
    src.connect(this.windTone).connect(this.wind).connect(this.master);
    src.start();
    await Promise.all((Object.keys(FILES) as Sound[]).map(async (name) => {
      try {
        const data = await (await fetch(`${import.meta.env.BASE_URL}assets/audio/${FILES[name]}`)).arrayBuffer();
        this.buffers.set(name, await ctx.decodeAudioData(data));
      } catch { /* a missing sound must never stop the game */ }
    }));
    const buffer = this.buffers.get('music');
    if (buffer) { this.musicSource = ctx.createBufferSource(); this.musicSource.buffer = buffer; this.musicSource.loop = true; this.musicSource.loopStart = LOOP_START; this.musicSource.loopEnd = LOOP_START + LOOP_SECONDS; this.musicSource.connect(this.music); this.musicSource.start(0, LOOP_START); }
  }

  play(name: Sound, rate = 1) {
    const buffer = this.buffers.get(name);
    if (!this.ctx || !buffer || this.ctx.state !== 'running') return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = LEVEL[name] ?? 0.6;
    s.connect(g).connect(this.master);
    s.start();
  }

  private tone(freq: number, seconds: number, level: number, delay = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0004, t + seconds);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + seconds + 0.05);
  }

  /** Coins in a trail climb a scale, and quick repeats are softened. */
  coin() {
    const now = performance.now();
    this.streak = now - this.lastCoin < 700 ? this.streak + 1 : 0;
    this.lastCoin = now;
    const f = 988 * 2 ** ([0, 2, 4, 7, 9, 12][this.streak % 6] / 12);
    this.tone(f, 0.2, 0.075); this.tone(f * 1.5, 0.26, 0.045, 0.05);
  }
  count(go: boolean) { if (go) this.play('start'); else { this.tone(587, 0.22, 0.14); this.tone(1174, 0.16, 0.04); } }
  step() { this.play(`step${Math.floor(Math.random() * 4)}` as Sound, 0.92 + Math.random() * 0.16); }

  /** Wind and tyre noise for the ride, following speed in m/s. */
  setWind(speed: number) {
    if (!this.ctx) return;
    this.wind.gain.setTargetAtTime(Math.min(0.09, speed * 0.009), this.ctx.currentTime, 0.2);
    this.windTone.frequency.setTargetAtTime(260 + speed * 70, this.ctx.currentTime, 0.2);
  }
  setMusic(level: 'menu' | 'play' | 'results') {
    if (this.ctx) this.music.gain.setTargetAtTime({ menu: 0.2, play: 0.15, results: 0.12 }[level], this.ctx.currentTime, 0.5);
  }
  toggleMute() {
    this.muted = !this.muted;
    try { localStorage.setItem('sd-muted', this.muted ? '1' : '0'); } catch { /* storage may be blocked */ }
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    return this.muted;
  }
  suspend() { void this.ctx?.suspend(); }
  resume() { void this.ctx?.resume(); }
}
export const audio = new GameAudio();
