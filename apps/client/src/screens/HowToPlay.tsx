import { GAME_CONFIG } from '@escapesquid/shared';
import { useGameStore } from '../stores/gameStore';

const sc = GAME_CONFIG.scoring;

const SECTIONS: { title: string; color: string; items: string[] }[] = [
  { title: 'Run Singapore — Keyboard', color: 'var(--turquoise)', items: [
    '← / A and → / D — change lane',
    'Space / ↑ — jump over hurdles',
    '↓ / S — duck under overhead bars',
    'Esc — pause (single player)',
    'M — sound on/off · F — fullscreen',
  ]},
  { title: 'Run Singapore — Webcam', color: 'var(--turquoise)', items: [
    'Lean left / right — change lane',
    'Return upright — ready for the next lean',
    'Jump, or raise both hands — jump',
    'Squat — duck',
    'Video stays on your device; keyboard always works too',
  ]},
  { title: 'Ride Singapore — Keyboard', color: 'var(--coral)', items: [
    'W / ↑ — pedal faster (raise cadence)',
    'S / ↓ — ease off',
    'A / D or ← / → — steer',
    'Space — brake',
    `Hold 60–90 RPM for cadence bonuses; checkpoint every ${GAME_CONFIG.cycling.checkpointInterval * 1000} m`,
  ]},
  { title: 'Ride Singapore — Camera', color: 'var(--coral)', items: [
    'Place the phone or laptop on the handlebars, facing you',
    'Pedal: the bike follows the rise and fall of your shoulders',
    'Moving only your head does not count',
    'Lean left / right — steer',
  ]},
  { title: 'Touch', color: 'var(--gold)', items: [
    'Swipe left / right — change lane',
    'Swipe up — jump · Swipe down — duck',
  ]},
  { title: 'Scoring', color: 'var(--gold)', items: [
    `Coin +${sc.coin} · Golden Orchid +${sc.goldenOrchid} · Landmark token +${sc.destinationToken}`,
    `Dodge +${sc.obstacleAvoid} · Perfect jump +${sc.perfectJump} · Perfect duck +${sc.perfectDuck}`,
    `Checkpoint +${sc.levelComplete} · Finish +${sc.raceComplete} · Collision ${sc.collision}`,
    sc.comboThresholds.map((t) => `${t.count}+ streak ×${t.multiplier}`).join(' · '),
  ]},
];

export function HowToPlay() {
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <div style={{
      width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
      alignItems: 'center', padding: '28px 16px', overflowY: 'auto',
      background: 'linear-gradient(180deg, #071A35, #0a2a5a)',
    }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 900, color: 'var(--turquoise)', marginBottom: 20, letterSpacing: '0.08em' }}>
        HOW TO PLAY
      </h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14, width: 'min(900px, 100%)' }}>
        {SECTIONS.map((section) => (
          <div key={section.title} style={{ padding: 16, borderRadius: 12, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700, color: section.color, letterSpacing: '0.08em', marginBottom: 8 }}>
              {section.title.toUpperCase()}
            </h3>
            {section.items.map((item) => (
              <div key={item} style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)', padding: '3px 0', lineHeight: 1.5 }}>{item}</div>
            ))}
          </div>
        ))}
      </div>

      <button onClick={() => setScreen('menu')} style={{
        padding: '10px 28px', borderRadius: 10, fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-display)',
        background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', marginTop: 20,
      }}>
        BACK
      </button>
    </div>
  );
}
