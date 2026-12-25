import { useEffect, useRef, useState, useCallback } from 'react';
import { useGameStore } from '../stores/gameStore';
import { cameraManager } from '../motion/CameraManager';
import type { MotionAction } from '../motion/CameraManager';

type CalibrationStep = 'requesting' | 'positioning' | 'calibrating' | 'testing' | 'ready';

export function CalibrationScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const startRace = useGameStore((s) => s.startRace);
  const setCameraEnabled = useGameStore((s) => s.setCameraEnabled);
  const setInputMode = useGameStore((s) => s.setInputMode);

  const videoContainerRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef<CalibrationStep>('requesting');
  const [step, setStepState] = useState<CalibrationStep>('requesting');
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(3);
  const [testResults, setTestResults] = useState({ lean: false, jump: false, squat: false });
  const [mediaPipeStatus, setMediaPipeStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  const setStep = useCallback((s: CalibrationStep) => {
    stepRef.current = s;
    setStepState(s);
  }, []);

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    (async () => {
      try {
        const video = await cameraManager.requestCamera();

        if (videoContainerRef.current) {
          video.style.width = '100%';
          video.style.height = '100%';
          video.style.objectFit = 'cover';
          video.style.transform = 'scaleX(-1)';
          videoContainerRef.current.appendChild(video);
        }

        setStep('positioning');

        const mpReady = await cameraManager.initMediaPipe();
        setMediaPipeStatus(mpReady ? 'ready' : 'failed');

        cleanup = cameraManager.addListener((action: MotionAction) => {
          if (stepRef.current === 'testing') {
            if (action === 'lean-left' || action === 'lean-right') {
              setTestResults((prev) => ({ ...prev, lean: true }));
            } else if (action === 'jump') {
              setTestResults((prev) => ({ ...prev, jump: true }));
            } else if (action === 'squat') {
              setTestResults((prev) => ({ ...prev, squat: true }));
            }
          }
        });
      } catch {
        setError('Camera permission denied. You can still play with keyboard controls.');
      }
    })();

    return () => {
      if (cleanup) cleanup();
      if (videoContainerRef.current) {
        const video = cameraManager.getVideo();
        if (video && videoContainerRef.current.contains(video)) {
          videoContainerRef.current.removeChild(video);
        }
      }
    };
  }, [setStep]);

  const startCalibration = useCallback(async () => {
    setStep('calibrating');
    const success = await cameraManager.calibrate(10);
    if (success) {
      cameraManager.startTracking();
      setStep('testing');
    } else {
      setStep('positioning');
      setError('Calibration failed — make sure your upper body is visible and try again.');
    }
  }, [setStep]);

  const startGame = useCallback(() => {
    setStep('ready');
    let count = 3;
    setCountdown(count);
    const interval = setInterval(() => {
      count--;
      setCountdown(count);
      if (count <= 0) {
        clearInterval(interval);
        setCameraEnabled(true);
        setInputMode('camera');
        startRace();
      }
    }, 1000);
  }, [setCameraEnabled, setInputMode, startRace, setStep]);

  const fallbackToKeyboard = useCallback(() => {
    cameraManager.releaseCamera();
    setInputMode('keyboard');
    startRace();
  }, [setInputMode, startRace]);

  const handleBack = useCallback(() => {
    cameraManager.stopTracking();
    cameraManager.releaseCamera();
    setScreen('menu');
  }, [setScreen]);

  return (
    <div style={{
      width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', padding: 16,
      background: '#071A35',
    }}>
      <h2 style={{
        fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 900,
        color: 'var(--turquoise)', marginBottom: 16, letterSpacing: '0.08em',
      }}>
        CAMERA CALIBRATION
      </h2>

      <div style={{
        width: 'min(400px, 85vw)', aspectRatio: '4/3',
        background: '#000', borderRadius: 12, overflow: 'hidden',
        border: '2px solid rgba(0,229,212,0.3)', position: 'relative', marginBottom: 16,
      }}>
        <div ref={videoContainerRef} style={{ width: '100%', height: '100%' }} />

        {step === 'positioning' && (
          <div style={{
            position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            pointerEvents: 'none',
          }}>
            <div style={{
              width: '40%', height: '80%', border: '2px dashed rgba(0,229,212,0.4)',
              borderRadius: 12,
            }} />
          </div>
        )}

        {step === 'ready' && (
          <div style={{
            position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(7,26,53,0.7)',
          }}>
            <span style={{
              fontFamily: 'var(--font-display)', fontSize: 64, fontWeight: 900,
              color: countdown > 0 ? 'var(--turquoise)' : 'var(--gold)',
            }}>
              {countdown > 0 ? countdown : 'GO!'}
            </span>
          </div>
        )}
      </div>

      <div style={{
        fontSize: 14, color: 'rgba(255,255,255,0.7)', textAlign: 'center',
        fontFamily: 'var(--font-body)', marginBottom: 16, maxWidth: 360,
      }}>
        {step === 'requesting' && 'Requesting camera access...'}
        {step === 'positioning' && (mediaPipeStatus === 'loading'
          ? 'Loading pose detection model...'
          : mediaPipeStatus === 'failed'
            ? 'The pose detection model could not be loaded (it needs an internet connection). Please use keyboard controls.'
            : 'Place the webcam at chest height, 2–3 m away. Stand inside the outline with your head and hips visible, in good lighting.')}
        {step === 'calibrating' && 'Hold still... calibrating your neutral position.'}
        {step === 'testing' && 'Test your movements: lean left/right, jump (or raise both hands), and squat.'}
        {step === 'requesting' && (
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)', marginTop: 6 }}>
            Video is processed on this device only. Nothing is recorded or uploaded.
          </div>
        )}
        {step === 'ready' && 'Get ready!'}
      </div>

      {step === 'testing' && (
        <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
          {[
            { label: 'Lean', done: testResults.lean },
            { label: 'Jump', done: testResults.jump },
            { label: 'Squat', done: testResults.squat },
          ].map((t) => (
            <div key={t.label} style={{
              padding: '6px 16px', borderRadius: 8, fontSize: 13, fontWeight: 700,
              background: t.done ? 'var(--turquoise)' : 'rgba(255,255,255,0.1)',
              color: t.done ? 'var(--navy)' : 'rgba(255,255,255,0.5)',
              fontFamily: 'var(--font-display)',
            }}>
              {t.label} {t.done ? '✓' : ''}
            </div>
          ))}
        </div>
      )}

      {error && (
        <div style={{
          fontSize: 13, color: 'var(--coral)', marginBottom: 12,
          fontFamily: 'var(--font-body)', textAlign: 'center',
        }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: 10 }}>
        {step === 'positioning' && mediaPipeStatus === 'ready' && (
          <button onClick={startCalibration} style={{
            padding: '10px 24px', borderRadius: 10, fontSize: 14, fontWeight: 700,
            fontFamily: 'var(--font-display)',
            background: 'var(--turquoise)', color: 'var(--navy)',
          }}>
            CALIBRATE
          </button>
        )}
        {step === 'testing' && (
          <button onClick={startGame} style={{
            padding: '10px 24px', borderRadius: 10, fontSize: 14, fontWeight: 700,
            fontFamily: 'var(--font-display)',
            background: 'var(--turquoise)', color: 'var(--navy)',
          }}>
            START RACE
          </button>
        )}
        <button onClick={fallbackToKeyboard} style={{
          padding: '10px 24px', borderRadius: 10, fontSize: 14, fontWeight: 600,
          fontFamily: 'var(--font-display)',
          background: 'rgba(255,255,255,0.1)', color: '#fff',
          border: '1px solid rgba(255,255,255,0.2)',
        }}>
          USE KEYBOARD
        </button>
        <button onClick={handleBack} style={{
          padding: '10px 16px', borderRadius: 10, fontSize: 14, fontWeight: 600,
          fontFamily: 'var(--font-display)',
          background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.5)',
        }}>
          BACK
        </button>
      </div>
    </div>
  );
}
