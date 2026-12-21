export type GameMode = 'ffa' | 'tdm';
export type TeamId = 'alpha' | 'beta' | 'none';
export type RoomStatus = 'waiting' | 'playing' | 'ended';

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

export interface PlayerInput {
  throttle: number; // -1..1
  strafe: number; // -1..1
  vertical: number; // -1..1
  yaw: number; // radians
  pitch: number; // radians
  boost: boolean;
  fire: boolean;
  seq: number;
}

export interface PlayerState {
  id: string;
  token: string;
  socketId: string;
  name: string;
  team: TeamId;
  shipColor: string;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  // Combat & spatial state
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
  respawnAt: number;
  spawnProtectedUntil: number;
  lastFireAt: number;
  lastInput: PlayerInput;
}

export interface Projectile {
  id: string;
  ownerId: string;
  ownerTeam: TeamId;
  color: string;
  position: Vec3;
  velocity: Vec3;
  createdAt: number;
  expiresAt: number;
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

export interface PublicPlayerLobbyInfo {
  id: string;
  name: string;
  team: TeamId;
  shipColor: string;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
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
