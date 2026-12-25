import { useGameStore } from '../stores/gameStore';

export function ScorePopups() {
  const scorePopups = useGameStore((s) => s.scorePopups);

  return (
    <div style={{
      position: 'absolute', inset: 0, pointerEvents: 'none',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center',
    }}>
      {scorePopups.map((popup) => (
        <div
          key={popup.id}
          style={{
            position: 'absolute',
            top: `${popup.y * 100}%`,
            left: `${popup.x * 100}%`,
            transform: 'translate(-50%, -50%)',
            fontFamily: 'var(--font-display)',
            fontSize: popup.text.includes('PERFECT') || popup.text.includes('ORCHID') ? 22 : 18,
            fontWeight: 900,
            color: popup.text.includes('PERFECT') ? 'var(--turquoise)' :
              popup.text.includes('ORCHID') ? '#c060ff' :
              popup.text.includes('x') ? 'var(--coral)' : 'var(--gold)',
            textShadow: '0 2px 10px rgba(0,0,0,0.5)',
            animation: 'scoreFloat 1.2s ease-out forwards',
            letterSpacing: '0.05em',
          }}
        >
          {popup.text}
        </div>
      ))}
    </div>
  );
}
