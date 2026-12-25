import { useEffect, useState } from 'react';
import { useGameStore } from '../stores/gameStore';
import { GAME_CONFIG } from '@escapesquid/shared';
import { PassportStamp } from '../components/PassportStamp';
import { VoucherTicket } from './LeaderboardScreen';
import { cameraManager } from '../motion/CameraManager';
import { audioManager } from '../audio/useAudio';

export function CyclingResultsScreen() {
  const score = useGameStore((s) => s.score);
  const distanceKm = useGameStore((s) => s.cyclingDistance);
  const checkpoints = useGameStore((s) => s.cyclingCheckpoints);
  const maxSpeed = useGameStore((s) => s.cyclingMaxSpeed);
  const cadenceIntegral = useGameStore((s) => s.cyclingCadenceIntegral);
  const elapsed = useGameStore((s) => s.cyclingElapsed);
  const bestKm = useGameStore((s) => s.cyclingBestDistance);
  const startCycling = useGameStore((s) => s.startCycling);
  const setScreen = useGameStore((s) => s.setScreen);
  const reset = useGameStore((s) => s.reset);

  const usedCamera = useGameStore((s) => s.inputMode === 'camera');
  const rideAgain = usedCamera ? () => setScreen('ride-setup') : startCycling;

  const [showCard, setShowCard] = useState(false);
  const avgCadence = elapsed > 0 ? Math.round(cadenceIntegral / elapsed) : 0;
  const isNewBest = distanceKm > 0 && distanceKm >= bestKm;
  const { bromptonUrl, bromptonFallbackUrl } = GAME_CONFIG.destinations[0];

  useEffect(() => {
    cameraManager.releaseCamera();
    audioManager.playFinish();
    const t = setTimeout(() => setShowCard(true), 1800);
    return () => clearTimeout(t);
  }, []);

  const stats = [
    { label: 'Virtual Distance', value: `${distanceKm.toFixed(2)} km`, color: 'var(--coral)' },
    { label: 'Est. Avg Cadence', value: `${avgCadence} RPM`, color: 'var(--turquoise)' },
    { label: 'Top Speed', value: `${maxSpeed.toFixed(1)} km/h`, color: 'var(--gold)' },
    { label: 'Checkpoints', value: String(checkpoints), color: 'var(--royal-blue)' },
  ];

  return (
    <div style={{
      width: '100%', height: '100%', overflowY: 'auto', padding: '24px 16px',
      background: 'linear-gradient(180deg, #071A35 0%, #0a2a5a 50%, #071A35 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
    }}>
      <div style={{ textAlign: 'center', animation: 'slideUp 0.6s ease-out' }}>
        <div style={{ fontSize: 12, letterSpacing: '0.2em', color: 'var(--coral)', fontFamily: 'var(--font-display)' }}>
          SINGAPORE CITY RIDE
        </div>
        <h1 style={{
          fontFamily: 'var(--font-display)', fontSize: 'clamp(24px, 4vw, 38px)',
          fontWeight: 900, color: 'var(--turquoise)', letterSpacing: '0.06em',
        }}>
          RIDE COMPLETED
        </h1>
        {isNewBest && (
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>
            NEW PERSONAL BEST DISTANCE
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', gap: '16px 48px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
      <div style={{
        fontSize: 'clamp(36px, 7vw, 60px)', fontWeight: 900, fontFamily: 'var(--font-display)',
        color: 'var(--gold)', textShadow: '0 4px 20px rgba(255,189,38,0.4)',
      }}>
        {score.toLocaleString()}
        <div style={{ fontSize: 11, textAlign: 'center', color: 'rgba(255,255,255,0.5)', letterSpacing: '0.15em' }}>
          CHALLENGE SCORE
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, width: 'min(360px, 92vw)' }}>
        {stats.map((s) => (
          <div key={s.label} style={{
            background: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: '10px 14px',
            border: '1px solid rgba(255,255,255,0.08)',
          }}>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              {s.label}
            </div>
            <div style={{ fontSize: 20, fontWeight: 900, color: s.color, fontFamily: 'var(--font-display)' }}>
              {s.value}
            </div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', textAlign: 'center', maxWidth: 360 }}>
        Personal best: {bestKm.toFixed(2)} km · {usedCamera ? 'Cadence is estimated from your shoulder movement.' : 'Cadence is simulated, not measured.'}
      </div>

      <PassportStamp storageKey="escapesquid_passport_singapore_ride" />
      </div>

      {showCard && (
        <div data-testid="brompton-card" style={{
          width: 'min(420px, 92vw)', borderRadius: 16, padding: 22,
          background: 'linear-gradient(135deg, rgba(255,97,92,0.14), rgba(0,229,212,0.10))',
          border: '1px solid rgba(255,255,255,0.15)', animation: 'slideUp 0.6s ease-out',
          boxShadow: '0 10px 40px rgba(0,0,0,0.35)',
        }}>
          <div style={{ fontSize: 10, letterSpacing: '0.15em', color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>
            EXPLORE IN REAL LIFE
          </div>
          <p style={{ fontSize: 17, fontWeight: 700, color: '#fff', margin: '8px 0 6px', lineHeight: 1.4 }}>
            You've explored Singapore virtually.<br />Ready to experience it in real life?
          </p>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', marginBottom: 14, lineHeight: 1.5 }}>
            Brompton Experiences runs curated Brompton rides in Singapore, including a City Ride
            past waterfront landmarks such as Marina Barrage and Gardens by the Bay.
          </p>
          <VoucherTicket />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <a href={bromptonUrl} target="_blank" rel="noopener noreferrer" style={{
              display: 'block', textAlign: 'center', textDecoration: 'none',
              padding: '13px', borderRadius: 10, fontSize: 15, fontWeight: 900,
              fontFamily: 'var(--font-display)', letterSpacing: '0.05em',
              background: 'linear-gradient(135deg, var(--coral), #e54e49)', color: '#fff',
            }}>
              EXPLORE THE REAL RIDE
            </a>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={rideAgain} style={secondary('var(--turquoise)', 'var(--navy)')}>RIDE AGAIN</button>
              <button onClick={() => setScreen('passport')} style={secondary('rgba(255,255,255,0.12)', '#fff')}>
                VIEW MY PASSPORT
              </button>
            </div>
            <button onClick={() => setScreen('leaderboard')} style={secondary('rgba(255,189,38,0.2)', 'var(--gold)')}>RANK &amp; GIVEAWAYS</button>
            <button onClick={reset} style={{ ...secondary('transparent', 'rgba(255,255,255,0.6)'), flex: 'none' }}>
              MAIN MENU
            </button>
          </div>
          <a href={bromptonFallbackUrl} target="_blank" rel="noopener noreferrer" style={{
            display: 'block', marginTop: 10, textAlign: 'center', fontSize: 11, color: 'var(--turquoise)',
          }}>
            Browse all Singapore rides
          </a>
          <div style={{ marginTop: 8, fontSize: 9, color: 'rgba(255,255,255,0.35)', textAlign: 'center' }}>
            Brompton Experiences — Integration Concept. Opens the official site in a new tab; no game data is shared.
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

function secondary(bg: string, color: string): React.CSSProperties {
  return {
    flex: 1, padding: '11px', borderRadius: 10, fontSize: 13, fontWeight: 800,
    fontFamily: 'var(--font-display)', background: bg, color,
  };
}
