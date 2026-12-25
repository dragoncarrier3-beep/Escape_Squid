import { useEffect, useState } from 'react';
import { useGameStore } from '../stores/gameStore';
import { GAME_CONFIG } from '@escapesquid/shared';
import { RunnerIcon } from '../components/RunnerIcon';
import { PassportStamp } from '../components/PassportStamp';
import { audioManager } from '../audio/useAudio';
import { socketManager } from '../multiplayer/SocketManager';

function MultiplayerResults() {
  const results = useGameStore((s) => s.raceResults);
  const countdown = useGameStore((s) => s.mpCountdown);
  const opponentConnected = useGameStore((s) => s.opponentConnected);
  const [iReady, setIReady] = useState(false);
  const [oppReady, setOppReady] = useState(false);

  useEffect(() => {
    const socket = socketManager.getSocket();
    if (!socket) return;
    const onReady = (id: string) => {
      if (id === socket.id) setIReady(true);
      else setOppReady(true);
    };
    socket.on('room:player-ready', onReady);
    return () => { socket.off('room:player-ready', onReady); };
  }, []);

  if (!results) {
    return <div style={{ color: 'rgba(255,255,255,0.6)', marginBottom: 16 }}>Waiting for final results from the server…</div>;
  }
  const myId = socketManager.id;
  const myRank = results.rankings.findIndex((r) => r.playerId === myId) + 1;

  return (
    <div data-testid="mp-results" style={{ width: 'min(380px, 92vw)', marginBottom: 18 }}>
      <div style={{ textAlign: 'center', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 22, color: myRank === 1 ? 'var(--gold)' : 'var(--turquoise)', marginBottom: 10 }}>
        {myRank === 1 ? 'YOU WIN!' : myRank > 0 ? `YOU FINISHED ${myRank === 2 ? '2ND' : `#${myRank}`}` : 'RACE RESULTS'}
      </div>
      {results.rankings.map((r, i) => (
        <div key={r.playerId} style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 10, marginBottom: 6,
          background: r.playerId === myId ? 'rgba(0,229,212,0.12)' : 'rgba(255,255,255,0.05)',
          border: `1px solid ${r.playerId === myId ? 'rgba(0,229,212,0.4)' : 'rgba(255,255,255,0.08)'}`,
        }}>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 18, width: 26, color: i === 0 ? 'var(--gold)' : '#fff' }}>{i + 1}</span>
          <span style={{ flex: 1, fontWeight: 700 }}>
            {r.name}{r.playerId === myId ? ' (you)' : ''}
            {r.disconnected && <span style={{ color: 'var(--coral)', fontSize: 11, marginLeft: 6 }}>DISCONNECTED</span>}
          </span>
          <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>{r.coins} coins</span>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, color: 'var(--gold)' }}>{r.score.toLocaleString()}</span>
        </div>
      ))}
      <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', textAlign: 'center', marginTop: 4 }}>
        Scores validated by the race server.
      </div>
      {opponentConnected && (
        <div style={{ textAlign: 'center', marginTop: 12 }}>
          {countdown > 0 ? (
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 36, fontWeight: 900, color: 'var(--turquoise)' }}>{countdown}</div>
          ) : (
            <button onClick={() => socketManager.ready()} disabled={iReady} style={{
              padding: '11px 28px', borderRadius: 10, fontSize: 14, fontWeight: 900, fontFamily: 'var(--font-display)',
              background: iReady ? 'rgba(255,255,255,0.1)' : 'var(--gold)', color: iReady ? 'rgba(255,255,255,0.6)' : 'var(--navy)',
            }}>
              {iReady ? (oppReady ? 'STARTING…' : 'WAITING FOR OPPONENT') : oppReady ? 'ACCEPT REMATCH' : 'REMATCH'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function ResultsScreen() {
  const score = useGameStore((s) => s.score);
  const coins = useGameStore((s) => s.coins);
  const bestCombo = useGameStore((s) => s.bestCombo);
  const obstaclesAvoided = useGameStore((s) => s.obstaclesAvoided);
  const personalBest = useGameStore((s) => s.personalBest);
  const startRace = useGameStore((s) => s.startRace);
  const setScreen = useGameStore((s) => s.setScreen);
  const reset = useGameStore((s) => s.reset);
  const isMultiplayer = useGameStore((s) => s.isMultiplayer);

  const leaveToMenu = () => {
    if (isMultiplayer) {
      socketManager.leaveRoom();
      socketManager.disconnect();
    }
    reset();
  };

  const [displayScore, setDisplayScore] = useState(0);
  const [showStamp, setShowStamp] = useState(false);

  useEffect(() => {
    audioManager.playFinish();

    // Animate score counting
    const duration = 1500;
    const startTime = Date.now();
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.floor(score * eased));
      if (progress < 1) requestAnimationFrame(animate);
    };
    animate();

    setTimeout(() => setShowStamp(true), 2000);
  }, [score]);

  const isNewBest = score >= personalBest && score > 0;

  return (
    <div style={{
      width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
      alignItems: 'center', padding: '24px 16px', overflowY: 'auto',
      background: 'linear-gradient(180deg, #071A35 0%, #0a2a5a 50%, #071A35 100%)',
      position: 'relative',
    }}>
      {/* Confetti effect */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        {Array.from({ length: 30 }).map((_, i) => (
          <div key={i} style={{
            position: 'absolute',
            left: `${Math.random() * 100}%`,
            top: `${-10 - Math.random() * 20}%`,
            width: 8, height: 8,
            background: ['var(--turquoise)', 'var(--coral)', 'var(--gold)', 'var(--royal-blue)'][i % 4],
            borderRadius: i % 3 === 0 ? '50%' : '2px',
            animation: `confettiFall ${2 + Math.random() * 3}s ease-in ${Math.random() * 2}s infinite`,
            transform: `rotate(${Math.random() * 360}deg)`,
          }} />
        ))}
      </div>

      <style>{`
        @keyframes confettiFall {
          0% { transform: translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateY(110vh) rotate(720deg); opacity: 0; }
        }
      `}</style>

      {/* Title */}
      <div style={{ textAlign: 'center', marginBottom: 24, animation: 'slideUp 0.6s ease-out' }}>
        <RunnerIcon size={48} />
        <h1 style={{
          fontFamily: 'var(--font-display)', fontSize: 'clamp(24px, 4vw, 40px)',
          fontWeight: 900, color: 'var(--turquoise)', marginTop: 8,
          letterSpacing: '0.08em',
        }}>
          RACE COMPLETE!
        </h1>
        {isNewBest && (
          <div style={{
            fontSize: 14, fontWeight: 700, color: 'var(--gold)',
            fontFamily: 'var(--font-display)', marginTop: 4,
            animation: 'pulse 1s ease-in-out infinite',
          }}>
            NEW PERSONAL BEST!
          </div>
        )}
      </div>

      {isMultiplayer && <MultiplayerResults />}

      {/* Score */}
      <div style={{
        fontSize: 'clamp(40px, 8vw, 72px)', fontWeight: 900,
        fontFamily: 'var(--font-display)', color: 'var(--gold)',
        textShadow: '0 4px 20px rgba(255,189,38,0.5)',
        marginBottom: 20,
      }}>
        {displayScore.toLocaleString()}
        {isMultiplayer && (
          <div style={{ fontSize: 11, textAlign: 'center', color: 'rgba(255,255,255,0.45)', letterSpacing: '0.1em' }}>
            YOUR LOCAL SCORE · OFFICIAL RESULT ABOVE INCLUDES FINISH BONUS
          </div>
        )}
      </div>

      {/* Stats */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12,
        width: 'min(320px, 85vw)', marginBottom: 24,
      }}>
        {[
          { label: 'Coins', value: coins, color: 'var(--gold)' },
          { label: 'Obstacles Dodged', value: obstaclesAvoided, color: 'var(--turquoise)' },
          { label: 'Best Combo', value: `${bestCombo}x`, color: 'var(--coral)' },
          { label: 'Levels', value: `${GAME_CONFIG.levels.length} / ${GAME_CONFIG.levels.length}`, color: 'var(--royal-blue)' },
        ].map((stat) => (
          <div key={stat.label} style={{
            background: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: '12px 16px',
            border: '1px solid rgba(255,255,255,0.08)',
          }}>
            <div style={{
              fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.5)',
              fontFamily: 'var(--font-body)', letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}>
              {stat.label}
            </div>
            <div style={{
              fontSize: 22, fontWeight: 900, color: stat.color,
              fontFamily: 'var(--font-display)', marginTop: 2,
            }}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
        {!isMultiplayer && <button onClick={startRace} style={{
          padding: '12px 24px', borderRadius: 10, fontSize: 15, fontWeight: 900,
          fontFamily: 'var(--font-display)', letterSpacing: '0.05em',
          background: 'linear-gradient(135deg, var(--turquoise), #00c4b6)',
          color: 'var(--navy)', boxShadow: '0 4px 15px rgba(0,229,212,0.3)',
        }}>
          PLAY AGAIN
        </button>}
        <button onClick={leaveToMenu} style={{
          padding: '12px 24px', borderRadius: 10, fontSize: 15, fontWeight: 700,
          fontFamily: 'var(--font-display)', letterSpacing: '0.05em',
          background: 'rgba(255,255,255,0.1)', color: '#fff',
          border: '1px solid rgba(255,255,255,0.2)',
        }}>
          MENU
        </button>
        <button onClick={() => setScreen('passport')} style={{
          padding: '12px 24px', borderRadius: 10, fontSize: 15, fontWeight: 700,
          fontFamily: 'var(--font-display)', letterSpacing: '0.05em',
          background: 'rgba(0,229,212,0.12)', color: 'var(--turquoise)',
          border: '1px solid rgba(0,229,212,0.3)',
        }}>
          MY PASSPORT
        </button>
        {!isMultiplayer && <button onClick={() => setScreen('leaderboard')} style={{
          padding: '12px 24px', borderRadius: 10, fontSize: 15, fontWeight: 700,
          fontFamily: 'var(--font-display)', letterSpacing: '0.05em',
          background: 'rgba(255,189,38,0.2)', color: 'var(--gold)',
        }}>
          RANK &amp; GIVEAWAYS
        </button>}
      </div>

      {showStamp && <PassportStamp />}
    </div>
  );
}
