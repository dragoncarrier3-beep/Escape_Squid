import { useEffect, useRef } from 'react';
import { useGameStore } from '../stores/gameStore';
import { GAME_CONFIG } from '@escapesquid/shared';
import { cameraManager } from '../motion/CameraManager';
import { RiderCam, PEDAL_MESSAGE } from './RiderCam';

const TARGET_LOW = 60;
const TARGET_HIGH = 90;

export function CyclingHUD() {
  const score = useGameStore((s) => s.score);
  const timeRemaining = useGameStore((s) => Math.ceil(s.timeRemaining));
  const currentLevel = useGameStore((s) => s.currentLevel);
  const currentLevelName = useGameStore((s) => s.currentLevelName);
  const speed = useGameStore((s) => Math.round(s.cyclingSpeed * 10) / 10);
  const cadence = useGameStore((s) => Math.round(s.cyclingCadence));
  const distanceKm = useGameStore((s) => Math.floor(s.cyclingDistance * 100) / 100);
  const checkpoints = useGameStore((s) => s.cyclingCheckpoints);
  const isPaused = useGameStore((s) => s.isPaused);
  const isMuted = useGameStore((s) => s.isMuted);
  const setMuted = useGameStore((s) => s.setMuted);
  const setPaused = useGameStore((s) => s.setPaused);
  const reset = useGameStore((s) => s.reset);
  const usingCamera = useGameStore((s) => s.inputMode === 'camera');
  const pedalStatus = useGameStore((s) => s.pedalStatus);
  const setInputMode = useGameStore((s) => s.setInputMode);
  const turnOffCamera = () => { cameraManager.releaseCamera(); setInputMode('keyboard'); };

  const minutes = Math.floor(timeRemaining / 60);
  const seconds = Math.floor(timeRemaining % 60);
  const inZone = cadence >= TARGET_LOW && cadence <= TARGET_HIGH;
  const cadencePct = Math.min(cadence / 120, 1) * 100;

  const panel: React.CSSProperties = {
    background: 'rgba(7,26,53,0.6)', borderRadius: 10, padding: '8px 12px',
    backdropFilter: 'blur(4px)',
  };

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', fontFamily: 'var(--font-display)' }}>
      {/* Top left */}
      <div style={{ position: 'absolute', top: 16, left: 16, ...panel }}>
        <div style={{ fontSize: 10, color: 'var(--coral)', letterSpacing: '0.12em' }}>SINGAPORE CITY RIDE</div>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{currentLevelName}</div>
        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)' }}>
          Section {currentLevel + 1} / {GAME_CONFIG.levels.length} · Checkpoints {checkpoints}
        </div>
      </div>

      {usingCamera && (
        <div style={{ position: 'absolute', top: 92, left: 16, width: 'clamp(150px, 17vw, 210px)', ...panel, padding: 8 }}>
          <RiderCam />
          <button onClick={turnOffCamera} style={{
            pointerEvents: 'auto', width: '100%', marginTop: 6, padding: '6px', borderRadius: 6, fontSize: 11, fontWeight: 700,
            background: 'rgba(255,97,92,0.25)', color: '#fff',
          }}>
            TURN OFF CAMERA
          </button>
        </div>
      )}
      {usingCamera && pedalStatus !== 'pedalling' && (
        <div data-testid="pedal-message" style={{
          position: 'absolute', bottom: 124, left: '50%', transform: 'translateX(-50%)', ...panel, maxWidth: '90vw',
          textAlign: 'center', fontFamily: 'var(--font-body)', fontSize: 15, fontWeight: 700,
          color: pedalStatus === 'head-only' || pedalStatus === 'bouncing' ? 'var(--gold)' : '#fff',
        }}>
          {PEDAL_MESSAGE[pedalStatus]}
        </div>
      )}

      {/* Top right */}
      <div style={{ position: 'absolute', top: 16, right: 16, textAlign: 'right', ...panel }}>
        <div style={{ fontSize: 'clamp(20px, 3vw, 30px)', fontWeight: 900, color: 'var(--gold)' }}>
          {score.toLocaleString()}
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, color: timeRemaining <= 10 ? 'var(--coral)' : '#fff' }}>
          {minutes}:{seconds.toString().padStart(2, '0')}
        </div>
        <button onClick={() => setMuted(!isMuted)} style={{
          pointerEvents: 'auto', marginTop: 4, padding: '3px 8px', borderRadius: 6, fontSize: 10,
          background: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.7)',
        }}>
          {isMuted ? 'UNMUTE' : 'MUTE'}
        </button>
      </div>

      {/* Bottom center: speed / cadence / distance */}
      <div style={{
        position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)',
        display: 'flex', gap: 10, ...panel, padding: '10px 16px',
      }}>
        <Stat label="SPEED" value={speed.toFixed(1)} unit="km/h" color="var(--turquoise)" />
        <div style={{ minWidth: 130 }}>
          <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.1em' }}>
            {usingCamera ? 'ESTIMATED CADENCE' : 'SIMULATED CADENCE'}
          </div>
          <div style={{ fontSize: 22, fontWeight: 900, color: inZone ? 'var(--gold)' : '#fff' }}>
            {Math.round(cadence)} <span style={{ fontSize: 11 }}>RPM</span>
          </div>
          <div style={{ position: 'relative', height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.15)' }}>
            <div style={{
              position: 'absolute', left: `${(TARGET_LOW / 120) * 100}%`,
              width: `${((TARGET_HIGH - TARGET_LOW) / 120) * 100}%`,
              top: 0, bottom: 0, background: 'rgba(255,189,38,0.35)',
            }} />
            <div style={{
              position: 'absolute', left: 0, top: 0, bottom: 0, width: `${cadencePct}%`,
              borderRadius: 3, background: inZone ? 'var(--gold)' : 'var(--turquoise)',
            }} />
          </div>
          <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.5)', marginTop: 2 }}>
            Target zone {TARGET_LOW}–{TARGET_HIGH} RPM {inZone ? '· BONUS' : ''}
          </div>
        </div>
        <Stat label="DISTANCE" value={distanceKm.toFixed(2)} unit="km" color="var(--coral)" />
      </div>

      {/* Bottom left: controls */}
      <div className="wide-only" style={{
        position: 'absolute', bottom: 16, left: 16, fontSize: 10, fontFamily: 'var(--font-body)',
        color: 'rgba(255,255,255,0.55)', letterSpacing: '0.08em', lineHeight: 1.6,
      }}>
        {usingCamera ? <>PEDAL TO MOVE · LEAN TO STEER<br />VIDEO STAYS ON THIS DEVICE</>
          : <>W / ↑ PEDAL FASTER · S / ↓ EASE OFF<br />A / D STEER · SPACE BRAKE · ESC PAUSE</>}
      </div>

      {/* Bottom right: input mode */}
      <div className="wide-only" style={{
        position: 'absolute', bottom: 16, right: 16, fontSize: 10, fontWeight: 700,
        color: 'var(--turquoise)', letterSpacing: '0.12em', ...panel,
      }}>
        {usingCamera ? 'CAMERA' : isTouch ? 'TOUCH SIMULATION' : 'KEYBOARD SIMULATION'}
      </div>
      {isTouch && !usingCamera && <TouchControls />}

      {isPaused && (
        <div style={{
          position: 'absolute', inset: 0, background: 'rgba(7,26,53,0.75)', pointerEvents: 'auto',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12,
        }}>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#fff' }}>PAUSED</div>
          <button onClick={() => setPaused(false)} style={btn('var(--turquoise)', 'var(--navy)')}>RESUME</button>
          <button onClick={reset} style={btn('rgba(255,255,255,0.12)', '#fff')}>QUIT TO MENU</button>
        </div>
      )}
    </div>
  );
}

const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

function TouchControls() {
  const pedalTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopPedal = () => { if (pedalTimer.current) clearInterval(pedalTimer.current); pedalTimer.current = null; };
  useEffect(() => stopPedal, []);
  const startPedal = () => {
    stopPedal();
    useGameStore.getState().setCyclingCadence(5);
    pedalTimer.current = setInterval(() => useGameStore.getState().setCyclingCadence(5), 100);
  };
  const steer = (d: number) => { const s = useGameStore.getState(); s.setLane(s.lane + d); };
  const b: React.CSSProperties = {
    pointerEvents: 'auto', touchAction: 'none', borderRadius: 14, fontWeight: 900,
    fontFamily: 'var(--font-display)', fontSize: 14, color: '#fff', background: 'rgba(7,26,53,0.7)',
    border: '1px solid rgba(255,255,255,0.25)', width: 64, height: 64,
  };
  return (
    <>
      <div style={{ position: 'absolute', left: 12, bottom: 110, display: 'flex', gap: 8 }}>
        <button style={b} onPointerDown={() => steer(-1)} aria-label="Steer left">◀</button>
        <button style={b} onPointerDown={() => steer(1)} aria-label="Steer right">▶</button>
      </div>
      <div style={{ position: 'absolute', right: 12, bottom: 110, display: 'flex', gap: 8 }}>
        <button style={{ ...b, background: 'rgba(255,97,92,0.8)' }} onPointerDown={() => useGameStore.getState().cyclingBrake()}>BRAKE</button>
        <button style={{ ...b, width: 84, background: 'rgba(0,229,212,0.85)', color: 'var(--navy)' }}
          onPointerDown={startPedal} onPointerUp={stopPedal} onPointerLeave={stopPedal} onPointerCancel={stopPedal}>
          PEDAL
        </button>
      </div>
    </>
  );
}

function btn(bg: string, color: string): React.CSSProperties {
  return {
    padding: '12px 32px', borderRadius: 10, fontSize: 15, fontWeight: 900,
    fontFamily: 'var(--font-display)', background: bg, color, minWidth: 200,
  };
}

function Stat({ label, value, unit, color }: { label: string; value: string; unit: string; color: string }) {
  return (
    <div style={{ textAlign: 'center', minWidth: 70 }}>
      <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.1em' }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 900, color }}>{value}</div>
      <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)' }}>{unit}</div>
    </div>
  );
}
