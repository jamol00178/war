import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import { storage } from './db/storage';
import { RoomManager } from './game/RoomManager';
import { registerSocketHandlers } from './socket/registerSocketHandlers';

dotenv.config();

const PORT = Number(process.env.PORT || 3001);
const RAW_ORIGINS = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const MONGODB_URI = process.env.MONGODB_URI;

async function bootstrap() {
  await storage.init(MONGODB_URI);

  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: false }));
  const allowedOrigin = (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) => {
    if (!origin) {
      cb(null, true);
      return;
    }
    const clean = origin.replace(/\/+$/, '');
    if (
      RAW_ORIGINS.includes('*') ||
      RAW_ORIGINS.includes(clean) ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(clean) ||
      /^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(clean)
    ) {
      cb(null, true);
    } else {
      cb(new Error('Not allowed by CORS'));
    }
  };

  app.use(
    cors({
      origin: allowedOrigin,
      methods: ['GET', 'POST'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '64kb' }));
  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: allowedOrigin,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 8000,
  });

  const roomManager = new RoomManager(io);
  registerSocketHandlers(io, roomManager);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      onlinePlayers: io.engine.clientsCount,
      mongoConnected: storage.isMongoConnected(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/leaderboard', async (_req, res) => {
    try {
      const entries = await storage.getLeaderboard(25);
      res.json({ entries });
    } catch {
      res.status(500).json({ error: 'Failed to load leaderboard' });
    }
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.getPublicRooms() });
  });

  server.listen(PORT, () => {
    console.log(`[SPACE WAR] Server running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('[SPACE WAR] Fatal startup error:', err);
  process.exit(1);
});
