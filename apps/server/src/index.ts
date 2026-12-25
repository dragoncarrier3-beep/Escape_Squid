import express from 'express';
import { createServer } from 'http';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import cors from 'cors';
import { RoomManager } from './rooms/RoomManager.js';

const isProduction = process.env.NODE_ENV === 'production';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = process.env.CLIENT_DIST || path.resolve(__dirname, '../../client/dist');

// Same-origin deployments need no CORS. Set CORS_ORIGIN (comma-separated) when the client is hosted elsewhere.
const configuredOrigins = (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
const allowedOrigins = configuredOrigins.length > 0
  ? configuredOrigins
  : isProduction ? [] : ['http://localhost:5175', 'http://127.0.0.1:5175'];

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
if (allowedOrigins.length > 0) app.use(cors({ origin: allowedOrigins }));

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: allowedOrigins.length > 0 ? { origin: allowedOrigins, methods: ['GET', 'POST'] } : undefined,
  maxHttpBufferSize: 16 * 1024,
});

const roomManager = new RoomManager(io);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', rooms: roomManager.getRoomCount(), uptime: Math.round(process.uptime()) });
});

app.get('/leaderboard', (_req, res) => {
  res.json(roomManager.getLeaderboard());
});

if (existsSync(clientDist)) {
  app.use('/assets', express.static(path.join(clientDist, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

io.on('connection', (socket) => {
  socket.on('room:create', (data: { name: string; character: string; duration?: number }) => {
    roomManager.createRoom(socket, data?.name, data?.character, data?.duration);
  });
  socket.on('room:join', (data: { code: string; name: string; character: string }) => {
    roomManager.joinRoom(socket, data?.code, data?.name, data?.character);
  });
  socket.on('room:ready', () => roomManager.playerReady(socket));
  socket.on('room:leave', () => roomManager.leaveRoom(socket));
  socket.on('race:input', (input) => roomManager.handleInput(socket, input));
  socket.on('race:state', (state) => roomManager.handleState(socket, state));
  socket.on('race:score-event', (event) => roomManager.handleScoreEvent(socket, event));
  socket.on('disconnect', () => roomManager.handleDisconnect(socket));
});

const PORT = Number(process.env.PORT) || 3001;
httpServer.listen(PORT, () => {
  console.log(`Singapore Dash server listening on port ${PORT}${existsSync(clientDist) ? ' (serving client build)' : ''}`);
});
