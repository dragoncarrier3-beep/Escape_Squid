import { useGameStore } from './stores/gameStore';
import { MainMenu } from './screens/MainMenu';
import { GameScreen } from './screens/GameScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { HowToPlay } from './screens/HowToPlay';
import { CalibrationScreen } from './screens/CalibrationScreen';
import { MultiplayerLobby } from './screens/MultiplayerLobby';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { CyclingScreen } from './screens/CyclingScreen';
import { CyclingResultsScreen } from './screens/CyclingResultsScreen';
import { DestinationSelect } from './screens/DestinationSelect';
import { RideSetupScreen } from './screens/RideSetupScreen';
import { PassportScreen } from './screens/PassportScreen';
import { useAudioScene } from './audio/useAudio';

export function App() {
  const screen = useGameStore((s) => s.screen);
  useAudioScene();

  switch (screen) {
    case 'menu':
      return <MainMenu />;
    case 'how-to-play':
      return <HowToPlay />;
    case 'calibration':
      return <CalibrationScreen />;
    case 'game':
      return <GameScreen />;
    case 'results':
      return <ResultsScreen />;
    case 'multiplayer-lobby':
      return <MultiplayerLobby />;
    case 'leaderboard':
      return <LeaderboardScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'destination-select':
      return <DestinationSelect />;
    case 'ride-setup':
      return <RideSetupScreen />;
    case 'cycling':
      return <CyclingScreen />;
    case 'cycling-results':
      return <CyclingResultsScreen />;
    case 'passport':
      return <PassportScreen />;
    default:
      return <MainMenu />;
  }
}
