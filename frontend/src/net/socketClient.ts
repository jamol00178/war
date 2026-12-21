import { io, Socket } from 'socket.io-client';
import {
  AsteroidObstacle,
  GameMode,
  GameStateSnapshot,
  LeaderboardRecord,
  MatchEndPayload,
  RoomInfo,
  TeamId,
} from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { soundEngine } from '../audio/soundEngine';

const RAW_BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';
const BACKEND_URL = RAW_BACKEND_URL.trim().replace(/\/+$/, '');
const SESSION_KEY = 'space_war_session_v1';

interface SavedSession {
  roomId: string;
  token: string;
}

function saveSession(roomId: string, token: string): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ roomId, token }));
  } catch {
    // ignore
  }
}

function loadSession(): SavedSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SavedSession) : null;
  } catch {
    return null;
  }
}

export function clearSavedSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

class SocketClient {
  private socket: Socket | null = null;

  public connect(): Socket {
    if (this.socket) return this.socket;

    const socket = io(BACKEND_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1200,
      reconnectionDelayMax: 5000,
      timeout: 30000,
    });

    this.socket = socket;

    socket.on('connect', () => {
      useGameStore.getState().setConnected(true);
      socket.emit('players:get_online');
      socket.emit('room:list');

      // Attempt automatic reconnect if we had an active room session
      const saved = loadSession();
      if (saved && useGameStore.getState().currentRoom) {
        socket.emit('room:reconnect', saved, (res: {
          ok: boolean;
          room?: RoomInfo;
          playerId?: string;
          asteroids?: AsteroidObstacle[];
        }) => {
          if (res?.ok && res.room && res.playerId) {
            useGameStore.getState().setRoomSession(res.room, res.playerId, res.asteroids);
          }
        });
      }
    });

    socket.on('disconnect', () => {
      useGameStore.getState().setConnected(false);
    });

    socket.on('players:online', (data: { count: number }) => {
      useGameStore.getState().setOnlinePlayers(data.count);
    });

    socket.on('room:list_result', (data: { rooms: RoomInfo[] }) => {
      useGameStore.getState().setPublicRooms(data.rooms ?? []);
    });

    socket.on('room:updated', (room: RoomInfo) => {
      useGameStore.getState().updateRoom(room);
    });

    socket.on('room:reset', (room: RoomInfo) => {
      const store = useGameStore.getState();
      store.clearMatchRuntime();
      store.setMatchResult(null);
      store.updateRoom(room);
      store.setPage('waiting-room');
    });

    socket.on('game:started', (payload: { room: RoomInfo; asteroids: AsteroidObstacle[] }) => {
      const store = useGameStore.getState();
      store.clearMatchRuntime();
      store.setMatchResult(null);
      store.setRoomSession(payload.room, store.playerId, payload.asteroids);
      store.setPage('arena');
      soundEngine.startMusic();
    });

    socket.on('game:state', (snapshot: GameStateSnapshot) => {
      useGameStore.getState().setGameSnapshot(snapshot);
    });

    socket.on('game:explosion', (data: { playerId: string; position: { x: number; y: number; z: number }; color: string }) => {
      soundEngine.playExplosion();
      useGameStore.getState().addExplosion({
        id: `${Date.now()}-${Math.random()}`,
        position: data.position,
        color: data.color,
        createdAt: Date.now(),
      });
    });

    socket.on(
      'game:kill',
      (data: { killerName: string; killerTeam: TeamId; victimName: string; victimTeam: TeamId }) => {
        useGameStore.getState().addKillFeed({
          id: `${Date.now()}-${Math.random()}`,
          killerName: data.killerName,
          killerTeam: data.killerTeam,
          victimName: data.victimName,
          victimTeam: data.victimTeam,
          createdAt: Date.now(),
        });
      }
    );

    socket.on('game:ended', (payload: MatchEndPayload) => {
      const store = useGameStore.getState();
      soundEngine.stopMusic();
      const myId = store.playerId;
      const me = payload.standings.find((p) => p.playerId === myId);
      const won =
        payload.mode === 'ffa'
          ? payload.winnerId === myId
          : payload.winnerTeam !== 'none' && me?.team === payload.winnerTeam;

      if (won) soundEngine.playVictory();
      else soundEngine.playDefeat();

      store.setMatchResult(payload);
      store.setPage('results');
    });

    return socket;
  }

  public requestRooms(): void {
    this.connect().emit('room:list');
  }

  public createRoom(params: {
    playerName: string;
    roomName: string;
    mode: GameMode;
    maxPlayers: number;
    durationSec: number;
    isPrivate: boolean;
  }): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.connect().emit(
        'room:create',
        params,
        (res: {
          ok: boolean;
          error?: string;
          room?: RoomInfo;
          playerId?: string;
          token?: string;
          asteroids?: AsteroidObstacle[];
        }) => {
          if (res?.ok && res.room && res.playerId && res.token) {
            saveSession(res.room.id, res.token);
            useGameStore.getState().setRoomSession(res.room, res.playerId, res.asteroids);
            useGameStore.getState().setPage('waiting-room');
            resolve({ ok: true });
          } else {
            resolve({ ok: false, error: res?.error ?? 'Could not create room.' });
          }
        }
      );
    });
  }

  public joinRoom(roomId: string, playerName: string): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.connect().emit(
        'room:join',
        { roomId, playerName },
        (res: {
          ok: boolean;
          error?: string;
          room?: RoomInfo;
          playerId?: string;
          token?: string;
          asteroids?: AsteroidObstacle[];
        }) => {
          if (res?.ok && res.room && res.playerId && res.token) {
            saveSession(res.room.id, res.token);
            useGameStore.getState().setRoomSession(res.room, res.playerId, res.asteroids);
            if (res.room.status === 'playing') {
              useGameStore.getState().setPage('arena');
              soundEngine.startMusic();
            } else {
              useGameStore.getState().setPage('waiting-room');
            }
            resolve({ ok: true });
          } else {
            resolve({ ok: false, error: res?.error ?? 'Could not join room.' });
          }
        }
      );
    });
  }

  public quickPlay(playerName: string): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.connect().emit(
        'room:quick_play',
        { playerName },
        (res: {
          ok: boolean;
          error?: string;
          room?: RoomInfo;
          playerId?: string;
          token?: string;
          asteroids?: AsteroidObstacle[];
        }) => {
          if (res?.ok && res.room && res.playerId && res.token) {
            saveSession(res.room.id, res.token);
            useGameStore.getState().setRoomSession(res.room, res.playerId, res.asteroids);
            if (res.room.status === 'playing') {
              useGameStore.getState().setPage('arena');
              soundEngine.startMusic();
            } else {
              useGameStore.getState().setPage('waiting-room');
            }
            resolve({ ok: true });
          } else {
            resolve({ ok: false, error: res?.error ?? 'Could not join quick match.' });
          }
        }
      );
    });
  }

  public setReady(ready: boolean): void {
    this.connect().emit('room:ready', { ready });
  }

  public switchTeam(team: TeamId): void {
    this.connect().emit('room:switch_team', { team });
  }

  public startGame(): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.connect().emit('room:start', {}, (res: { ok: boolean; error?: string }) => {
        resolve({ ok: Boolean(res?.ok), error: res?.error });
      });
    });
  }

  public playAgain(): void {
    this.connect().emit('room:play_again', {});
  }

  public leaveRoom(): void {
    clearSavedSession();
    soundEngine.stopMusic();
    this.connect().emit('room:leave');
    useGameStore.getState().clearMatchRuntime();
    useGameStore.getState().setRoomSession(null, null, []);
    useGameStore.getState().setMatchResult(null);
  }

  public sendInput(input: {
    throttle: number;
    strafe: number;
    vertical: number;
    yaw: number;
    pitch: number;
    boost: boolean;
    fire: boolean;
    seq: number;
  }): void {
    this.socket?.emit('game:input', input);
  }

  public async fetchLeaderboard(): Promise<LeaderboardRecord[]> {
    try {
      const res = await fetch(`${BACKEND_URL}/api/leaderboard`);
      if (!res.ok) return [];
      const data = (await res.json()) as { entries: LeaderboardRecord[] };
      useGameStore.getState().setLeaderboard(data.entries ?? []);
      return data.entries ?? [];
    } catch {
      return [];
    }
  }
}

export const socketClient = new SocketClient();
