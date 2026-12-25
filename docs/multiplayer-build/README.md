# Singapore Dash — EscapeSquid playable preview

> This is the earlier build with online races and camera pedalling, kept for later milestones. Its commands now end in `:full`: `npm run dev:full` (http://localhost:5175), `npm run build:full`, `npm run start:full`, `npm run test:full`, `npm run test:e2e:full`.

A browser-based 3D fitness game: run a five-section Marina Bay course, ride a virtual bicycle through the
Singapore waterfront, race a friend online, and collect Singapore passport stamps. The ride mode ends with a
**Brompton Experiences — Integration Concept** card that links to the real Singapore City Ride.

- **Client:** React 18, TypeScript, Vite, Three.js / React Three Fiber / Drei, Zustand, MediaPipe Pose Landmarker
- **Server:** Node.js, Express, Socket.IO (authoritative race timer and score validation)
- **Shared:** `packages/shared`, the single source of truth for race modes, sections, scoring and destinations

See [PREVIEW_GUIDE.md](PREVIEW_GUIDE.md) for how to play, [DEPLOYMENT.md](DEPLOYMENT.md) for hosting,
[TEST_REPORT.md](TEST_REPORT.md) for verification results and [ASSET_LICENSES.md](ASSET_LICENSES.md) for third-party code and assets.

## Requirements

- Node.js 20 or newer, npm 10 or newer
- A WebGL2-capable browser (Chrome or Edge recommended; see TEST_REPORT for what was verified)
- Internet access the first time you run `dev`/`build`, to download the MediaPipe pose model (about 5.8 MB, cached in `apps/client/public/mediapipe/`)

## Run locally

```bash
npm install
npm run dev
```

- Game: http://localhost:5173
- Race server: http://localhost:3001 (health check at `/health`)

To test multiplayer locally, open the game in two browser windows (or two devices on the same network using
`http://<your-computer-ip>:5173`). A webcam only works on `localhost` or over HTTPS.

## Build and run in production mode

```bash
npm run build          # shared -> server -> client
NODE_ENV=production npm start
```

The server then serves the built game and the multiplayer server on one port (default 3001).

## Tests

```bash
npm test               # unit tests (shared game configuration)
npm run test:e2e       # Playwright end-to-end tests; starts the dev servers if they are not running
```

## Project layout

```
apps/client/            React + Three.js game
  src/screens/          Menu, Run, Ride, destination, results, passport, lobby, settings
  src/game/             3D scene: track, Marina Bay sections, finish line, player, opponent, obstacles, coins
  src/motion/           CameraManager: persistent webcam + MediaPipe pose tracking
  src/multiplayer/      SocketManager (persistent connection) and race sync hook
  src/audio/            Synthesized music, ambience and sound effects (Web Audio API)
  scripts/              prepare-mediapipe.mjs: bundles the pose-detection runtime and model
apps/server/            Express + Socket.IO room/race server
packages/shared/        Game configuration, race modes, scoring, destinations, protocol types
tests/                  Playwright end-to-end tests
docs/screenshots/       Screenshots captured from the running preview
```

## Configuration

All tunables live in [packages/shared/src/config.ts](packages/shared/src/config.ts):
race modes (60 s developer test, 5 min default, 10 min extended), the five Marina Bay sections, scoring values,
cycling physics, multiplayer settings and the destination list (including the Brompton links). Environment
variables are documented in [.env.example](.env.example).
