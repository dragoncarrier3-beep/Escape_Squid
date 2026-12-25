import { audio } from '../core/audio';
import { MAX_RPM, TARGET } from '../game/pace';
import type { CameraKind } from '../camera/MotionCamera';
import type { Ride } from '../game/Ride';
import type { Run } from '../game/Run';
import type { Course, Cue } from '../game/course';
import { icon, pose } from './icons';
import { passportStamp } from './stamp';

export const TOUR_URL = 'https://www.bromptonexperiences.com/singapore-curated-rides/r0:-brompton-city-ride';
export const TOUR_DIRECTORY = 'https://www.bromptonexperiences.com/singapore-rides';

type Actions = Record<string, () => void>;
export const clock = (seconds: number) => { const s = Math.max(0, Math.ceil(seconds - 1e-6)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const CUE: Record<Cue, [string, string, string]> = {
  left: [icon.left, 'Move left', 'Lean left'], right: [icon.right, 'Move right', 'Lean right'],
  jump: [icon.up, 'Jump', 'Jump'], duck: [icon.down, 'Duck', 'Crouch'],
};
const CAM_PANEL = '<div class="cam"><canvas data-cam></canvas><div class="line"><i class="dot" data-v="dot"></i><span data-v="cam">Camera on</span></div><p>Raise both hands to pause</p><button data-do="cameraOff">Turn camera off</button></div>';
const CUE_KEY: Record<Cue, string> = { left: '←', right: '→', jump: 'Space', duck: '↓' };

/** All on-screen interface. Screens are plain HTML; buttons name their action with `data-do`. */
export class Ui {
  private root = document.getElementById('ui')!;
  private fader = document.getElementById('fade')!;
  private screen: HTMLElement | null = null;
  private overlay: HTMLElement | null = null;
  private last: Record<string, string> = {};
  private toastTimer = 0;
  private busy = false;

  constructor(private toggles: { mute(): void; fullscreen(): void }) {}

  private build(html: string, actions: Actions) {
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    el.innerHTML = html;
    for (const child of el.children) (child as HTMLElement).style.pointerEvents ||= '';
    el.addEventListener('click', (e) => {
      const name = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')?.dataset.do;
      if (!name || this.busy) return;
      audio.play('click');
      if (name === 'mute') this.toggles.mute();
      else if (name === 'fullscreen') this.toggles.fullscreen();
      else actions[name]?.();
    });
    el.addEventListener('pointerover', (e) => { if ((e.target as HTMLElement).closest('button, .button') && !(e.target as HTMLElement).closest('button, .button')!.contains(e.relatedTarget as Node)) audio.play('hover'); });
    for (const panel of el.querySelectorAll<HTMLElement>('.sheet, .menu-main, .tools, .results, .done')) panel.style.pointerEvents = 'auto';
    return el;
  }

  show(html: string, actions: Actions = {}) {
    this.screen?.remove();
    this.closeOverlay();
    this.last = {};
    this.screen = this.build(html, actions);
    this.root.append(this.screen);
    this.syncMute();
    this.focusFirst(this.screen);
    return this.screen;
  }
  open(html: string, actions: Actions) {
    this.closeOverlay();
    this.overlay = this.build(html, actions);
    this.root.append(this.overlay);
    this.syncMute();
    this.focusFirst(this.overlay);
  }
  closeOverlay() { this.overlay?.remove(); this.overlay = null; }
  private focusFirst(el: HTMLElement) { el.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true }); }

  /** Fades to navy, runs the change, and fades back. Clicks during the fade are ignored. */
  async transition(change: () => void | Promise<void>) {
    if (this.busy) return;
    this.busy = true;
    (document.activeElement as HTMLElement | null)?.blur();
    this.fader.classList.add('on');
    await new Promise((r) => setTimeout(r, 330));
    try { await change(); } finally {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      this.fader.classList.remove('on');
      this.busy = false;
    }
  }

  syncMute() {
    this.root.querySelectorAll('[data-do=mute]').forEach((b) => { b.innerHTML = audio.muted ? icon.muted : icon.sound; b.setAttribute('aria-label', audio.muted ? 'Turn sound on' : 'Turn sound off'); b.setAttribute('aria-pressed', String(audio.muted)); });
  }

  /** Writes only values that changed, so the page is not re-laid out every frame. */
  private set(key: string, value: string, attribute?: string) {
    const id = attribute ? `${key}.${attribute}` : key;
    if (this.last[id] === value) return;
    this.last[id] = value;
    const el = this.screen?.querySelector(`[data-v="${key}"]`);
    if (!el) return;
    if (attribute) el.setAttribute(attribute, value); else el.textContent = value;
  }

  /** Opening screen. Everything moves with transforms and opacity, so it stays smooth while the game loads. */
  loading() {
    const el = document.createElement('div'), born = performance.now();
    el.className = 'loading';
    const motes = Array.from({ length: 16 }, (_, k) => `<i style="--x:${38 + ((k * 37) % 60)}%;--y:${30 + ((k * 53) % 62)}%;--s:${3 + (k % 4) * 2}px;--d:${(k * 0.61) % 5}s;--t:${5 + (k % 5)}s"></i>`).join('');
    const streaks = Array.from({ length: 6 }, (_, k) => `<i style="--y:${66 + k * 5.4}%;--d:${0.5 + ((k * 0.73) % 2.4)}s;--w:${16 + (k % 3) * 9}%"></i>`).join('');
    el.innerHTML = `<div class="stage" aria-hidden="true"><div class="photo"></div><div class="rays"></div><div class="glow"></div><div class="glints"></div><div class="streaks">${streaks}</div><div class="motes">${motes}</div></div><div class="veil" aria-hidden="true"></div><div class="sweep" aria-hidden="true"></div>
      <div class="brand">EscapeSquid<sup>™</sup></div><div class="tagbox">Private Preview</div>
      <div class="hero"><h1><span class="w1">Singapore</span> <span class="w2">Dash</span></h1><div class="swoosh" aria-hidden="true"></div><p class="slogan"><span>Movement</span> <span>Meets</span> <span>Adventure.</span></p></div>
      <div class="load"><p class="say" role="status">Preparing Marina Bay…</p><div class="bar" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>`;
    // Outside #ui, which is enlarged on very big screens.
    document.body.append(el);
    const bar = el.querySelector<HTMLElement>('.bar i')!, text = el.querySelector('.say')!;
    const progress = (f: number) => { bar.style.transform = `translateX(${(f - 1) * 100}%)`; el.querySelector('.bar')?.setAttribute('aria-valuenow', String(Math.round(f * 100))); };
    progress(0.04);
    return {
      progress,
      /** Lets the title finish its entrance and the bar reach the end, even when loading was instant. */
      settle: async () => { progress(1); text.textContent = "Let's go!"; await new Promise((r) => setTimeout(r, Math.max(650, 3400 - (performance.now() - born)))); },
      done: () => { el.classList.add('gone'); setTimeout(() => el.remove(), 900); },
      failed: (message: string, retry: () => void) => {
        text.textContent = message;
        el.querySelector('.bar')?.remove();
        const b = document.createElement('button');
        b.className = 'primary'; b.textContent = 'Retry'; b.onclick = () => { el.remove(); retry(); };
        el.querySelector('.load')!.append(b);
      },
    };
  }

  menu(a: { run(): void; ride(): void; help(): void }) {
    this.show(`<div class="menu">
      <div class="tools"><button class="iconbtn" data-do="mute"></button><button class="iconbtn" data-do="fullscreen" aria-label="Full screen">${icon.full}</button><span class="badge">Private Preview</span></div>
      <main class="menu-main">
        <div class="title"><h1>Singapore Dash</h1><span>EscapeSquid</span></div>
        <p class="tag">Run. Ride. Discover Singapore.</p>
        <p class="lead">Experience Singapore in motion</p>
        <button class="mode run" data-do="run"><b>Marina Bay Run</b>${icon.arrow}<span>Lean, jump and crouch your way around the bay.</span></button>
        <button class="mode ride" data-do="ride"><b>Singapore City Ride</b>${icon.arrow}<span>Pedal at a steady pace and earn a stamp.</span></button>
        <button class="plain" data-do="help">${icon.help} How to Play</button>
      </main></div>`, a);
  }

  help(close: () => void) {
    this.open(`<div class="sheet"><section class="card" role="dialog" aria-label="How to Play"><h2>How to Play</h2>
      <div class="moves" style="grid-template-columns:1fr 1fr">
        <div><b>Marina Bay Run</b><p style="margin-top:12px">Lean left or right to change lane</p><p style="margin-top:9px">Jump over hurdles</p><p style="margin-top:9px">Crouch under bars</p><p class="note">Each coin is worth 10 points. Each hit costs 20.</p></div>
        <div><b>Singapore City Ride</b><p style="margin-top:12px">Pedal a stationary bike facing the camera</p><p style="margin-top:9px">Your real pace drives the ride</p><p class="note">Stay between 60 and 80 RPM to earn 10 points a second. Steering is automatic.</p></div>
      </div>
      <p><b style="color:var(--ink)">Raise both hands</b> for a second to start, pause or continue.</p>
      <p class="note">Keyboard, for testing: arrow keys and <kbd>Space</kbd>. <kbd>Esc</kbd> pause, <kbd>M</kbd> sound, <kbd>F</kbd> full screen.</p>
      <div class="row" style="margin-top:22px"><button class="teal" data-do="close" data-first>Got it</button></div></section></div>`, { close });
  }

  runIntro(chosen: Course['id'], a: { choose(id: Course['id']): void; keyboard(): void; camera(): void; back(): void }) {
    this.show(`<div class="sheet"><section class="card"><h2>Marina Bay Run</h2>
      <div class="choice" role="radiogroup" aria-label="Run length">
        <button role="radio" data-course="full" aria-checked="${chosen === 'full'}"><b>Full Run</b><span>5 minutes. One lap of Marina Bay in six sections, getting faster.</span></button>
        <button role="radio" data-course="quick" aria-checked="${chosen === 'quick'}"><b>Quick Run</b><span>90 seconds. Merlion Park to Fullerton Bay.</span></button>
      </div>
      <div class="moves">
        <div>${pose.lean}<b>Lean to change lane</b><span>Then stand upright</span></div>
        <div>${pose.jump}<b>Jump the hurdles</b><span>A small jump is enough</span></div>
        <div>${pose.duck}<b>Crouch under the bars</b><span>Bend your knees</span></div>
      </div>
      <div class="row"><button class="primary" data-do="camera" data-first>Play with Your Body</button><button data-do="back">Back</button><button class="quiet" data-do="keyboard">Play with Keyboard</button></div></section></div>`, { keyboard: a.keyboard, camera: a.camera, back: a.back });
    const options = this.screen!.querySelectorAll<HTMLElement>('[data-course]');
    options.forEach((b) => { b.onclick = () => { audio.play('click'); options.forEach((o) => o.setAttribute('aria-checked', String(o === b))); a.choose(b.dataset.course as Course['id']); }; });
  }

  cameraIntro(kind: CameraKind, a: { enable(): void; keyboard(): void; back(): void }) {
    this.show(`<div class="sheet"><section class="card"><h2>Let's get you ready</h2>
      <div class="camera"><canvas data-cam></canvas><div data-side>
        <ul>${(kind === 'run' ? ['Stand back until the camera sees your head, shoulders and hips.', 'Stand in even light.', 'Clear enough space to move.'] : ['Put the screen in front of your bike.', 'The camera needs to see your head and shoulders.', 'Use even light.']).map((t) => `<li>${t}</li>`).join('')}</ul>
        <div class="row"><button class="teal" data-do="enable" data-first>Enable Camera</button><button data-do="back">Back</button><button class="quiet" data-do="keyboard">Use Keyboard Instead</button></div>
        <p class="note">Your video is analysed on this device. It is never recorded or uploaded.</p></div></div></section></div>`, a);
    const canvas = this.screen!.querySelector('canvas')!;
    canvas.width = 480; canvas.height = 360;
    return canvas;
  }
  cameraStatus(message: string, detail: string, ready: boolean, a: { start(): void; keyboard(): void; again(): void }) {
    const side = this.screen?.querySelector<HTMLElement>('[data-side]');
    if (!side) return;
    side.innerHTML = `<p class="status" role="status">${message}</p><p data-detail style="color:var(--muted);margin-bottom:20px">${detail}</p><div class="row">${ready ? '<button class="primary" data-x="start">Start</button><button data-x="again">Set position again</button>' : ''}<button class="quiet" data-x="keyboard">Use Keyboard Instead</button></div><p class="note">Your video is analysed on this device. It is never recorded or uploaded.</p>`;
    side.querySelectorAll<HTMLElement>('[data-x]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); audio.play('click'); a[b.dataset.x as keyof typeof a](); }; });
  }

  cameraDetail(text: string) { const el = this.screen?.querySelector('[data-detail]'); if (el && el.textContent !== text) el.textContent = text; }
  /** Fills a ring while both hands are held up. */
  hands(progress: number) {
    let el = this.root.querySelector<HTMLElement>('.hands');
    if (progress <= 0.12) { el?.remove(); return; }
    if (!el) { el = document.createElement('div'); el.className = 'hands'; el.innerHTML = '<i></i><b>Keep your hands up</b>'; this.root.append(el); }
    el.style.setProperty('--p', `${Math.round(progress * 360)}deg`);
  }

  rideIntro(a: { camera(): void; keyboard(): void; back(): void }) {
    this.show(`<div class="sheet"><section class="card"><h2>Singapore City Ride</h2><p>Hold a steady pace past two waterfront landmarks and earn your Singapore stamp.</p>
      <svg class="route" viewBox="0 0 690 190" role="img" aria-label="Route map: start, Marina Barrage, Gardens by the Bay, finish">
        <rect width="690" height="190" fill="#d9efc9"/><path d="M0 0h690v62c-70 34-150 6-232 34S300 150 210 118 70 118 0 140z" fill="#7fd3e4"/>
        <path d="M52 152c70-10 100-30 178-10s120 20 190-10 130-40 220-26" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round"/><path d="M52 152c70-10 100-30 178-10s120 20 190-10 130-40 220-26" fill="none" stroke="#ff624d" stroke-width="7" stroke-linecap="round"/>
        <g stroke="#09213F" stroke-width="4"><circle cx="52" cy="152" r="10" fill="#fff"/><circle cx="255" cy="147" r="12" fill="#00BDB5"/><circle cx="466" cy="117" r="12" fill="#b46ad0"/><circle cx="640" cy="106" r="10" fill="#FFCE45"/></g>
        <g font-family="Poppins" font-weight="600" font-size="18" fill="#09213F" text-anchor="middle"><text x="56" y="126">Start</text><text x="255" y="182">Marina Barrage</text><text x="466" y="156">Gardens by the Bay</text><text x="640" y="82">Finish</text></g>
      </svg>
      <p style="margin-bottom:20px"><b style="color:var(--ink)">Pedal a stationary bike facing the camera.</b> It reads your pace from your head and shoulders. Stay between ${TARGET.min} and ${TARGET.max} RPM.</p>
      <div class="row"><button class="primary" data-do="camera" data-first>Ride with Your Body</button><button data-do="back">Back</button><button class="quiet" data-do="keyboard">Ride with Keyboard</button></div></section></div>`, a);
  }

  runHud(course: Course, camera: boolean, a: { pause(): void; cameraOff(): void }) {
    this.show(`<div class="hud">
      <div class="tl pill place"><span data-v="place">1 / ${course.sections.length}</span><i></i><b data-v="section">${course.sections[0].name}</b></div>
      <div class="tc hush"><div class="track"><i data-v="fill"></i>${course.sections.slice(1).map((s, i) => `<b data-v="m${i}" style="left:${((course.distance(s.at) / course.distance(course.finishAt)) * 100).toFixed(1)}%"></b>`).join('')}</div><span data-v="progress">Marina Bay • 0%</span></div>
      <div class="tr pill stats">${icon.coin}<span class="num" data-v="score" aria-label="Score">0</span><i></i>${icon.clock}<span class="time num" data-v="time" aria-label="Time remaining">${clock(course.seconds)}</span><i></i><button data-do="mute"></button><button data-do="pause" aria-label="Pause">${icon.pause}</button></div>
      <div class="cue" data-cue hidden></div><div class="toast" data-toast role="status" hidden></div>
      ${camera ? '' : `<div class="keys right"><span><kbd>←</kbd><kbd>→</kbd> Move</span><span><kbd>Space</kbd> Jump</span><span><kbd>↓</kbd> Duck</span><span><kbd>Esc</kbd> Pause</span></div>`}
      ${camera ? CAM_PANEL : ''}
    </div>`, a);
    return this.screen!.querySelector<HTMLCanvasElement>('[data-cam]');
  }
  updateRun(run: Run, camera: boolean) {
    const { sections } = run.course;
    this.set('place', `${run.section + 1} / ${sections.length}`);
    this.set('section', sections[run.section].name);
    for (let i = 0; i < sections.length - 1; i++) this.set(`m${i}`, run.section > i ? 'on' : '', 'class');
    this.set('score', run.score.toLocaleString('en-US'));
    const p = Math.floor(run.progress * 100);
    this.set('progress', `Marina Bay • ${p}%`);
    this.set('fill', `width:${p}%`, 'style');
    this.updateTime(run.course.seconds - run.time);
    const cue = run.cue, key = cue ? `${cue}${camera}` : '';
    if (this.last.cue !== key) {
      this.last.cue = key;
      const el = this.screen!.querySelector<HTMLElement>('[data-cue]')!;
      el.hidden = !cue;
      if (cue) { const fresh = el.cloneNode() as HTMLElement; const [i, text, body] = CUE[cue]; fresh.innerHTML = `${icon.runner}<i></i>${i}<span>${camera ? body : text}</span>${camera ? '' : `<kbd>${CUE_KEY[cue]}</kbd>`}`; el.replaceWith(fresh); }
    }
  }
  cameraLine(text: string, state: 'on' | 'wait' | 'off') { this.set('cam', text); this.set('dot', `dot ${state === 'on' ? 'on' : state === 'off' ? 'off' : ''}`, 'class'); }
  removeCamera() { this.screen?.querySelector('.cam')?.remove(); }

  private updateTime(seconds: number) { this.set('time', clock(seconds)); this.set('time', `time num${seconds <= 10 ? ' low' : ''}`, 'class'); }

  rideHud(markers: number[], camera: boolean, a: { pause(): void; cameraOff(): void }) {
    const angle = (rpm: number) => Math.PI * (1 - rpm / MAX_RPM), xy = (rpm: number, r: number) => `${(150 + Math.cos(angle(rpm)) * r).toFixed(1)} ${(146 - Math.sin(angle(rpm)) * r).toFixed(1)}`;
    const arc = (from: number, to: number, r: number) => `M${xy(from, r)}A${r} ${r} 0 0 1 ${xy(to, r)}`;
    this.show(`<div class="hud">
      <div class="tl pill place"><span class="num" data-v="score">0</span><i></i><b>Points</b></div>
      <div class="tc"><div class="track"><i data-v="fill"></i>${markers.map((m, i) => `<b data-v="m${i}" style="left:${(m * 100).toFixed(1)}%" title="Checkpoint ${i + 1}"></b>`).join('')}</div><span data-v="progress">Singapore City Ride • 0%</span></div>
      <div class="tr pill stats">${icon.clock}<span class="time num" data-v="time" aria-label="Time remaining">01:30</span><i></i><button data-do="mute"></button><button data-do="pause" aria-label="Pause">${icon.pause}</button></div>
      <div class="toast" data-toast role="status" hidden></div>
      <div class="nextstop pill"><small>Next stop</small><span data-v="next">Marina Barrage</span></div>
      <div class="gauge" data-v="gauge"><svg viewBox="0 0 300 160" aria-hidden="true"><g fill="none" stroke-width="20"><path d="${arc(0, 40, 122)}" stroke="#5d7ba0"/><path d="${arc(40, 60, 122)}" stroke="#ffce45"/><path d="${arc(60, 80, 122)}" stroke="#00d6cd"/><path d="${arc(80, 100, 122)}" stroke="#ffa14d"/><path d="${arc(100, 120, 122)}" stroke="#ff624d"/></g>
        <g fill="#f7fafc" font-family="Poppins" font-weight="600" font-size="13" text-anchor="middle">${[0, 40, 60, 80, 100, 120].map((n) => { const [x, y] = xy(n, 97).split(' '); return `<text x="${x}" y="${+y + 4}">${n}</text>`; }).join('')}</g>
        <g data-v="needle"><path d="M8 146l26-10v20z" fill="#fff" stroke="#09213F" stroke-width="3" stroke-linejoin="round"/></g>
        <text data-v="rpm" x="150" y="112" fill="#fff" font-family="Poppins" font-weight="700" font-size="50" text-anchor="middle">0</text><text x="150" y="136" fill="#fff" font-family="Inter" font-weight="500" font-size="14" text-anchor="middle">${camera ? 'Your RPM' : 'Simulated RPM'}</text></svg>
        <div class="advice"><div class="state" data-v="state">Too slow</div><div class="hint" data-v="hint">Increase your pace</div></div></div>
      ${camera ? CAM_PANEL : '<div class="keys right"><span><kbd>↑</kbd> Faster</span><span><kbd>↓</kbd> Slower</span><span><kbd>Esc</kbd> Pause</span></div>'}</div>`, a);
    return this.screen!.querySelector<HTMLCanvasElement>('[data-cam]');
  }
  updateRide(ride: Ride, seconds: number) {
    this.set('score', ride.score.toLocaleString('en-US'));
    const p = Math.floor(ride.progress * 100);
    this.set('progress', `Singapore City Ride • ${p}%`);
    this.set('fill', `width:${p}%`, 'style');
    for (const i of [0, 1]) this.set(`m${i}`, ride.reached > i ? 'on' : '', 'class');
    this.updateTime(seconds);
    this.set('next', ride.next);
    this.set('rpm', String(Math.round(ride.rpm)));
    this.set('needle', `rotate(${((ride.rpm / MAX_RPM) * 180).toFixed(1)} 150 146)`, 'transform');
    const { label, hint, inZone } = ride.pace;
    this.set('state', label); this.set('hint', hint); this.set('gauge', `gauge${inZone ? ' zone' : ''}`, 'class');
  }

  private hud() { return this.screen?.querySelector('.hud'); }
  private temporary(cls: string, html: string, ms: number) {
    const el = document.createElement('div');
    el.className = cls; el.innerHTML = html;
    this.hud()?.append(el);
    setTimeout(() => el.remove(), ms);
    return el;
  }
  count(text: string) { this.temporary('count', `<b>${text}</b>`, 900); }
  points(n: number) { const el = this.temporary(`float${n < 0 ? ' bad' : ''}`, n > 0 ? `+${n}` : `−${-n}`, 900); if (n > 0) el.style.left = `${50 + (Math.random() - 0.5) * 7}%`; }
  flash() { this.temporary('flash', '', 520); }
  toast(text: string, ms = 2600) {
    const el = this.screen?.querySelector<HTMLElement>('[data-toast]');
    if (!el) return;
    el.textContent = text; el.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { el.hidden = true; }, ms);
  }

  paused(camera: boolean, a: { resume(): void; restart(): void; menu(): void }) {
    this.open('<div class="sheet"><section class="card" style="width:min(400px,100%)" role="dialog" aria-label="Paused"><h2>Paused</h2>' + (camera ? '<p>Step back into view and raise both hands to continue.</p>' : '') + '<div class="stack" style="margin-top:20px"><button class="teal" data-do="resume" data-first>Resume</button><button data-do="restart">Restart</button><button data-do="menu">Main Menu</button></div></section></div>', a);
  }

  runResults(run: Run, camera: boolean, a: { again(): void; ride(): void; menu(): void }) {
    this.show(`<section class="results"><h2>Marina Bay Complete!</h2><div class="total num">${run.score.toLocaleString('en-US')}</div><p style="color:var(--muted)">points</p>
      <dl><div><dt>Coins</dt><dd>${run.coins}</dd></div><div><dt>Impacts</dt><dd>${run.hits}</dd></div><div><dt>Time</dt><dd>${clock(run.course.seconds)}</dd></div></dl>
      ${camera ? '<p class="note" style="margin:0 0 14px">Raise both hands to run again.</p>' : ''}<div class="stack"><button class="primary" data-do="again" data-first>Run Again</button><button class="teal" data-do="ride">Try Singapore City Ride</button><button data-do="menu">Main Menu</button></div></section>`, a);
  }

  rideResults(ride: Ride, camera: boolean, a: { again(): void; menu(): void }) {
    const el = this.show(`<div class="done"><div class="done-in">
      <div class="passport">${passportStamp(new Date())}<p>A game collectible. It has no cash, discount or booking value.</p></div>
      <div class="done-body"><h2>Singapore City Ride Complete!</h2><p style="color:var(--muted);margin-top:6px">You've unlocked your Singapore stamp.${camera ? ' Raise both hands to ride again.' : ''}</p>
        <dl><dt>Points</dt><dd class="num">${ride.score.toLocaleString('en-US')}</dd><dt>Seconds in target pace</dt><dd class="num">${Math.floor(ride.zoneSeconds + 1e-6)}</dd><dt>Checkpoints</dt><dd class="num">${ride.reached}/2</dd></dl>
        <div class="tour"><h3>Ready to experience Singapore in real life?</h3><p>Discover Singapore's waterfront, Marina Barrage and Gardens by the Bay on a real cycling tour with Brompton Experiences.</p>
          <a class="button primary" href="${TOUR_URL}" target="_blank" rel="noopener noreferrer">Explore the Real Ride</a>
          <small>Opens the tour website in a new tab. You can also <a href="${TOUR_DIRECTORY}" target="_blank" rel="noopener noreferrer">see all Singapore rides</a>.</small></div>
        <div class="row"><button class="teal" data-do="again">Ride Again</button><button data-do="menu">Main Menu</button></div></div></div></div>`, a);
    setTimeout(() => {
      const page = el.querySelector('.passport');
      if (!page) return;
      audio.play('stamp');
      page.classList.add('hit');
      for (let i = 0; i < 22; i++) { const s = document.createElement('i'), t = (i / 22) * Math.PI * 2; s.className = 'speck'; s.style.cssText = `--x:${Math.cos(t) * (120 + (i % 4) * 22)}px;--y:${Math.sin(t) * (120 + (i % 3) * 26)}px;background:${['#00bdb5', '#ffce45', '#ff624d'][i % 3]}`; page.append(s); }
    }, 820);
  }
}
