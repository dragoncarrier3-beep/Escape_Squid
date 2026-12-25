import { useEffect, useState } from 'react';
import { audioManager } from '../audio/useAudio';

export function PassportStamp({ storageKey = 'escapesquid_passport_singapore' }: { storageKey?: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(true);
      audioManager.playOrchid();
      try {
        localStorage.setItem(storageKey, 'true');
      } catch {}
    }, 300);
    return () => clearTimeout(timer);
  }, [storageKey]);

  return (
    <div style={{
      width: 'min(220px, 60vw)', aspectRatio: '1',
      position: 'relative', marginBottom: 12,
      animation: visible ? 'stampIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards' : 'none',
      opacity: visible ? 1 : 0,
      transform: visible ? 'scale(1)' : 'scale(2)',
      transition: 'opacity 0.3s, transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
    }}>
      <style>{`
        @keyframes stampIn {
          0% { transform: scale(2.5) rotate(-15deg); opacity: 0; }
          60% { transform: scale(0.9) rotate(2deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
      `}</style>
      <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: '100%' }}>
        {/* Outer border */}
        <circle cx="100" cy="100" r="90" stroke="#00E5D4" strokeWidth="3" strokeDasharray="6 4" fill="none" opacity="0.8" />
        <circle cx="100" cy="100" r="82" stroke="#00E5D4" strokeWidth="1.5" fill="none" opacity="0.5" />

        {/* Skyline silhouette */}
        <path d="M 30 130 L 30 110 L 45 90 L 50 110 L 55 85 L 60 110 L 65 90 L 70 110 L 85 70 L 90 110 L 95 65 L 100 72 L 105 65 L 110 110 L 115 70 L 120 110 L 135 95 L 140 110 L 145 100 L 150 110 L 155 105 L 160 110 L 170 130 Z"
          fill="#00E5D4" opacity="0.3" />

        {/* Merlion-inspired shape */}
        <path d="M 85 140 Q 90 130 95 135 Q 100 125 105 135 Q 110 130 115 140"
          stroke="#00E5D4" strokeWidth="2" fill="none" opacity="0.6" />

        {/* Text */}
        <text x="100" y="58" textAnchor="middle" fontFamily="Orbitron, sans-serif" fontWeight="900"
          fontSize="16" fill="#00E5D4" letterSpacing="1">
          SINGAPORE
        </text>
        <text x="100" y="158" textAnchor="middle" fontFamily="Orbitron, sans-serif" fontWeight="700"
          fontSize="11" fill="#00E5D4" letterSpacing="1">
          SUMMER 2027
        </text>
        <text x="100" y="172" textAnchor="middle" fontFamily="Orbitron, sans-serif" fontWeight="600"
          fontSize="7" fill="#00E5D4" letterSpacing="1.5" opacity="0.7">
          ESCAPESQUID
        </text>

        {/* Orchid decorations */}
        <circle cx="40" cy="100" r="3" fill="#FF615C" opacity="0.6" />
        <circle cx="160" cy="100" r="3" fill="#FF615C" opacity="0.6" />
        <circle cx="50" cy="85" r="2" fill="#c060ff" opacity="0.5" />
        <circle cx="150" cy="85" r="2" fill="#c060ff" opacity="0.5" />

        {/* Firework sparkles */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle key={i}
            cx={100 + Math.cos(i * 1.05) * 70}
            cy={100 + Math.sin(i * 1.05) * 70}
            r="1.5" fill="#FFBD26" opacity="0.6" />
        ))}

        {/* Stars */}
        <polygon points="100,20 102,26 108,26 103,30 105,36 100,32 95,36 97,30 92,26 98,26"
          fill="#FFBD26" opacity="0.7" />
      </svg>
    </div>
  );
}
