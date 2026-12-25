import { useGameStore } from '../stores/gameStore';
import { GAME_CONFIG } from '@escapesquid/shared';

function readFlag(key: string) {
  try { return localStorage.getItem(key) === 'true'; } catch { return false; }
}

export function PassportScreen() {
  const reset = useGameStore((s) => s.reset);
  const personalBest = useGameStore((s) => s.personalBest);
  const rideBest = useGameStore((s) => s.cyclingBestDistance);

  const stamps = [
    { id: 'run', title: 'MARINA BAY RUN', earned: readFlag('escapesquid_passport_singapore'),
      detail: personalBest > 0 ? `Best score ${personalBest.toLocaleString()}` : 'Complete Run Singapore', color: '#00E5D4' },
    { id: 'ride', title: 'CITY RIDE', earned: readFlag('escapesquid_passport_singapore_ride'),
      detail: rideBest > 0 ? `Best ${rideBest.toFixed(2)} km` : 'Complete Ride Singapore', color: '#FF615C' },
  ];

  return (
    <div style={{
      width: '100%', height: '100%', overflowY: 'auto', padding: '24px 16px',
      background: 'linear-gradient(180deg, #071A35 0%, #0a2a5a 50%, #071A35 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18,
    }}>
      <button onClick={reset} style={{
        alignSelf: 'flex-start', padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
        background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)',
      }}>
        Back
      </button>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(24px, 4vw, 36px)', fontWeight: 900, color: 'var(--gold)' }}>
        MY PASSPORT
      </h1>

      <div style={{ fontSize: 12, letterSpacing: '0.15em', color: 'var(--turquoise)', fontFamily: 'var(--font-display)' }}>
        SINGAPORE
      </div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center' }}>
        {stamps.map((s) => (
          <div key={s.id} style={{
            width: 150, height: 150, borderRadius: '50%', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 12,
            border: `3px dashed ${s.earned ? s.color : 'rgba(255,255,255,0.15)'}`,
            color: s.earned ? s.color : 'rgba(255,255,255,0.3)',
            transform: s.earned ? 'rotate(-6deg)' : 'none',
            background: s.earned ? 'rgba(255,255,255,0.04)' : 'transparent',
          }}>
            <div style={{ fontSize: 9, letterSpacing: '0.2em' }}>SINGAPORE</div>
            <div style={{ fontSize: 14, fontWeight: 900, fontFamily: 'var(--font-display)', margin: '4px 0' }}>{s.title}</div>
            <div style={{ fontSize: 10 }}>{s.earned ? s.detail : 'LOCKED'}</div>
            {!s.earned && <div style={{ fontSize: 9, marginTop: 4 }}>{s.detail}</div>}
          </div>
        ))}
      </div>

      <div style={{ fontSize: 12, letterSpacing: '0.15em', color: 'rgba(255,255,255,0.5)', fontFamily: 'var(--font-display)', marginTop: 8 }}>
        FUTURE DESTINATIONS (CONCEPT)
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8, width: 'min(420px, 92vw)' }}>
        {GAME_CONFIG.destinations.filter((d) => !d.available).map((d) => (
          <div key={d.id} style={{
            padding: '12px 6px', borderRadius: 10, textAlign: 'center',
            border: '1px dashed rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.35)',
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-display)' }}>{d.name}</div>
            <div style={{ fontSize: 9 }}>Not yet available</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', textAlign: 'center', maxWidth: 360 }}>
        Stamps are stored only in this browser.
      </div>
    </div>
  );
}
