import { create } from 'zustand';
import {
  AsteroidObstacle,
  ExplosionEvent,
  GameStateSnapshot,
  KillFeedItem,
  LeaderboardRecord,
  MatchEndPayload,
  PageName,
  PlayerSettings,
  RoomInfo,
} from '../types/game';
import { soundEngine } from '../audio/soundEngine';

const SETTINGS_KEY = 'space_war_settings_v1';

function loadInitialSettings(): PlayerSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerSettings>;
      return {
        playerName: parsed.playerName || `Pilot-${Math.floor(100 + Math.random() * 899)}`,
        soundEnabled: parsed.soundEnabled ?? true,
        musicEnabled: parsed.musicEnabled ?? true,
        sfxVolume: parsed.sfxVolume ?? 0.65,
        musicVolume: parsed.musicVolume ?? 0.35,
        mouseSensitivity: parsed.mouseSensitivity ?? 1.0,
        invertY: parsed.invertY ?? false,
        highQuality: parsed.highQuality ?? true,
      };
    }
  } catch {
    // ignore
  }
  return {
    playerName: `Pilot-${Math.floor(100 + Math.random() * 899)}`,
    soundEnabled: true,
    musicEnabled: true,
    sfxVolume: 0.65,
    musicVolume: 0.35,
    mouseSensitivity: 1.0,
    invertY: false,
    highQuality: true,
  };
}

interface GameStore {
  page: PageName;
  connected: boolean;
  onlinePlayers: number;
  publicRooms: RoomInfo[];
  currentRoom: RoomInfo | null;
  playerId: string | null;
  asteroids: AsteroidObstacle[];
  gameSnapshot: GameStateSnapshot | null;
  explosions: ExplosionEvent[];
  killFeed: KillFeedItem[];
  matchResult: MatchEndPayload | null;
  leaderboard: LeaderboardRecord[];
  errorBanner: string | null;
  howToPlayOpen: boolean;
  settings: PlayerSettings;

  setPage: (page: PageName) => void;
  setConnected: (connected: boolean) => void;
  setOnlinePlayers: (count: number) => void;
  setPublicRooms: (rooms: RoomInfo[]) => void;
  setRoomSession: (room: RoomInfo | null, playerId: string | null, asteroids?: AsteroidObstacle[]) => void;
  updateRoom: (room: RoomInfo) => void;
  setGameSnapshot: (snapshot: GameStateSnapshot) => void;
  addExplosion: (exp: ExplosionEvent) => void;
  addKillFeed: (item: KillFeedItem) => void;
  setMatchResult: (res: MatchEndPayload | null) => void;
  setLeaderboard: (entries: LeaderboardRecord[]) => void;
  setErrorBanner: (msg: string | null) => void;
  setHowToPlayOpen: (open: boolean) => void;
  updateSettings: (patch: Partial<PlayerSettings>) => void;
  clearMatchRuntime: () => void;
}

const initialSettings = loadInitialSettings();
soundEngine.configure(initialSettings);

export const useGameStore = create<GameStore>((set) => ({
  page: 'home',
  connected: false,
  onlinePlayers: 1,
  publicRooms: [],
  currentRoom: null,
  playerId: null,
  asteroids: [],
  gameSnapshot: null,
  explosions: [],
  killFeed: [],
  matchResult: null,
  leaderboard: [],
  errorBanner: null,
  howToPlayOpen: false,
  settings: initialSettings,

  setPage: (page) => set({ page, errorBanner: null }),
  setConnected: (connected) => set({ connected }),
  setOnlinePlayers: (onlinePlayers) => set({ onlinePlayers }),
  setPublicRooms: (publicRooms) => set({ publicRooms }),
  setRoomSession: (currentRoom, playerId, asteroids) =>
    set((state) => ({
      currentRoom,
      playerId,
      asteroids: asteroids ?? state.asteroids,
    })),
  updateRoom: (currentRoom) => set({ currentRoom }),
  setGameSnapshot: (gameSnapshot) => set({ gameSnapshot }),
  addExplosion: (exp) =>
    set((state) => {
      const now = Date.now();
      const recent = state.explosions.filter((e) => now - e.createdAt < 1200);
      return { explosions: [...recent, exp] };
    }),
  addKillFeed: (item) =>
    set((state) => {
      const now = Date.now();
      const recent = state.killFeed.filter((k) => now - k.createdAt < 6500).slice(-4);
      return { killFeed: [...recent, item] };
    }),
  setMatchResult: (matchResult) => set({ matchResult }),
  setLeaderboard: (leaderboard) => set({ leaderboard }),
  setErrorBanner: (errorBanner) => set({ errorBanner }),
  setHowToPlayOpen: (howToPlayOpen) => set({ howToPlayOpen }),
  updateSettings: (patch) =>
    set((state) => {
      const next = { ...state.settings, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      soundEngine.configure(next);
      return { settings: next };
    }),
  clearMatchRuntime: () =>
    set({
      gameSnapshot: null,
      explosions: [],
      killFeed: [],
    }),
}));
