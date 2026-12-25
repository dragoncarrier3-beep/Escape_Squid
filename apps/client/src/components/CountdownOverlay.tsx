import { useEffect, useState } from 'react';
import { useGameStore } from '../stores/gameStore';
import { audioManager } from '../audio/useAudio';

export function CountdownOverlay() {
  const raceStartAt = useGameStore((s) => s.raceStartAt);
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    let last = '';
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const remaining = raceStartAt - performance.now();
      const next = remaining > 0 ? String(Math.ceil(remaining / 1000)) : remaining > -700 ? 'GO!' : null;
      if (next !== last) {
        if (next === 'GO!') audioManager.playCountdown(true);
        else if (next) audioManager.playCountdown(false);
        last = next ?? '';
        setLabel(next);
      }
      if (next !== null) timer = setTimeout(tick, 50);
    };
    tick();
    return () => clearTimeout(timer);
  }, [raceStartAt]);

  if (!label) return null;
  return (
    <div style={{
      position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
      pointerEvents: 'none',
    }}>
      <div key={label} style={{
        fontFamily: 'var(--font-display)', fontSize: 'clamp(64px, 14vw, 140px)', fontWeight: 900,
        color: label === 'GO!' ? 'var(--gold)' : '#fff', textShadow: '0 6px 30px rgba(7,26,53,0.6)',
        animation: 'pulse 0.5s ease-out',
      }}>
        {label}
      </div>
    </div>
  );
}
