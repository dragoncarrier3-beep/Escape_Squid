# Singapore Dash: Milestone 01 preview

A browser game for EscapeSquid. **Marina Bay Run** is a five-minute lap of the bay in six sections, with a 90-second quick
version. **Singapore City Ride** is a 90-second bike ride past Marina Barrage and Gardens by the Bay that ends with a passport
stamp and a link to a real tour.

![Main menu](docs/preview/01-menu.jpg)

## Run it

You need Node.js 20 or newer, and desktop Chrome or Edge.

```bash
npm install
npm run dev        # http://127.0.0.1:5173
```

The first start downloads the 5.8 MB camera-tracking model once.

```bash
npm run build      # production files in apps/preview/dist
npm run preview    # serve them at http://127.0.0.1:4173
npm test           # rules for the course, pace and camera gestures
npm run test:e2e   # browser tests (run `npx playwright install chromium` once first)
```

## Controls

| | Run | Ride |
|---|---|---|
| ← → | Change lane | |
| Space | Jump | |
| ↑ | | Pedal faster |
| ↓ | Duck | Ease off |
| Esc, M, F | Pause, sound, full screen | Pause, sound, full screen |

The run can also be played by webcam: lean, jump and crouch.

## Where things are

```
apps/preview/
  public/assets/       characters, textures and sound
  src/Game.ts          screens, input, follow camera and frame loop
  src/game/course.ts   the Full Run and Quick Run timetables: coins, obstacles, cues and speed
  src/game/pace.ts     the ride's pace bands and scoring
  src/game/            runner, cyclist, both modes, effects
  src/world/path.ts    the map: both routes and where each landmark stands
  src/world/           Merlion, landmarks, waterfront, plants, spectators
  src/camera/          webcam tracking and gesture rules
  src/ui/              menus, in-game display, results, stamp
tests/preview.spec.ts  browser tests
docs/multiplayer-build/  notes for the earlier build (apps/client, apps/server, packages/shared)
```

To change a run, edit the times or the section moves in `course.ts`. The rule tests check that every obstacle can still be avoided.

## More

[Guide for players](PREVIEW_GUIDE.md) · [Deployment](DEPLOYMENT.md) · [Assets and licenses](ASSET_LICENSES.md) ·
[Test report and known limitations](TEST_REPORT.md)
