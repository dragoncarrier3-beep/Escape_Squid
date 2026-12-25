import { useGameStore } from '../stores/gameStore';
import { GAME_CONFIG } from '@escapesquid/shared';

export function GameHUD() {
  const score = useGameStore((s) => s.score);
  const timeRemaining = useGameStore((s) => Math.ceil(s.timeRemaining));
  const currentLevel = useGameStore((s) => s.currentLevel);
  const currentLevelName = useGameStore((s) => s.currentLevelName);
  const combo = useGameStore((s) => s.combo);
  const comboMultiplier = useGameStore((s) => s.comboMultiplier);
  const coins = useGameStore((s) => s.coins);
  const isMuted = useGameStore((s) => s.isMuted);
  const setMuted = useGameStore((s) => s.setMuted);
  const inputMode = useGameStore((s) => s.inputMode);
  const isMultiplayer = useGameStore((s) => s.isMultiplayer);
  const opponentName = useGameStore((s) => s.opponentName);
  const opponentScore = useGameStore((s) => s.opponentScore);
  const opponentConnected = useGameStore((s) => s.opponentConnected);
  // Rounded so the HUD re-renders only when the visible gap changes, not every frame.
  const gap = useGameStore((s) => (s.isMultiplayer ? Math.round(s.distance - s.opponentDistance) : 0));
  const trackingConfidence = useGameStore((s) => s.trackingConfidence);
  const trackingLost = useGameStore((s) => s.trackingLost);
  const isPaused = useGameStore((s) => s.isPaused);
  const setPaused = useGameStore((s) => s.setPaused);
  const reset = useGameStore((s) => s.reset);

  const minutes = Math.floor(timeRemaining / 60);
  const seconds = Math.floor(timeRemaining % 60);
  const timeStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;
  const isUrgent = timeRemaining <= 10;

  return (
    <div style={{
      position: 'absolute', inset: 0, pointerEvents: 'none', padding: 16,
      fontFamily: 'var(--font-display)',
    }}>
      {/* Top Left - Level Info */}
      <div style={{
        position: 'absolute', top: 16, left: 16,
        display: 'flex', alignItems: 'center', gap: 10,
      }}>
        <div style={{
          width: 28, height: 28, borderRadius: '50%',
          background: 'var(--turquoise)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 14, fontWeight: 900, color: 'var(--navy)',
        }}>
          {currentLevel + 1}
        </div>
        <div>
          <div style={{
            fontSize: 13, fontWeight: 700, color: 'var(--turquoise)',
            letterSpacing: '0.08em',
          }}>
            {currentLevel + 1} / {GAME_CONFIG.levels.length}
          </div>
          <div style={{
            fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.7)',
            letterSpacing: '0.1em', textTransform: 'uppercase',
          }}>
            {currentLevelName}
          </div>
        </div>
      </div>

      {/* Top Center - Progress Bar */}
      <div style={{
        position: 'absolute', top: 16, left: '50%', transform: 'translateX(-50%)',
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        {GAME_CONFIG.levels.map((level, i) => (
          <div key={level.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <div style={{
              width: 10, height: 10, borderRadius: '50%',
              background: i <= currentLevel ? 'var(--turquoise)' : 'rgba(255,255,255,0.2)',
              boxShadow: i === currentLevel ? '0 0 8px var(--turquoise)' : 'none',
              transition: 'all 0.5s',
            }} />
            {i < GAME_CONFIG.levels.length - 1 && (
              <div style={{
                width: 20, height: 2,
                background: i < currentLevel ? 'var(--turquoise)' : 'rgba(255,255,255,0.15)',
                transition: 'all 0.5s',
              }} />
            )}
          </div>
        ))}
      </div>

      {/* Top Right - Score and Timer */}
      <div style={{
        position: 'absolute', top: 16, right: 16,
        textAlign: 'right',
      }}>
        <div style={{
          fontSize: 'clamp(20px, 3vw, 32px)', fontWeight: 900,
          color: 'var(--gold)', letterSpacing: '0.05em',
          textShadow: '0 2px 10px rgba(255,189,38,0.5)',
        }}>
          {score.toLocaleString()}
        </div>
        <div style={{
          fontSize: 'clamp(18px, 2.5vw, 28px)', fontWeight: 700,
          color: isUrgent ? 'var(--coral)' : 'var(--white)',
          letterSpacing: '0.05em',
          animation: isUrgent ? 'pulse 0.5s ease-in-out infinite' : 'none',
        }}>
          {timeStr}
        </div>
        <button
          onClick={() => setMuted(!isMuted)}
          style={{
            pointerEvents: 'auto', background: 'rgba(255,255,255,0.1)',
            border: 'none', borderRadius: 6, padding: '4px 8px',
            color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: 600,
            cursor: 'pointer', marginTop: 4, fontFamily: 'var(--font-body)',
          }}
        >
          {isMuted ? 'UNMUTE' : 'MUTE'}
        </button>
      </div>

      {/* Combo display */}
      {combo >= 5 && (
        <div style={{
          position: 'absolute', top: 128, right: 16, textAlign: 'right',
          animation: 'pulse 1s ease-in-out infinite',
        }}>
          <div style={{
            fontSize: 16, fontWeight: 900,
            color: comboMultiplier >= 3 ? 'var(--coral)' : comboMultiplier >= 2 ? 'var(--gold)' : 'var(--turquoise)',
            letterSpacing: '0.05em',
          }}>
            {comboMultiplier}x COMBO
          </div>
          <div style={{
            fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.5)',
          }}>
            {combo} streak
          </div>
        </div>
      )}

      {/* Left side - Multiplayer */}
      {isMultiplayer && (
        <div data-testid="mp-hud" style={{
          position: 'absolute', top: 70, left: 16, padding: '8px 12px', borderRadius: 10,
          background: 'rgba(7,26,53,0.65)', minWidth: 150,
        }}>
          <div style={{ fontSize: 22, fontWeight: 900, color: score >= opponentScore ? 'var(--gold)' : '#fff' }}>
            {score >= opponentScore ? '1ST' : '2ND'}
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginLeft: 6 }}>/ 2</span>
          </div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', marginTop: 2, fontFamily: 'var(--font-body)' }}>
            VS {opponentConnected ? '' : '(disconnected) '}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--coral)' }}>{opponentName || 'Opponent'}</span>
            <span style={{ fontSize: 13, fontWeight: 900, color: 'var(--coral)' }}>{opponentScore.toLocaleString()}</span>
          </div>
          <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)', marginTop: 2, fontFamily: 'var(--font-body)' }}>
            {Math.abs(gap) < 1 ? 'Side by side' : gap > 0 ? `${Math.round(gap)} m ahead` : `${Math.round(-gap)} m behind`}
          </div>
        </div>
      )}

      {/* Bottom Left - Movement instruction */}
      <div style={{
        position: 'absolute', bottom: 16, left: 16,
      }}>
        <div style={{
          fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.4)',
          letterSpacing: '0.1em', fontFamily: 'var(--font-body)',
        }}>
          {inputMode === 'keyboard' ? '← → / A D MOVE · SPACE JUMP · ↓ / S DUCK · ESC PAUSE' :
           inputMode === 'camera' ? 'LEAN TO MOVE • JUMP • SQUAT' :
           'SWIPE TO CONTROL'}
        </div>
      </div>

      {/* Bottom Center - Coins */}
      <div style={{
        position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)',
        display: 'flex', alignItems: 'center', gap: 6,
      }}>
        <div style={{
          width: 16, height: 16, borderRadius: '50%',
          background: 'var(--gold)', border: '2px solid #d4a020',
        }} />
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--gold)' }}>
          {coins}
        </span>
      </div>

      {/* Bottom Right - Input mode / tracking */}
      <div style={{
        position: 'absolute', bottom: 16, right: 16, padding: '6px 10px', borderRadius: 8,
        background: 'rgba(7,26,53,0.6)', fontSize: 10, fontWeight: 700, letterSpacing: '0.12em',
        color: 'var(--turquoise)', textAlign: 'right',
      }}>
        {inputMode === 'camera' ? 'CAMERA TRACKING' : inputMode === 'touch' ? 'TOUCH' : 'KEYBOARD'}
        {inputMode === 'camera' && (
          <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
            <span style={{ color: 'rgba(255,255,255,0.6)' }}>CONFIDENCE</span>
            <div style={{ width: 60, height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.15)' }}>
              <div style={{
                width: `${Math.round(trackingConfidence * 100)}%`, height: '100%', borderRadius: 3,
                background: trackingConfidence > 0.7 ? 'var(--turquoise)' : trackingConfidence > 0.5 ? 'var(--gold)' : 'var(--coral)',
              }} />
            </div>
          </div>
        )}
      </div>

      {inputMode === 'camera' && trackingLost && (
        <div style={{
          position: 'absolute', top: '22%', left: '50%', transform: 'translateX(-50%)',
          padding: '10px 18px', borderRadius: 10, background: 'rgba(255,97,92,0.9)',
          color: '#fff', fontSize: 13, fontWeight: 800, letterSpacing: '0.06em', textAlign: 'center',
        }}>
          TRACKING LOST — step back into view<br />
          <span style={{ fontSize: 11, fontWeight: 600 }}>
            {isMultiplayer ? 'Keyboard controls still work' : 'Race paused until you are detected · keyboard still works'}
          </span>
        </div>
      )}

      {isPaused && (
        <div style={{
          position: 'absolute', inset: 0, background: 'rgba(7,26,53,0.75)', pointerEvents: 'auto',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12,
        }}>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#fff' }}>PAUSED</div>
          <button onClick={() => setPaused(false)} style={{
            padding: '12px 32px', borderRadius: 10, fontSize: 15, fontWeight: 900, minWidth: 200,
            fontFamily: 'var(--font-display)', background: 'var(--turquoise)', color: 'var(--navy)',
          }}>RESUME</button>
          <button onClick={reset} style={{
            padding: '12px 32px', borderRadius: 10, fontSize: 15, fontWeight: 900, minWidth: 200,
            fontFamily: 'var(--font-display)', background: 'rgba(255,255,255,0.12)', color: '#fff',
          }}>QUIT TO MENU</button>
        </div>
      )}
    </div>
  );
}
