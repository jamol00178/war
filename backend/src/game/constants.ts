import { AsteroidObstacle, Vec3 } from '../types/game';

export const GAME_CONSTANTS = {
  TICK_RATE_HZ: 30,
  ARENA_RADIUS: 135,
  ARENA_HALF_HEIGHT: 48,
  SHIP_RADIUS: 2.3,
  SHIP_MAX_SPEED: 38,
  SHIP_BOOST_SPEED: 62,
  SHIP_ACCEL: 58,
  SHIP_DAMPING: 3.2,
  BOOST_DRAIN_PER_SEC: 36,
  BOOST_REGEN_PER_SEC: 18,
  LASER_SPEED: 155,
  LASER_DAMAGE: 22,
  LASER_LIFETIME_MS: 1700,
  FIRE_COOLDOWN_MS: 210,
  MAX_HP: 100,
  RESPAWN_DELAY_MS: 3000,
  SPAWN_PROTECTION_MS: 2000,
  SCORE_PER_HIT: 15,
  SCORE_PER_KILL: 100,
  RECONNECT_GRACE_MS: 45000,
};

export const SHIP_COLORS = [
  '#22d3ee', // Cyan
  '#f43f5e', // Rose
  '#a855f7', // Purple
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#3b82f6', // Blue
  '#ec4899', // Pink
  '#84cc16', // Lime
];

export const TEAM_COLORS = {
  alpha: '#22d3ee',
  beta: '#f43f5e',
};

function seededRandom(seed: number): () => number {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

export function generateRoomAsteroids(roomId: string): AsteroidObstacle[] {
  let seed = 0;
  for (let i = 0; i < roomId.length; i++) {
    seed = (seed * 31 + roomId.charCodeAt(i)) % 1000000;
  }
  const rand = seededRandom(seed + 1337);
  const asteroids: AsteroidObstacle[] = [];

  for (let i = 0; i < 18; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 24 + rand() * (GAME_CONSTANTS.ARENA_RADIUS - 42);
    const y = (rand() - 0.5) * (GAME_CONSTANTS.ARENA_HALF_HEIGHT * 1.3);
    const radius = 3.2 + rand() * 5.5;
    asteroids.push({
      id: `ast-${i}`,
      position: {
        x: Math.cos(angle) * dist,
        y,
        z: Math.sin(angle) * dist,
      },
      radius,
    });
  }
  return asteroids;
}

export function getSpawnPosition(index: number, total: number, team: 'alpha' | 'beta' | 'none'): Vec3 {
  if (team === 'alpha') {
    const offset = (index % 4) - 1.5;
    return { x: -85 + (index % 2) * 8, y: (index % 3) * 6 - 6, z: offset * 18 };
  }
  if (team === 'beta') {
    const offset = (index % 4) - 1.5;
    return { x: 85 - (index % 2) * 8, y: (index % 3) * 6 - 6, z: offset * 18 };
  }
  const angle = (index / Math.max(1, total)) * Math.PI * 2;
  const r = 78;
  return {
    x: Math.cos(angle) * r,
    y: ((index % 3) - 1) * 10,
    z: Math.sin(angle) * r,
  };
}
