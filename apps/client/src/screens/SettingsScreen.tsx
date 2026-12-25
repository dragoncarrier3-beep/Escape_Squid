import { RACE_MODES } from '@escapesquid/shared';
import { useGameStore } from '../stores/gameStore';

export function SettingsScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const masterVolume = useGameStore((s) => s.masterVolume);
  const musicVolume = useGameStore((s) => s.musicVolume);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const setVolume = useGameStore((s) => s.setVolume);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);
  const reducedMotion = useGameStore((s) => s.reducedMotion);
  const setReducedMotion = useGameStore((s) => s.setReducedMotion);
  const isMuted = useGameStore((s) => s.isMuted);
  const setMuted = useGameStore((s) => s.setMuted);
  const sensitivity = useGameStore((s) => s.motionSensitivity);
  const raceMode = useGameStore((s) => s.raceMode);
  const setRaceMode = useGameStore((s) => s.setRaceMode);

  const sliderStyle = {
    width: '100%', height: 4, appearance: 'none' as const,
    background: 'rgba(255,255,255,0.15)', borderRadius: 2, outline: 'none',
    cursor: 'pointer',
  };

  return (
    <div style={{
      width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
      alignItems: 'center', padding: '24px 16px', overflowY: 'auto',
      background: 'linear-gradient(180deg, #071A35, #0a2a5a)',
    }}>
      <h1 style={{
        fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 900,
        color: 'var(--turquoise)', marginBottom: 24, letterSpacing: '0.08em',
      }}>
        SETTINGS
      </h1>

      <div style={{ width: 'min(360px, 85vw)' }}>
        {/* Audio */}
        <h3 style={{
          fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700,
          color: 'var(--gold)', letterSpacing: '0.1em', marginBottom: 12,
        }}>
          AUDIO
        </h3>

        {[
          { label: 'Master', value: masterVolume, key: 'master' as const },
          { label: 'Music', value: musicVolume, key: 'music' as const },
          { label: 'SFX', value: sfxVolume, key: 'sfx' as const },
        ].map((s) => (
          <div key={s.key} style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{
              width: 60, fontSize: 12, color: 'rgba(255,255,255,0.6)',
              fontFamily: 'var(--font-body)', fontWeight: 600,
            }}>
              {s.label}
            </span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={s.value}
              onChange={(e) => setVolume(s.key, parseFloat(e.target.value))}
              style={sliderStyle}
            />
            <span style={{
              width: 36, fontSize: 12, color: 'rgba(255,255,255,0.4)',
              fontFamily: 'var(--font-display)', textAlign: 'right',
            }}>
              {Math.round(s.value * 100)}%
            </span>
          </div>
        ))}

        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'rgba(255,255,255,0.7)' }}>
          <input type="checkbox" checked={isMuted} onChange={(e) => setMuted(e.target.checked)} style={{ width: 18, height: 18 }} />
          Mute all sound
        </label>

        <h3 style={{
          fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700,
          color: 'var(--gold)', letterSpacing: '0.1em', marginBottom: 12, marginTop: 20,
        }}>
          RACE LENGTH
        </h3>
        <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          {RACE_MODES.map((m) => (
            <button key={m.id} onClick={() => setRaceMode(m)} style={{
              flex: 1, padding: '8px 4px', borderRadius: 8, fontSize: 11, fontWeight: 700,
              background: raceMode.id === m.id ? 'var(--turquoise)' : 'rgba(255,255,255,0.08)',
              color: raceMode.id === m.id ? 'var(--navy)' : 'rgba(255,255,255,0.6)',
            }}>
              {m.name}<br /><span style={{ fontWeight: 500 }}>{m.duration / 60} min</span>
            </button>
          ))}
        </div>
        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', marginBottom: 4 }}>
          Applies to Run and Ride. Quick Test is intended for developer testing.
        </div>

        <h3 style={{
          fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700,
          color: 'var(--gold)', letterSpacing: '0.1em', marginBottom: 12, marginTop: 20,
        }}>
          WEBCAM CONTROLS
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ width: 80, fontSize: 12, color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>Sensitivity</span>
          <input type="range" min="0.6" max="1.6" step="0.1" value={sensitivity}
            onChange={(e) => useGameStore.setState({ motionSensitivity: parseFloat(e.target.value) })}
            style={sliderStyle} aria-label="Webcam sensitivity" />
          <span style={{ width: 36, fontSize: 12, color: 'rgba(255,255,255,0.4)', textAlign: 'right' }}>{sensitivity.toFixed(1)}x</span>
        </div>

        {/* Graphics */}
        <h3 style={{
          fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700,
          color: 'var(--gold)', letterSpacing: '0.1em', marginBottom: 12, marginTop: 20,
        }}>
          GRAPHICS
        </h3>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          {(['low', 'medium', 'high'] as const).map((q) => (
            <button key={q} onClick={() => setGraphicsQuality(q)} style={{
              flex: 1, padding: '8px', borderRadius: 8, fontSize: 12, fontWeight: 700,
              fontFamily: 'var(--font-display)', textTransform: 'uppercase',
              background: graphicsQuality === q ? 'var(--turquoise)' : 'rgba(255,255,255,0.08)',
              color: graphicsQuality === q ? 'var(--navy)' : 'rgba(255,255,255,0.5)',
              transition: 'all 0.2s',
            }}>
              {q}
            </button>
          ))}
        </div>

        {/* Accessibility */}
        <h3 style={{
          fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700,
          color: 'var(--gold)', letterSpacing: '0.1em', marginBottom: 12, marginTop: 20,
        }}>
          ACCESSIBILITY
        </h3>

        <label style={{
          display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer',
          fontSize: 13, color: 'rgba(255,255,255,0.7)', fontFamily: 'var(--font-body)',
        }}>
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
            style={{ width: 18, height: 18, cursor: 'pointer' }}
          />
          Reduced motion
        </label>
      </div>

      <button onClick={() => setScreen('menu')} style={{
        padding: '10px 24px', borderRadius: 10, fontSize: 14, fontWeight: 700,
        fontFamily: 'var(--font-display)',
        background: 'rgba(255,255,255,0.1)', color: '#fff',
        border: '1px solid rgba(255,255,255,0.2)', marginTop: 32,
      }}>
        BACK
      </button>
    </div>
  );
}
