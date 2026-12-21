import crypto from 'crypto';
import { Server } from 'socket.io';
import {
  AsteroidObstacle,
  GameMode,
  MatchEndPayload,
  PlayerInput,
  PlayerState,
  RoomInfo,
  RoomStatus,
  TeamId,
} from '../types/game';
import { GAME_CONSTANTS, SHIP_COLORS, TEAM_COLORS, generateRoomAsteroids } from './constants';
import { ActiveMatchContext, GameEngine } from './GameEngine';
import { clamp, sanitizeText } from '../utils/validation';

export interface RoomRecord {
  id: string;
  name: string;
  mode: GameMode;
  maxPlayers: number;
  durationSec: number;
  isPrivate: boolean;
  status: RoomStatus;
  hostId: string;
  players: Map<string, PlayerState>;
  asteroids: AsteroidObstacle[];
  match: ActiveMatchContext | null;
  createdAt: number;
}

export class RoomManager {
  private io: Server;
  private rooms = new Map<string, RoomRecord>();
  private socketToPlayer = new Map<string, { roomId: string; playerId: string }>();
  private engine: GameEngine;

  constructor(io: Server) {
    this.io = io;
    this.engine = new GameEngine(io, (roomId) => {
      const room = this.rooms.get(roomId);
      if (room) {
        room.status = 'ended';
        room.match = null;
      }
    });

    // Periodic cleanup of disconnected players & empty rooms
    setInterval(() => this.cleanupStale(), 5000);
  }

  private generateUniqueRoomId(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 20; attempt++) {
      const bytes = crypto.randomBytes(6);
      let id = '';
      for (let i = 0; i < 6; i++) {
        id += chars[bytes[i] % chars.length];
      }
      if (!this.rooms.has(id)) return id;
    }
    return crypto.randomBytes(4).toString('hex').toUpperCase();
  }

  private assignTeam(room: RoomRecord, requested?: TeamId): TeamId {
    if (room.mode === 'ffa') return 'none';
    if (requested === 'alpha' || requested === 'beta') return requested;
    let alpha = 0;
    let beta = 0;
    for (const p of room.players.values()) {
      if (p.team === 'alpha') alpha++;
      if (p.team === 'beta') beta++;
    }
    return alpha <= beta ? 'alpha' : 'beta';
  }

  private assignShipColor(room: RoomRecord, team: TeamId): string {
    if (room.mode === 'tdm' && (team === 'alpha' || team === 'beta')) {
      return TEAM_COLORS[team];
    }
    const used = new Set(Array.from(room.players.values()).map((p) => p.shipColor));
    const available = SHIP_COLORS.find((c) => !used.has(c));
    return available ?? SHIP_COLORS[room.players.size % SHIP_COLORS.length];
  }

  public toRoomInfo(room: RoomRecord): RoomInfo {
    return {
      id: room.id,
      name: room.name,
      mode: room.mode,
      maxPlayers: room.maxPlayers,
      durationSec: room.durationSec,
      isPrivate: room.isPrivate,
      status: room.status,
      hostId: room.hostId,
      playerCount: room.players.size,
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        team: p.team,
        shipColor: p.shipColor,
        isHost: p.isHost,
        isReady: p.isReady,
        connected: p.connected,
      })),
    };
  }

  public getPublicRooms(): RoomInfo[] {
    const list: RoomInfo[] = [];
    for (const room of this.rooms.values()) {
      if (!room.isPrivate && room.status !== 'ended') {
        list.push(this.toRoomInfo(room));
      }
    }
    return list.sort((a, b) => b.playerCount - a.playerCount);
  }

  public createRoom(params: {
    socketId: string;
    playerName: string;
    roomName: string;
    mode: GameMode;
    maxPlayers: number;
    durationSec: number;
    isPrivate: boolean;
  }): { room: RoomInfo; playerId: string; token: string; asteroids: AsteroidObstacle[] } {
    this.leaveCurrentRoom(params.socketId);

    const roomId = this.generateUniqueRoomId();
    const playerId = crypto.randomBytes(8).toString('hex');
    const token = crypto.randomBytes(16).toString('hex');

    const room: RoomRecord = {
      id: roomId,
      name: sanitizeText(params.roomName, 28, `${params.playerName}'s Sector`),
      mode: params.mode,
      maxPlayers: params.maxPlayers,
      durationSec: params.durationSec,
      isPrivate: params.isPrivate,
      status: 'waiting',
      hostId: playerId,
      players: new Map(),
      asteroids: generateRoomAsteroids(roomId),
      match: null,
      createdAt: Date.now(),
    };

    const team = this.assignTeam(room);
    const shipColor = this.assignShipColor(room, team);

    const hostPlayer: PlayerState = {
      id: playerId,
      token,
      socketId: params.socketId,
      name: sanitizeText(params.playerName, 18, 'Commander'),
      team,
      shipColor,
      isHost: true,
      isReady: true,
      connected: true,
      disconnectedAt: null,
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      hp: GAME_CONSTANTS.MAX_HP,
      maxHp: GAME_CONSTANTS.MAX_HP,
      boostEnergy: 100,
      score: 0,
      kills: 0,
      deaths: 0,
      alive: true,
      respawnAt: 0,
      spawnProtectedUntil: 0,
      lastFireAt: 0,
      lastInput: {
        throttle: 0,
        strafe: 0,
        vertical: 0,
        yaw: 0,
        pitch: 0,
        boost: false,
        fire: false,
        seq: 0,
      },
    };

    room.players.set(playerId, hostPlayer);
    this.rooms.set(roomId, room);
    this.socketToPlayer.set(params.socketId, { roomId, playerId });

    return {
      room: this.toRoomInfo(room),
      playerId,
      token,
      asteroids: room.asteroids,
    };
  }

  public joinRoom(params: {
    socketId: string;
    roomId: string;
    playerName: string;
  }): {
    ok: boolean;
    error?: string;
    room?: RoomInfo;
    playerId?: string;
    token?: string;
    asteroids?: AsteroidObstacle[];
  } {
    const room = this.rooms.get(params.roomId);
    if (!room) {
      return { ok: false, error: 'Room not found. Check the Room ID.' };
    }
    if (room.players.size >= room.maxPlayers) {
      return { ok: false, error: 'Room is full.' };
    }
    if (room.status === 'ended') {
      return { ok: false, error: 'Match has already ended.' };
    }

    this.leaveCurrentRoom(params.socketId);

    const playerId = crypto.randomBytes(8).toString('hex');
    const token = crypto.randomBytes(16).toString('hex');
    const team = this.assignTeam(room);
    const shipColor = this.assignShipColor(room, team);

    const player: PlayerState = {
      id: playerId,
      token,
      socketId: params.socketId,
      name: sanitizeText(params.playerName, 18, 'Pilot'),
      team,
      shipColor,
      isHost: false,
      isReady: room.status === 'playing',
      connected: true,
      disconnectedAt: null,
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      hp: GAME_CONSTANTS.MAX_HP,
      maxHp: GAME_CONSTANTS.MAX_HP,
      boostEnergy: 100,
      score: 0,
      kills: 0,
      deaths: 0,
      alive: true,
      respawnAt: 0,
      spawnProtectedUntil: Date.now() + GAME_CONSTANTS.SPAWN_PROTECTION_MS,
      lastFireAt: 0,
      lastInput: {
        throttle: 0,
        strafe: 0,
        vertical: 0,
        yaw: 0,
        pitch: 0,
        boost: false,
        fire: false,
        seq: 0,
      },
    };

    room.players.set(playerId, player);
    this.socketToPlayer.set(params.socketId, { roomId: room.id, playerId });

    return {
      ok: true,
      room: this.toRoomInfo(room),
      playerId,
      token,
      asteroids: room.asteroids,
    };
  }

  public quickPlay(params: {
    socketId: string;
    playerName: string;
  }): {
    room: RoomInfo;
    playerId: string;
    token: string;
    asteroids: AsteroidObstacle[];
    created: boolean;
  } {
    // Prefer an open public waiting room, then an open public playing room
    let targetRoom: RoomRecord | undefined;
    for (const room of this.rooms.values()) {
      if (!room.isPrivate && room.status === 'waiting' && room.players.size < room.maxPlayers) {
        targetRoom = room;
        break;
      }
    }
    if (!targetRoom) {
      for (const room of this.rooms.values()) {
        if (!room.isPrivate && room.status === 'playing' && room.players.size < room.maxPlayers) {
          targetRoom = room;
          break;
        }
      }
    }

    if (targetRoom) {
      const joined = this.joinRoom({
        socketId: params.socketId,
        roomId: targetRoom.id,
        playerName: params.playerName,
      });
      if (joined.ok && joined.room && joined.playerId && joined.token && joined.asteroids) {
        return {
          room: joined.room,
          playerId: joined.playerId,
          token: joined.token,
          asteroids: joined.asteroids,
          created: false,
        };
      }
    }

    const created = this.createRoom({
      socketId: params.socketId,
      playerName: params.playerName,
      roomName: 'Public Arena',
      mode: 'ffa',
      maxPlayers: 8,
      durationSec: 180,
      isPrivate: false,
    });
    return { ...created, created: true };
  }

  public reconnectPlayer(params: {
    socketId: string;
    roomId: string;
    token: string;
  }): {
    ok: boolean;
    error?: string;
    room?: RoomInfo;
    playerId?: string;
    asteroids?: AsteroidObstacle[];
  } {
    const room = this.rooms.get(params.roomId);
    if (!room) return { ok: false, error: 'Room no longer exists.' };

    let target: PlayerState | undefined;
    for (const p of room.players.values()) {
      if (p.token === params.token) {
        target = p;
        break;
      }
    }
    if (!target) return { ok: false, error: 'Session expired.' };

    this.socketToPlayer.delete(target.socketId);
    target.socketId = params.socketId;
    target.connected = true;
    target.disconnectedAt = null;
    this.socketToPlayer.set(params.socketId, { roomId: room.id, playerId: target.id });

    return {
      ok: true,
      room: this.toRoomInfo(room),
      playerId: target.id,
      asteroids: room.asteroids,
    };
  }

  public setReady(socketId: string, ready: boolean): RoomInfo | null {
    const ref = this.socketToPlayer.get(socketId);
    if (!ref) return null;
    const room = this.rooms.get(ref.roomId);
    if (!room || room.status !== 'waiting') return null;
    const player = room.players.get(ref.playerId);
    if (!player) return null;

    player.isReady = player.isHost ? true : Boolean(ready);
    return this.toRoomInfo(room);
  }

  public switchTeam(socketId: string, team: TeamId): RoomInfo | null {
    const ref = this.socketToPlayer.get(socketId);
    if (!ref) return null;
    const room = this.rooms.get(ref.roomId);
    if (!room || room.status !== 'waiting' || room.mode !== 'tdm') return null;
    const player = room.players.get(ref.playerId);
    if (!player || (team !== 'alpha' && team !== 'beta')) return null;

    player.team = team;
    player.shipColor = TEAM_COLORS[team];
    return this.toRoomInfo(room);
  }

  public startGame(socketId: string): { ok: boolean; error?: string; room?: RoomInfo; asteroids?: AsteroidObstacle[] } {
    const ref = this.socketToPlayer.get(socketId);
    if (!ref) return { ok: false, error: 'Not in a room.' };
    const room = this.rooms.get(ref.roomId);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== ref.playerId) return { ok: false, error: 'Only the room host can start the game.' };
    if (room.status === 'playing') return { ok: false, error: 'Game already in progress.' };
    if (room.players.size < 2) return { ok: false, error: 'At least 2 players are required to start.' };

    const unready = Array.from(room.players.values()).some((p) => !p.isHost && !p.isReady);
    if (unready) {
      return { ok: false, error: 'All players must be ready before starting.' };
    }

    room.status = 'playing';
    room.match = this.engine.startMatch(room.id, room.mode, room.durationSec, room.players);
    return { ok: true, room: this.toRoomInfo(room), asteroids: room.asteroids };
  }

  public resetToWaiting(socketId: string): RoomInfo | null {
    const ref = this.socketToPlayer.get(socketId);
    if (!ref) return null;
    const room = this.rooms.get(ref.roomId);
    if (!room || room.hostId !== ref.playerId) return null;

    if (room.match) {
      this.engine.stopMatch(room.match);
      room.match = null;
    }
    room.status = 'waiting';
    for (const p of room.players.values()) {
      p.isReady = p.isHost;
      p.score = 0;
      p.kills = 0;
      p.deaths = 0;
      p.hp = GAME_CONSTANTS.MAX_HP;
      p.alive = true;
    }
    return this.toRoomInfo(room);
  }

  public handleInput(socketId: string, rawInput: Partial<PlayerInput>): void {
    const ref = this.socketToPlayer.get(socketId);
    if (!ref) return;
    const room = this.rooms.get(ref.roomId);
    if (!room || room.status !== 'playing') return;
    const player = room.players.get(ref.playerId);
    if (!player) return;

    const seq = Number(rawInput.seq ?? 0);
    if (Number.isFinite(seq) && seq < player.lastInput.seq) return;

    player.lastInput = {
      throttle: clamp(Number(rawInput.throttle ?? 0), -1, 1),
      strafe: clamp(Number(rawInput.strafe ?? 0), -1, 1),
      vertical: clamp(Number(rawInput.vertical ?? 0), -1, 1),
      yaw: Number.isFinite(Number(rawInput.yaw)) ? Number(rawInput.yaw) : player.lastInput.yaw,
      pitch: clamp(Number(rawInput.pitch ?? 0), -1.2, 1.2),
      boost: Boolean(rawInput.boost),
      fire: Boolean(rawInput.fire),
      seq: Number.isFinite(seq) ? seq : player.lastInput.seq,
    };
  }

  public handleDisconnect(socketId: string): { roomId: string; room?: RoomInfo } | null {
    const ref = this.socketToPlayer.get(socketId);
    if (!ref) return null;
    this.socketToPlayer.delete(socketId);

    const room = this.rooms.get(ref.roomId);
    if (!room) return null;
    const player = room.players.get(ref.playerId);
    if (!player) return null;

    if (room.status === 'playing') {
      // Allow grace period to reconnect
      player.connected = false;
      player.disconnectedAt = Date.now();
      if (room.hostId === player.id) {
        this.transferHost(room, player.id);
      }
      return { roomId: room.id, room: this.toRoomInfo(room) };
    }

    // In waiting/ended, remove immediately
    room.players.delete(player.id);
    if (room.players.size === 0) {
      this.destroyRoom(room.id);
      return { roomId: room.id };
    }
    if (room.hostId === player.id) {
      this.transferHost(room, player.id);
    }
    return { roomId: room.id, room: this.toRoomInfo(room) };
  }

  public leaveCurrentRoom(socketId: string): { roomId: string; room?: RoomInfo } | null {
    const ref = this.socketToPlayer.get(socketId);
    if (!ref) return null;
    this.socketToPlayer.delete(socketId);

    const room = this.rooms.get(ref.roomId);
    if (!room) return null;
    room.players.delete(ref.playerId);

    if (room.players.size === 0) {
      this.destroyRoom(room.id);
      return { roomId: room.id };
    }
    if (room.hostId === ref.playerId) {
      this.transferHost(room, ref.playerId);
    }
    return { roomId: room.id, room: this.toRoomInfo(room) };
  }

  private transferHost(room: RoomRecord, oldHostId: string): void {
    for (const p of room.players.values()) {
      if (p.id !== oldHostId && p.connected) {
        p.isHost = true;
        p.isReady = true;
        room.hostId = p.id;
        return;
      }
    }
    for (const p of room.players.values()) {
      if (p.id !== oldHostId) {
        p.isHost = true;
        p.isReady = true;
        room.hostId = p.id;
        return;
      }
    }
  }

  private destroyRoom(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    if (room.match) {
      this.engine.stopMatch(room.match);
      room.match = null;
    }
    this.rooms.delete(roomId);
  }

  private cleanupStale(): void {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      let changed = false;
      for (const player of room.players.values()) {
        if (!player.connected && player.disconnectedAt && now - player.disconnectedAt > GAME_CONSTANTS.RECONNECT_GRACE_MS) {
          room.players.delete(player.id);
          changed = true;
        }
      }
      if (room.players.size === 0) {
        this.destroyRoom(room.id);
      } else if (changed) {
        this.io.to(room.id).emit('room:updated', this.toRoomInfo(room));
      }
    }
  }

  public getRoomInfo(roomId: string): RoomInfo | null {
    const room = this.rooms.get(roomId);
    return room ? this.toRoomInfo(room) : null;
  }

  public getSocketLocation(socketId: string): { roomId: string; playerId: string } | undefined {
    return this.socketToPlayer.get(socketId);
  }
}
