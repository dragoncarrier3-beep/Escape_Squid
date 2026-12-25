import { useEffect, useState } from 'react';
import { useGameStore } from '../stores/gameStore';

const SAMPLE_PLAYERS = [
  { name: 'Mei Lin', score: 18400 }, { name: 'Arjun', score: 15950 }, { name: 'Sofia', score: 12700 },
  { name: 'Daniel', score: 9800 }, { name: 'Hana', score: 7250 }, { name: 'Marcus', score: 4100 },
];

const GIVEAWAYS = [
  { rank: '1st', title: 'Grand prize', color: 'var(--gold)' },
  { rank: '2nd – 3rd', title: 'Runner-up prize', color: '#d5dbe3' },
  { rank: 'Top 10', title: 'Partner voucher', color: '#e0955a' },
  { rank: 'Everyone', title: 'Singapore passport stamp', color: 'var(--turquoise)' },
];

const hasVoucher = () => { try { return localStorage.getItem('escapesquid_voucher_brompton') === 'true'; } catch { return false; } };

export function LeaderboardScreen() {
  const reset = useGameStore((s) => s.reset);
  const leaderboard = useGameStore((s) => s.leaderboard);
  const setLeaderboard = useGameStore((s) => s.setLeaderboard);
  const personalBest = useGameStore((s) => s.personalBest);
  const playerName = useGameStore((s) => s.playerName);
  const [voucher] = useState(hasVoucher);

  useEffect(() => {
    fetch('/leaderboard')
      .then((r) => r.json())
      .then((data) => setLeaderboard(data))
      .catch(() => {});
  }, []);

  const isSample = leaderboard.length === 0;
  const rows = isSample
    ? [...SAMPLE_PLAYERS.map((p) => ({ ...p, you: false })),
       ...(personalBest > 0 ? [{ name: playerName || 'You', score: personalBest, you: true }] : [])]
        .sort((a, b) => b.score - a.score)
    : leaderboard.slice(0, 10).map((e) => ({ name: e.name, score: e.score, you: false }));

  return (
    <div style={{
      width: '100%', height: '100%', overflowY: 'auto', padding: '24px 16px',
      background: 'linear-gradient(180deg, #071A35, #0a2a5a)',
    }}>
      <div style={{ width: 'min(880px, 100%)', margin: '0 auto' }}>
        <button onClick={reset} style={{
          padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600, background: 'rgba(255,255,255,0.1)', color: '#fff',
        }}>
          Back
        </button>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(22px, 4vw, 32px)', fontWeight: 900, margin: '16px 0 18px' }}>
          RANK &amp; GIVEAWAYS
        </h1>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: 28 }}>
          <section>
            <h2 style={heading}>Players' rank</h2>
            <p style={note}>{isSample ? 'Sample players, shown with your own best score.' : 'Results from races on this server.'}</p>
            {rows.map((row, i) => (
              <div key={`${row.name}${i}`} style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 8,
                background: row.you ? 'rgba(0,229,212,0.18)' : 'transparent',
                borderBottom: '1px solid rgba(255,255,255,0.08)',
              }}>
                <span style={{ width: 26, fontWeight: 900, fontFamily: 'var(--font-display)', color: ['var(--gold)', '#d5dbe3', '#e0955a'][i] ?? 'rgba(255,255,255,0.7)' }}>{i + 1}</span>
                <span style={{ flex: 1, fontWeight: 600 }}>{row.name}{row.you && row.name !== 'You' ? ' (you)' : ''}</span>
                <span style={{ fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>{row.score.toLocaleString('en-US')}</span>
              </div>
            ))}
            {isSample && personalBest === 0 && <p style={{ ...note, marginTop: 12 }}>Finish a run to see your name here.</p>}
          </section>

          <section>
            <h2 style={heading}>Giveaways</h2>
            <p style={note}>Sample prizes. EscapeSquid sets the points and prizes.</p>
            {GIVEAWAYS.map((g) => (
              <div key={g.rank} style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <span style={{ width: 92, fontWeight: 800, color: g.color }}>{g.rank}</span>
                <span style={{ fontWeight: 600 }}>{g.title}</span>
              </div>
            ))}

            <h2 style={{ ...heading, marginTop: 26 }}>My vouchers</h2>
            {voucher ? <VoucherTicket /> : <p style={note}>Finish Ride Singapore to unlock a sample Brompton Experiences voucher.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

export function VoucherTicket() {
  return (
    <div data-testid="voucher" style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
      padding: '12px 16px', borderRadius: 10, margin: '8px 0 14px',
      background: 'var(--gold)', color: 'var(--navy)',
    }}>
      <div>
        <div style={{ fontWeight: 900, fontSize: 15 }}>Brompton ride voucher</div>
        <div style={{ fontSize: 12, fontWeight: 600 }}>Sample only. Cannot be redeemed.</div>
      </div>
      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 15, padding: '6px 10px', border: '2px dashed var(--navy)', borderRadius: 6 }}>
        SAMPLE-SG27
      </div>
    </div>
  );
}

const heading: React.CSSProperties = { fontSize: 18, fontWeight: 800, marginBottom: 4 };
const note: React.CSSProperties = { fontSize: 13, color: 'rgba(255,255,255,0.7)', marginBottom: 10 };
