# Deployment

Nothing has been deployed publicly. These instructions are for the authorized hosting environment once
deployment is approved.

## Architecture constraints

- The game is a static single-page app (`apps/client/dist`).
- Multiplayer needs a **long-running Node.js process** holding WebSocket connections (`apps/server`).
  Serverless platforms such as Vercel Functions cannot host it.
- The webcam requires a **secure context**: HTTPS in production (localhost is exempt during development).

## Option A (recommended): one Node.js service serving everything

The server serves the built client, the `/health` check and Socket.IO on a single origin. No CORS or client
URL configuration is needed, and WebSockets work over HTTPS (`wss://`) automatically.

Docker (any container host: Railway, Render, Fly.io, AWS App Runner, Azure Container Apps, …):

```bash
docker build -t singapore-dash .
docker run -p 3001:3001 -e PORT=3001 singapore-dash
```

Without Docker:

```bash
npm ci
npm run build
NODE_ENV=production PORT=3001 npm start
```

Host settings:

| Setting | Value |
|---|---|
| Health check path | `/health` (returns `{"status":"ok",...}`) |
| Port | value of `PORT` (the host usually injects it) |
| HTTPS | terminate TLS at the host or load balancer; `trust proxy` is enabled |
| WebSockets | must be allowed by the host or proxy (enabled by default on the hosts listed above) |
| Instances | **one** instance: rooms are held in memory (see Scaling below) |

## Option B: static client on Vercel, server elsewhere

1. Deploy the server with Option A on a Node host, e.g. `https://race.example.com`, with
   `CORS_ORIGIN=https://your-game.vercel.app`.
2. Import the repository into Vercel. [vercel.json](vercel.json) already sets the build command, output
   directory, SPA rewrite and asset caching.
3. In Vercel project settings, add the environment variable `VITE_SERVER_URL=https://race.example.com` and redeploy.
   Vite reads it at build time.

## Environment variables

See [.env.example](.env.example).

| Variable | Where | Purpose |
|---|---|---|
| `PORT` | server | Listening port (default 3001) |
| `NODE_ENV` | server | `production` disables the development CORS allow-list |
| `CORS_ORIGIN` | server | Comma-separated allowed origins when the client is on another domain |
| `CLIENT_DIST` | server | Optional override for the client build path |
| `VITE_SERVER_URL` | client build | Race server URL when it is not the page's own origin |

No API keys or credentials are used or required.

## Caching

- `/assets/*` (hashed file names): `Cache-Control: public, max-age=31536000, immutable`
- `index.html`: `no-cache`, so new releases are picked up immediately
- Other static files, including the MediaPipe runtime and model: 1 hour

## Build-time network access

`npm run build` downloads the MediaPipe pose model from Google's model storage (about 5.8 MB) if it is not
already present in `apps/client/public/mediapipe/`, so the build environment needs internet access. At runtime
the game loads pose detection from its own origin; the only external runtime request is Google Fonts.

## Scaling and the 500-user goal

- Rooms, races and the leaderboard live in server memory. A restart clears them, and running several
  instances requires the Socket.IO Redis adapter plus sticky sessions. Neither is configured in this preview.
- Each race sends roughly 10 position updates per second per player plus score events, which is light. However,
  **no load test has been run**, so no concurrency figure is claimed. Before an event, run a load test (for
  example Artillery with its Socket.IO engine) against the target instance size.
- The leaderboard is in memory only; add a database before relying on it.

## Post-deploy checklist

1. `GET /health` returns `status: ok`.
2. The game loads over HTTPS with no console errors.
3. Webcam calibration screen shows the camera feed (requires HTTPS).
4. Two devices on different networks can create/join a room and finish a race with matching results.
5. The ride results card opens the Brompton Experiences page in a new tab.
