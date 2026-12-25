import { Suspense, useCallback, useEffect } from 'react';
import { cameraManager } from '../motion/CameraManager';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGameStore } from '../stores/gameStore';
import { MenuBackground } from '../game/environments/MenuBackground';
import { RunnerIcon } from '../components/RunnerIcon';

function CameraRig() {
  useFrame(({ camera, clock }) => {
    const t = clock.elapsedTime * 0.12;
    camera.position.set(-3 + Math.sin(t) * 2, 3 + Math.sin(t * 0.5) * 0.4, 9);
    camera.lookAt(2, 2, -12);
  });
  return null;
}

const smallBtn = (bg: string, color: string, border: string): React.CSSProperties => ({
  flex: 1, padding: '10px', borderRadius: 10, fontSize: 12, fontWeight: 600,
  background: bg, color, border: `1px solid ${border}`, transition: 'all 0.2s',
});

export function MainMenu() {
  const setScreen = useGameStore((s) => s.setScreen);
  const startRace = useGameStore((s) => s.startRace);
  const setInputMode = useGameStore((s) => s.setInputMode);
  const setGameMode = useGameStore((s) => s.setGameMode);
  const toggleFullscreen = useGameStore((s) => s.toggleFullscreen);
  const isMuted = useGameStore((s) => s.isMuted);
  const setMuted = useGameStore((s) => s.setMuted);
  const playerName = useGameStore((s) => s.playerName);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const character = useGameStore((s) => s.character);
  const setCharacter = useGameStore((s) => s.setCharacter);

  useEffect(() => {
    if (cameraManager.hasCamera) {
      cameraManager.stopTracking();
      cameraManager.releaseCamera();
    }
  }, []);

  const handleRunSingapore = useCallback(() => {
    setInputMode('keyboard');
    setGameMode('running');
    startRace();
  }, [setInputMode, setGameMode, startRace]);

  const handleRunCamera = useCallback(() => {
    setInputMode('camera');
    setGameMode('running');
    setScreen('calibration');
  }, [setInputMode, setGameMode, setScreen]);

  const handleRideSingapore = useCallback(() => {
    setGameMode('cycling');
    setScreen('destination-select');
  }, [setGameMode, setScreen]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
        <Canvas gl={{ antialias: true, alpha: false }} dpr={[1, 2]} camera={{ fov: 55 }}>
          <CameraRig />
          <Suspense fallback={null}>
            <MenuBackground />
          </Suspense>
        </Canvas>
      </div>

      <div className="menu-panel">
        <div className="menu-inner">
          <div style={{ animation: 'slideUp 0.8s ease-out', marginBottom: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <RunnerIcon size={40} />
              <span style={{
                background: 'linear-gradient(135deg, var(--turquoise), var(--royal-blue))',
                borderRadius: 20, padding: '3px 12px', fontSize: 10, fontWeight: 700,
                letterSpacing: '0.12em', fontFamily: 'var(--font-display)',
              }}>
                SINGAPORE 2027 PREVIEW
              </span>
            </div>
            <h1 style={{
              fontFamily: 'var(--font-display)', fontSize: 'clamp(32px, 5vw, 50px)',
              fontWeight: 900, letterSpacing: '0.05em', lineHeight: 1.05,
              textShadow: '0 4px 24px rgba(0,0,0,0.35)', marginTop: 10, color: 'var(--white)',
            }}>
              SINGAPORE<br /><span style={{ color: 'var(--turquoise)' }}>DASH</span>
            </h1>
            <p style={{
              fontFamily: 'var(--font-body)', fontSize: 15, color: 'rgba(255,255,255,0.78)',
              letterSpacing: '0.06em', marginTop: 6,
            }}>
              Move. Race. Discover Singapore.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              placeholder="Your name"
              aria-label="Player name"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value.slice(0, 16))}
              style={{
                flex: 1, minWidth: 0, padding: '8px 12px', borderRadius: 8,
                border: '2px solid rgba(0,229,212,0.3)', background: 'rgba(7,26,53,0.8)',
                color: '#fff', fontSize: 14, outline: 'none',
              }}
            />
            {(['female', 'male'] as const).map((c) => (
              <button key={c} onClick={() => setCharacter(c)} style={{
                padding: '6px 10px', borderRadius: 8, fontSize: 11, fontWeight: 700,
                background: character === c ? (c === 'female' ? 'var(--turquoise)' : 'var(--gold)') : 'rgba(255,255,255,0.1)',
                color: character === c ? 'var(--navy)' : '#fff',
              }}>
                {c === 'female' ? 'Athlete A' : 'Athlete B'}
              </button>
            ))}
          </div>

          <button onClick={handleRunSingapore} style={{
            padding: '15px 20px', borderRadius: 14, fontSize: 20, fontWeight: 900,
            fontFamily: 'var(--font-display)', letterSpacing: '0.06em', textAlign: 'left',
            background: 'linear-gradient(135deg, var(--turquoise), #00c4b6)',
            color: 'var(--navy)', boxShadow: '0 6px 24px rgba(0,229,212,0.35)',
          }}>
            RUN SINGAPORE
            <div style={{ fontSize: 11, fontWeight: 600, fontFamily: 'var(--font-body)', letterSpacing: 0, opacity: 0.75 }}>
              Marina Bay running challenge · 5 min
            </div>
          </button>

          <button onClick={handleRideSingapore} style={{
            padding: '15px 20px', borderRadius: 14, fontSize: 20, fontWeight: 900,
            fontFamily: 'var(--font-display)', letterSpacing: '0.06em', textAlign: 'left',
            background: 'linear-gradient(135deg, var(--coral), #e54e49)',
            color: '#fff', boxShadow: '0 6px 24px rgba(255,97,92,0.3)',
          }}>
            RIDE SINGAPORE
            <div style={{ fontSize: 11, fontWeight: 600, fontFamily: 'var(--font-body)', letterSpacing: 0, opacity: 0.85 }}>
              Virtual city ride · Brompton Experiences concept
            </div>
          </button>

          <button onClick={handleRunCamera} style={{
            padding: '10px 16px', borderRadius: 10, fontSize: 13, fontWeight: 700,
            fontFamily: 'var(--font-display)', letterSpacing: '0.04em',
            background: 'rgba(255,189,38,0.15)', color: 'var(--gold)',
            border: '1px solid rgba(255,189,38,0.35)',
          }}>
            RUN WITH WEBCAM
          </button>

          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setScreen('multiplayer-lobby')} style={smallBtn('rgba(23,105,255,0.2)', '#6ea2ff', 'rgba(23,105,255,0.45)')}>Multiplayer</button>
            <button onClick={() => setScreen('passport')} style={smallBtn('rgba(0,229,212,0.12)', 'var(--turquoise)', 'rgba(0,229,212,0.3)')}>My Passport</button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setScreen('how-to-play')} style={smallBtn('rgba(255,255,255,0.08)', 'rgba(255,255,255,0.8)', 'rgba(255,255,255,0.15)')}>How to Play</button>
            <button onClick={() => setScreen('settings')} style={smallBtn('rgba(255,255,255,0.08)', 'rgba(255,255,255,0.8)', 'rgba(255,255,255,0.15)')}>Settings</button>
            <button onClick={() => setScreen('leaderboard')} style={smallBtn('rgba(255,255,255,0.08)', 'rgba(255,255,255,0.8)', 'rgba(255,255,255,0.15)')}>Rank &amp; Giveaways</button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setMuted(!isMuted)} style={smallBtn('transparent', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0.12)')}>
              Sound {isMuted ? 'Off' : 'On'}
            </button>
            <button onClick={toggleFullscreen} style={smallBtn('transparent', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0.12)')}>
              Fullscreen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
