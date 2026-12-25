import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-600-italic.css';
import '@fontsource/poppins/latin-700-italic.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import './ui/style.css';
import { loadAssets } from './core/assets';
import { Game } from './Game';
import { Ui } from './ui/Ui';
import { audio } from './core/audio';

const ui = new Ui({
  mute: () => { audio.toggleMute(); ui.syncMute(); },
  fullscreen: () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {})); },
});

async function boot() {
  const screen = ui.loading();
  try {
    const [assets] = await Promise.all([loadAssets((f) => screen.progress(f * 0.9)), document.fonts.load('italic 700 62px Poppins'), document.fonts.load('italic 600 30px Poppins')]);
    const game = new Game(document.querySelector('canvas#scene')!, assets, ui);
    await game.prepare();
    await screen.settle();
    game.start();
    screen.done();
    if (import.meta.env.DEV) Object.assign(window, { __game: game });
  } catch (error) {
    console.warn('Singapore Dash could not start:', error);
    const noGraphics = error instanceof Error && /webgl/i.test(error.message);
    screen.failed(noGraphics ? 'This browser cannot show 3D graphics. Try current desktop Chrome with hardware acceleration on.' : 'Marina Bay did not finish loading. Check your connection and try again.', () => void boot());
  }
}
void boot();
