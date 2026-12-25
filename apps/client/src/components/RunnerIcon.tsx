export function RunnerIcon({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Runner silhouette */}
      <circle cx="58" cy="18" r="10" fill="url(#runnerGrad)" />
      <path d="M 52 28 L 46 50 L 36 68" stroke="url(#runnerGrad)" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M 46 50 L 60 72" stroke="url(#runnerGrad)" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M 52 28 L 70 38" stroke="url(#runnerGrad)" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M 52 28 L 34 36" stroke="url(#runnerGrad)" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M 46 50 L 52 42" stroke="url(#runnerGrad)" strokeWidth="5" strokeLinecap="round" fill="none" />
      {/* Speed lines */}
      <path d="M 22 30 L 12 30" stroke="#00E5D4" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      <path d="M 24 40 L 10 40" stroke="#00E5D4" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      <path d="M 20 50 L 14 50" stroke="#00E5D4" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
      {/* Ground dash */}
      <path d="M 28 80 L 72 80" stroke="url(#runnerGrad)" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 4" />
      <defs>
        <linearGradient id="runnerGrad" x1="20" y1="10" x2="70" y2="80">
          <stop offset="0%" stopColor="#00E5D4" />
          <stop offset="100%" stopColor="#00b8aa" />
        </linearGradient>
      </defs>
    </svg>
  );
}
