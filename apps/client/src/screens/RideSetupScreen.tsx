import { useState } from 'react';
import { useGameStore } from '../stores/gameStore';
import { cameraManager } from '../motion/CameraManager';
import { RiderCam, PEDAL_MESSAGE } from '../components/RiderCam';

const PRIVACY = [
  'The camera looks at your head and shoulders to see that you are pedalling.',
  'Video is processed on this device. It is not recorded or sent anywhere.',
  'You can turn the camera off at any time during the ride.',
];

export function RideSetupScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const setInputMode = useGameStore((s) => s.setInputMode);
  const startCycling = useGameStore((s) => s.startCycling);
  const status = useGameStore((s) => s.pedalStatus);
  const rpm = useGameStore((s) => Math.round(s.cyclingCadence));

  const [step, setStep] = useState<'consent' | 'loading' | 'check' | 'failed'>('consent');
  const [error, setError] = useState('');

  const allowCamera = async () => {
    setStep('loading');
    try {
      await cameraManager.requestCamera();
    } catch {
      setError('The camera is blocked or not available. Allow it in your browser settings, or ride without it.');
      setStep('failed');
      return;
    }
    if (!(await cameraManager.initMediaPipe())) {
      cameraManager.releaseCamera();
      setError('Movement tracking could not start on this device. You can still ride without the camera.');
      setStep('failed');
      return;
    }
    useGameStore.getState().setRideReading('warming-up', 0);
    cameraManager.startRideTracking();
    setStep('check');
  };

  const leave = (next: () => void) => {
    cameraManager.releaseCamera();
    next();
  };
  const rideWithoutCamera = () => leave(() => { setInputMode('keyboard'); startCycling(); });
  const start = () => { setInputMode('camera'); startCycling(); };

  const inView = status !== 'no-rider';
  const pedalling = status === 'pedalling';

  return (
    <div style={{
      width: '100%', height: '100%', overflowY: 'auto', padding: '20px 16px',
      background: 'linear-gradient(180deg, #071A35, #0a2a5a)',
    }}>
      <div style={{ width: 'min(440px, 100%)', minHeight: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 900, color: 'var(--turquoise)' }}>
          PEDAL WITH CAMERA
        </h1>

        {(step === 'consent' || step === 'loading') && (
          <>
            <SetupPicture />
            <p style={text}>Put your phone or laptop on the handlebars or console, facing you.</p>
            <ul style={{ ...text, paddingLeft: 18 }}>
              {PRIVACY.map((p) => <li key={p} style={{ marginBottom: 6 }}>{p}</li>)}
            </ul>
            <button onClick={allowCamera} disabled={step === 'loading'} style={button('var(--turquoise)', 'var(--navy)')}>
              {step === 'loading' ? 'STARTING CAMERA…' : 'ALLOW CAMERA'}
            </button>
          </>
        )}

        {step === 'check' && (
          <>
            <div style={{ maxWidth: 380, width: '100%', alignSelf: 'center' }}><RiderCam /></div>
            <div data-testid="pedal-status" style={{
              textAlign: 'center', fontSize: 17, fontWeight: 700, minHeight: 26,
              color: pedalling ? 'var(--turquoise)' : 'var(--gold)',
            }}>
              {pedalling ? `Pedalling detected · about ${rpm} RPM` : PEDAL_MESSAGE[status]}
            </div>
            <button onClick={start} disabled={!inView} style={{ ...button('var(--turquoise)', 'var(--navy)'), opacity: inView ? 1 : 0.4 }}>
              START RIDE
            </button>
          </>
        )}

        {step === 'failed' && <p role="alert" style={{ ...text, color: 'var(--gold)' }}>{error}</p>}

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={rideWithoutCamera} style={{ ...button('rgba(255,255,255,0.12)', '#fff'), flex: 1, fontSize: 13 }}>RIDE WITHOUT CAMERA</button>
          <button onClick={() => leave(() => setScreen('destination-select'))} style={{ ...button('rgba(255,255,255,0.12)', '#fff'), fontSize: 13 }}>BACK</button>
        </div>
      </div>
    </div>
  );
}

const text: React.CSSProperties = { fontSize: 15, lineHeight: 1.5, color: 'rgba(255,255,255,0.85)' };

const button = (background: string, color: string): React.CSSProperties => ({
  padding: '13px 18px', borderRadius: 10, fontSize: 16, fontWeight: 900, fontFamily: 'var(--font-display)', background, color,
});

function SetupPicture() {
  return (
    <svg viewBox="0 0 440 210" role="img" aria-label="Rider on a stationary bike with a phone on the handlebars facing them" style={{ width: '100%' }}>
      <path d="M263 86 L120 18 L120 112 Z" fill="#00E5D4" opacity="0.16" />
      <g stroke="#8fa3bd" strokeWidth="7" strokeLinecap="round" fill="none">
        <path d="M110 200 H320 M170 198 L215 150 M215 150 L265 100 M215 150 L160 118 M290 198 L262 104" />
        <circle cx="282" cy="160" r="32" />
      </g>
      <path d="M142 116 H176" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
      <g stroke="#FFBD26" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M160 108 L172 62" strokeWidth="26" />
        <path d="M174 60 L214 88 L250 98" strokeWidth="10" />
      </g>
      <path d="M162 112 L212 132 L206 178" stroke="#1769FF" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="184" cy="30" r="17" fill="#e0ac86" />
      <rect x="258" y="68" width="10" height="34" rx="3" fill="#fff" transform="rotate(-14 263 85)" />
      <path d="M150 74 V44 M144 51 L150 43 L156 51 M144 67 L150 75 L156 67" stroke="#00E5D4" strokeWidth="4" fill="none" strokeLinecap="round" />
      <g fill="#fff" fontFamily="Inter, sans-serif" fontSize="14" fontWeight="600">
        <text x="284" y="82">Phone faces you</text>
        <text x="18" y="64">Shoulders rise</text>
        <text x="18" y="82">and fall as you</text>
        <text x="18" y="100">pedal</text>
      </g>
    </svg>
  );
}
