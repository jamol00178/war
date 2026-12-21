export type GameMode = 'ffa' | 'tdm';
export type TeamId = 'alpha' | 'beta' | 'none';
export type RoomStatus = 'waiting' | 'playing' | 'ended';

export type PageName =
  | 'home'
  | 'lobby'
  | 'create-room'
  | 'join-room'
  | 'waiting-room'
  | 'arena'
  | 'results'
  | 'leaderboard'
  | 'settings';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AsteroidObstacle {
  id: string;
  position: Vec3;
  radius: number;
}

export interface PublicPlayerLobbyInfo {
  id: string;
  name: string;
  team: TeamId;
  shipColor: string;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
}

export interface RoomInfo {
  id: string;
  name: string;
  mode: GameMode;
  maxPlayers: number;
  durationSec: number;
  isPrivate: boolean;
  status: RoomStatus;
  hostId: string;
  playerCount: number;
  players: PublicPlayerLobbyInfo[];
}

export interface GameSnapshotPlayer {
  id: string;
  name: string;
  team: TeamId;
  shipColor: string;
  position: Vec3;
  velocity: Vec3;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  boostEnergy: number;
  score: number;
  kills: number;
  deaths: number;
  alive: boolean;
  respawnInMs: number;
  spawnProtected: boolean;
}

export interface GameSnapshotProjectile {
  id: string;
  ownerId: string;
  color: string;
  position: Vec3;
  velocity: Vec3;
}

export interface GameStateSnapshot {
  roomId: string;
  mode: GameMode;
  timeRemainingSec: number;
  teamScores: {
    alpha: number;
    beta: number;
  };
  players: GameSnapshotPlayer[];
  projectiles: GameSnapshotProjectile[];
  serverTime: number;
}

export interface ExplosionEvent {
  id: string;
  position: Vec3;
  color: string;
  createdAt: number;
}

export interface KillFeedItem {
  id: string;
  killerName: string;
  killerTeam: TeamId;
  victimName: string;
  victimTeam: TeamId;
  createdAt: number;
}

export interface MatchPlayerResult {
  playerId: string;
  name: string;
  team: TeamId;
  score: number;
  kills: number;
  deaths: number;
}

export interface MatchEndPayload {
  roomId: string;
  mode: GameMode;
  winnerId: string | null;
  winnerName: string;
  winnerTeam: TeamId;
  teamScores: {
    alpha: number;
    beta: number;
  };
  standings: MatchPlayerResult[];
  durationSec: number;
}

export interface LeaderboardRecord {
  name: string;
  totalScore: number;
  kills: number;
  deaths: number;
  wins: number;
  matches: number;
  updatedAt: string;
}

export interface PlayerSettings {
  playerName: string;
  soundEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume: number;
  musicVolume: number;
  mouseSensitivity: number;
  invertY: boolean;
  highQuality: boolean;
}
