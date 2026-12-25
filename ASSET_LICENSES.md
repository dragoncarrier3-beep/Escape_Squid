# Assets and licenses: Singapore Dash preview

Files are in `apps/preview/public/assets` unless noted.

| Asset | Used for | Source | License |
|---|---|---|---|
| `models/hero.glb` | The runner. Body made from pictures of the proposal character, turned into 3D with TRELLIS; skeleton and motion from Microsoft Rocketbox | Project artwork and [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | Project artwork; TRELLIS and Rocketbox are MIT |
| `models/runner.glb` | Spectators, with idle, run, crouch, clap and wave motion | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox): `Sports_Female_02` and its `f_*` animations | MIT, © 2020 Microsoft |
| `models/cyclist.glb` | The cyclist. Body made from project pictures with TRELLIS; skeleton and hands from Microsoft Rocketbox | Project artwork and Microsoft Rocketbox | Project artwork; TRELLIS and Rocketbox are MIT |
| `models/rider.glb` | Spectators | Microsoft Rocketbox: `Sports_Male_02` | MIT, © 2020 Microsoft |
| `models/merlion.glb`, `models/museum.glb` | Merlion statue, and the petals of the ArtScience Museum | Proposal artwork, turned into 3D with [TRELLIS](https://huggingface.co/spaces/trellis-community/TRELLIS) | Project artwork; tool is MIT |
| `textures/palmleaf.webp`, `bark.webp`, `leaves.webp`, `treebark.webp`, `orchid.webp`, `heliconia.webp`, `leaf.webp` | Palms, shade trees and flowers | Pictures made for this project in the style of the proposal artwork | Project artwork |
| `opening.webp` | Opening screen picture | Key art supplied for this project | Project artwork |
| `textures/hotel.jpg` | Glass of the Marina Bay Sands towers | Proposal artwork | Project artwork |
| `textures/sky.jpg` | Sky and reflections, regraded to match the proposal artwork | [Poly Haven](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky): Kloofendal 48d Partly Cloudy (Pure Sky) | CC0 |
| `textures/leafy_grass_diff.jpg` | Lawns | [Poly Haven](https://polyhaven.com/a/leafy_grass) | CC0 |
| `textures/waternormals.jpg` | Water ripples | [three.js examples](https://github.com/mrdoob/three.js/tree/r160/examples/textures) | MIT, © three.js authors |
| `audio/music.mp3` | Music | [Funky House](https://opengameart.org/content/funky-house) by Of Far Different Nature, OpenGameArt; made quieter and cut to repeat | CC0 |
| `audio/start.ogg`, `checkpoint.ogg`, `finish.ogg` | Steel-drum jingles | [Kenney, 85 short music jingles](https://opengameart.org/content/85-short-music-jingles) | CC0 |
| `audio/step*.ogg`, `jump.ogg`, `land.ogg`, `gear.ogg` | Movement | [Kenney, 50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | CC0 |
| `audio/click.wav`, `hover.wav` | Buttons | [Kenney, 51 UI sound effects](https://opengameart.org/content/51-ui-sound-effects-buttons-switches-and-clicks) | CC0 |
| `audio/hit.ogg`, `stamp.ogg` | Collision and stamp | [rubberduck, 100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | CC0 |
| Poppins, Inter | Text | `@fontsource` packages | SIL Open Font License 1.1 |
| `mediapipe/` (added at build) | Webcam tracking | Google MediaPipe runtime and Pose Landmarker Lite model | Apache 2.0 |

**Changes made to the characters:** converted to GLB, textures reduced to 1024 px, the runner's top recoloured turquoise and
trousers reshaped into cropped navy leggings with a white stripe, shoes recoloured, a long ponytail and a victory animation added, and the cyclist's team shirt, number and logos painted out.

**Made for this project:** the Merlion's wave base and water, Marina Bay Sands, the museum's base, Singapore Flyer, Helix Bridge, Esplanade theatres, Fullerton Hotel,
floating platform, Supertrees,
Marina Barrage, skyline, cafés, boats, palms, flowers, paving, track, obstacles, bicycle, helmet, icons, stamp, and the coin, countdown and wind
sounds. Landmarks are simplified artistic versions. No Brompton branding is used.

**Before a commercial launch,** check whether commercial use of the Merlion and building likenesses needs permission. The
Singapore Tourism Board publishes rules for use of the Merlion.

**Libraries:** three (MIT), @mediapipe/tasks-vision (Apache 2.0). Build and test tools: Vite, Vitest (MIT), TypeScript,
Playwright (Apache 2.0).

Rocketbox and three.js are MIT licensed, so their copyright and license notices must be included when the game is distributed. They are in
`licenses.txt` next to the assets.
