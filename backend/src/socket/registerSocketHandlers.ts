import { Server, Socket } from 'socket.io';
import { RoomManager } from '../game/RoomManager';
import {
  SocketRateLimiter,
  sanitizeRoomId,
  sanitizeText,
  validateDuration,
  validateGameMode,
  validateMaxPlayers,
} from '../utils/validation';
import { PlayerInput, TeamId } from '../types/game';

export function registerSocketHandlers(io: Server, roomManager: RoomManager): void {
  const limiter = new SocketRateLimiter();

  const broadcastOnlineCount = () => {
    io.emit('players:online', { count: io.engine.clientsCount });
  };

  io.on('connection', (socket: Socket) => {
    broadcastOnlineCount();

    socket.on('players:get_online', () => {
      socket.emit('players:online', { count: io.engine.clientsCount });
    });

    socket.on('room:list', () => {
      if (!limiter.allow(`${socket.id}:list`, 10, 5000)) return;
      socket.emit('room:list_result', { rooms: roomManager.getPublicRooms() });
    });

    socket.on(
      'room:create',
      (
        payload: {
          playerName?: unknown;
          roomName?: unknown;
          mode?: unknown;
          maxPlayers?: unknown;
          durationSec?: unknown;
          isPrivate?: unknown;
        },
        ack?: (res: Record<string, unknown>) => void
      ) => {
        if (!limiter.allow(`${socket.id}:create`, 5, 10000)) {
          ack?.({ ok: false, error: 'Too many requests. Please wait a moment.' });
          return;
        }

        const playerName = sanitizeText(payload?.playerName, 18, 'Commander');
        const roomName = sanitizeText(payload?.roomName, 28, `${playerName}'s Sector`);
        const mode = validateGameMode(payload?.mode);
        const maxPlayers = validateMaxPlayers(payload?.maxPlayers);
        const durationSec = validateDuration(payload?.durationSec);
        const isPrivate = Boolean(payload?.isPrivate);

        const created = roomManager.createRoom({
          socketId: socket.id,
          playerName,
          roomName,
          mode,
          maxPlayers,
          durationSec,
          isPrivate,
        });

        socket.join(created.room.id);
        io.emit('room:list_result', { rooms: roomManager.getPublicRooms() });
        ack?.({
          ok: true,
          room: created.room,
          playerId: created.playerId,
          token: created.token,
          asteroids: created.asteroids,
        });
      }
    );

    socket.on(
      'room:join',
      (
        payload: { roomId?: unknown; playerName?: unknown },
        ack?: (res: Record<string, unknown>) => void
      ) => {
        if (!limiter.allow(`${socket.id}:join`, 10, 10000)) {
          ack?.({ ok: false, error: 'Too many join attempts.' });
          return;
        }

        const roomId = sanitizeRoomId(payload?.roomId);
        const playerName = sanitizeText(payload?.playerName, 18, 'Pilot');
        if (!roomId) {
          ack?.({ ok: false, error: 'Invalid Room ID.' });
          return;
        }

        const res = roomManager.joinRoom({
          socketId: socket.id,
          roomId,
          playerName,
        });

        if (!res.ok || !res.room) {
          ack?.({ ok: false, error: res.error ?? 'Unable to join room.' });
          return;
        }

        socket.join(res.room.id);
        io.to(res.room.id).emit('room:updated', res.room);
        io.emit('room:list_result', { rooms: roomManager.getPublicRooms() });

        ack?.({
          ok: true,
          room: res.room,
          playerId: res.playerId,
          token: res.token,
          asteroids: res.asteroids,
        });
      }
    );

    socket.on(
      'room:quick_play',
      (
        payload: { playerName?: unknown },
        ack?: (res: Record<string, unknown>) => void
      ) => {
        if (!limiter.allow(`${socket.id}:quick`, 8, 10000)) {
          ack?.({ ok: false, error: 'Too many requests. Please wait a moment.' });
          return;
        }
        const playerName = sanitizeText(payload?.playerName, 18, 'Pilot');
        const res = roomManager.quickPlay({ socketId: socket.id, playerName });
        socket.join(res.room.id);
        if (!res.created) {
          io.to(res.room.id).emit('room:updated', res.room);
        }
        io.emit('room:list_result', { rooms: roomManager.getPublicRooms() });
        ack?.({
          ok: true,
          room: res.room,
          playerId: res.playerId,
          token: res.token,
          asteroids: res.asteroids,
        });
      }
    );

    socket.on(
      'room:reconnect',
      (
        payload: { roomId?: unknown; token?: unknown },
        ack?: (res: Record<string, unknown>) => void
      ) => {
        if (!limiter.allow(`${socket.id}:reconn`, 8, 10000)) {
          ack?.({ ok: false, error: 'Rate limit exceeded.' });
          return;
        }
        const roomId = sanitizeRoomId(payload?.roomId);
        const token = typeof payload?.token === 'string' ? payload.token.slice(0, 64) : '';
        if (!roomId || !token) {
          ack?.({ ok: false, error: 'Missing reconnect credentials.' });
          return;
        }

        const res = roomManager.reconnectPlayer({
          socketId: socket.id,
          roomId,
          token,
        });

        if (!res.ok || !res.room) {
          ack?.({ ok: false, error: res.error ?? 'Could not reconnect.' });
          return;
        }

        socket.join(res.room.id);
        io.to(res.room.id).emit('room:updated', res.room);
        ack?.({
          ok: true,
          room: res.room,
          playerId: res.playerId,
          asteroids: res.asteroids,
        });
      }
    );

    socket.on('room:ready', (payload: { ready?: unknown }) => {
      if (!limiter.allow(`${socket.id}:ready`, 15, 5000)) return;
      const updated = roomManager.setReady(socket.id, Boolean(payload?.ready));
      if (updated) {
        io.to(updated.id).emit('room:updated', updated);
      }
    });

    socket.on('room:switch_team', (payload: { team?: unknown }) => {
      if (!limiter.allow(`${socket.id}:team`, 15, 5000)) return;
      const team: TeamId = payload?.team === 'beta' ? 'beta' : 'alpha';
      const updated = roomManager.switchTeam(socket.id, team);
      if (updated) {
        io.to(updated.id).emit('room:updated', updated);
      }
    });

    socket.on('room:start', (_payload: unknown, ack?: (res: Record<string, unknown>) => void) => {
      if (!limiter.allow(`${socket.id}:start`, 5, 5000)) {
        ack?.({ ok: false, error: 'Please wait before retrying.' });
        return;
      }
      const res = roomManager.startGame(socket.id);
      if (!res.ok || !res.room) {
        ack?.({ ok: false, error: res.error ?? 'Cannot start game.' });
        return;
      }
      io.to(res.room.id).emit('game:started', {
        room: res.room,
        asteroids: res.asteroids,
      });
      io.emit('room:list_result', { rooms: roomManager.getPublicRooms() });
      ack?.({ ok: true });
    });

    socket.on('room:play_again', (_payload: unknown, ack?: (res: Record<string, unknown>) => void) => {
      if (!limiter.allow(`${socket.id}:again`, 5, 5000)) return;
      const updated = roomManager.resetToWaiting(socket.id);
      if (!updated) {
        ack?.({ ok: false, error: 'Only host can return room to waiting state.' });
        return;
      }
      io.to(updated.id).emit('room:reset', updated);
      ack?.({ ok: true });
    });

    socket.on('room:leave', () => {
      const loc = roomManager.getSocketLocation(socket.id);
      const res = roomManager.leaveCurrentRoom(socket.id);
      if (loc) {
        socket.leave(loc.roomId);
      }
      if (res?.room) {
        io.to(res.roomId).emit('room:updated', res.room);
      }
      io.emit('room:list_result', { rooms: roomManager.getPublicRooms() });
    });

    socket.on('game:input', (input: Partial<PlayerInput>) => {
      if (!limiter.allow(`${socket.id}:input`, 90, 1000)) return;
      roomManager.handleInput(socket.id, input);
    });

    socket.on('disconnect', () => {
      limiter.clearPrefix(`${socket.id}:`);
      const res = roomManager.handleDisconnect(socket.id);
      if (res?.room) {
        io.to(res.roomId).emit('room:updated', res.room);
      }
      io.emit('room:list_result', { rooms: roomManager.getPublicRooms() });
      broadcastOnlineCount();
    });
  });
}
