import { useGameStore } from '../stores/gameStore';
import { GAME_CONFIG } from '@escapesquid/shared';

export function DestinationSelect() {
  const setScreen = useGameStore((s) => s.setScreen);
  const startCycling = useGameStore((s) => s.startCycling);

  const setInputMode = useGameStore((s) => s.setInputMode);

  const singapore = GAME_CONFIG.destinations[0];

  return (
    <div style={{
      width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'safe center', padding: 16,
      background: 'linear-gradient(180deg, #071A35 0%, #0a2a5a 50%, #071A35 100%)',
      position: 'relative', overflowY: 'auto',
    }}>
      {/* Header */}
      <button onClick={() => setScreen('menu')} style={{
        position: 'absolute', top: 16, left: 16,
        padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
        background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)',
        border: '1px solid rgba(255,255,255,0.15)', transition: 'all 0.2s',
      }}>
        Back
      </button>

      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h1 style={{
          fontFamily: 'var(--font-display)', fontSize: 'clamp(24px, 4vw, 36px)',
          fontWeight: 900, color: 'var(--coral)', letterSpacing: '0.08em',
        }}>
          RIDE SINGAPORE
        </h1>
        <p style={{
          fontFamily: 'var(--font-body)', fontSize: 14, color: 'rgba(255,255,255,0.6)',
          letterSpacing: '0.15em', marginTop: 4,
        }}>
          Discover Singapore on two wheels
        </p>
      </div>

      {/* Featured destination card */}
      <div style={{
        width: 'min(400px, 90vw)',
        background: 'linear-gradient(135deg, rgba(0,229,212,0.08), rgba(23,105,255,0.08))',
        borderRadius: 16, border: '1px solid rgba(0,229,212,0.2)',
        padding: 24, marginBottom: 20,
      }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12,
        }}>
          <div style={{
            width: 8, height: 8, borderRadius: '50%', background: 'var(--turquoise)',
            boxShadow: '0 0 8px var(--turquoise)',
          }} />
          <span style={{
            fontSize: 11, fontWeight: 700, color: 'var(--turquoise)',
            letterSpacing: '0.15em', fontFamily: 'var(--font-display)',
          }}>
            FEATURED EXPERIENCE
          </span>
        </div>

        <h2 style={{
          fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 900,
          color: 'var(--white)', marginBottom: 8,
        }}>
          SINGAPORE CITY RIDE
        </h2>

        <div style={{
          display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16,
        }}>
          {singapore.landmarks.map((lm) => (
            <span key={lm} style={{
              padding: '4px 10px', borderRadius: 12, fontSize: 11, fontWeight: 600,
              background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.6)',
              border: '1px solid rgba(255,255,255,0.1)',
            }}>
              {lm}
            </span>
          ))}
        </div>

        <p style={{
          fontSize: 13, color: 'rgba(255,255,255,0.5)', lineHeight: 1.5,
          fontFamily: 'var(--font-body)', marginBottom: 16,
        }}>
          A stylized virtual ride along the Singapore waterfront, inspired by Marina Barrage, Gardens by the Bay
          and the city skyline. Hold your cadence in the target zone, collect coins and pass landmark checkpoints.
        </p>

        <button onClick={() => setScreen('ride-setup')} style={{
          width: '100%', padding: '14px', borderRadius: 12, fontSize: 16, fontWeight: 900, marginBottom: 10,
          fontFamily: 'var(--font-display)', letterSpacing: '0.06em',
          background: 'linear-gradient(135deg, var(--turquoise), #00c4b6)', color: 'var(--navy)',
        }}>
          PEDAL WITH CAMERA
          <div style={{ fontSize: 11, fontWeight: 600, fontFamily: 'var(--font-body)', letterSpacing: 0, opacity: 0.75, marginTop: 2 }}>
            Stationary bike or Brompton on a trainer · tracks your shoulders
          </div>
        </button>
        <button onClick={() => { setInputMode('keyboard'); startCycling(); }} style={{
          width: '100%', padding: '14px', borderRadius: 12, fontSize: 16, fontWeight: 900,
          fontFamily: 'var(--font-display)', letterSpacing: '0.06em',
          background: 'linear-gradient(135deg, var(--coral), #e54e49)',
          color: '#fff', boxShadow: '0 4px 20px rgba(255,97,92,0.3)',
          transition: 'all 0.2s',
        }}>
          START VIRTUAL RIDE
          <div style={{ fontSize: 11, fontWeight: 600, fontFamily: 'var(--font-body)', letterSpacing: 0, opacity: 0.85, marginTop: 2 }}>
            No bike needed · keyboard or touch
          </div>
        </button>
      </div>

      {/* Future destinations */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8,
        width: 'min(400px, 90vw)',
      }}>
        {GAME_CONFIG.destinations.slice(1).map((dest) => (
          <div key={dest.id} style={{
            padding: '12px 8px', borderRadius: 10, textAlign: 'center',
            background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
            opacity: 0.5,
          }}>
            <div style={{
              fontSize: 13, fontWeight: 700, color: 'rgba(255,255,255,0.4)',
              fontFamily: 'var(--font-display)',
            }}>
              {dest.name}
            </div>
            <div style={{
              fontSize: 10, color: 'rgba(255,255,255,0.3)',
              fontFamily: 'var(--font-body)', marginTop: 2,
            }}>
              {dest.subtitle}
            </div>
          </div>
        ))}
      </div>

      {/* Brompton Integration Concept label */}
      <div style={{
        marginTop: 20, padding: '6px 16px', borderRadius: 8,
        border: '1px solid rgba(255,255,255,0.1)',
        fontSize: 10, color: 'rgba(255,255,255,0.3)',
        letterSpacing: '0.1em', fontFamily: 'var(--font-body)',
      }}>
        Brompton Experiences — Integration Concept
      </div>
    </div>
  );
}
