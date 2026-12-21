import crypto from 'crypto';
import { Server } from 'socket.io';
import {
  AsteroidObstacle,
  GameMode,
  GameStateSnapshot,
  MatchEndPayload,
  MatchPlayerResult,
  PlayerState,
  Projectile,
  TeamId,
  Vec3,
} from '../types/game';
import { GAME_CONSTANTS, generateRoomAsteroids, getSpawnPosition } from './constants';
import { clamp } from '../utils/validation';
import { storage } from '../db/storage';

export interface ActiveMatchContext {
  roomId: string;
  mode: GameMode;
  durationSec: number;
  players: Map<string, PlayerState>;
  asteroids: AsteroidObstacle[];
  projectiles: Projectile[];
  teamScores: { alpha: number; beta: number };
  startedAt: number;
  endsAt: number;
  ended: boolean;
  interval: NodeJS.Timeout | null;
}

function forwardFromYawPitch(yaw: number, pitch: number): Vec3 {
  const cosPitch = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cosPitch,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cosPitch,
  };
}

function rightFromYaw(yaw: number): Vec3 {
  return {
    x: Math.cos(yaw),
    y: 0,
    z: -Math.sin(yaw),
  };
}

function distSq(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

function segmentIntersectsSphere(p0: Vec3, p1: Vec3, center: Vec3, radius: number): boolean {
  const vx = p1.x - p0.x;
  const vy = p1.y - p0.y;
  const vz = p1.z - p0.z;
  const wx = center.x - p0.x;
  const wy = center.y - p0.y;
  const wz = center.z - p0.z;

  const lenSq = vx * vx + vy * vy + vz * vz;
  let t = 0;
  if (lenSq > 1e-6) {
    t = clamp((wx * vx + wy * vy + wz * vz) / lenSq, 0, 1);
  }
  const closestX = p0.x + t * vx;
  const closestY = p0.y + t * vy;
  const closestZ = p0.z + t * vz;

  const dx = closestX - center.x;
  const dy = closestY - center.y;
  const dz = closestZ - center.z;
  return dx * dx + dy * dy + dz * dz <= radius * radius;
}

export class GameEngine {
  private io: Server;
  private onMatchFinished: (roomId: string, payload: MatchEndPayload) => void;

  constructor(io: Server, onMatchFinished: (roomId: string, payload: MatchEndPayload) => void) {
    this.io = io;
    this.onMatchFinished = onMatchFinished;
  }

  public startMatch(
    roomId: string,
    mode: GameMode,
    durationSec: number,
    players: Map<string, PlayerState>
  ): ActiveMatchContext {
    const asteroids = generateRoomAsteroids(roomId);
    const now = Date.now();
    const playerList = Array.from(players.values());

    playerList.forEach((p, idx) => {
      const spawn = getSpawnPosition(idx, playerList.length, p.team);
      p.position = { ...spawn };
      p.velocity = { x: 0, y: 0, z: 0 };
      p.yaw = Math.atan2(spawn.x, spawn.z);
      p.pitch = 0;
      p.hp = GAME_CONSTANTS.MAX_HP;
      p.maxHp = GAME_CONSTANTS.MAX_HP;
      p.boostEnergy = 100;
      p.score = 0;
      p.kills = 0;
      p.deaths = 0;
      p.alive = true;
      p.respawnAt = 0;
      p.spawnProtectedUntil = now + GAME_CONSTANTS.SPAWN_PROTECTION_MS;
      p.lastFireAt = 0;
      p.lastInput = {
        throttle: 0,
        strafe: 0,
        vertical: 0,
        yaw: p.yaw,
        pitch: 0,
        boost: false,
        fire: false,
        seq: 0,
      };
    });

    const ctx: ActiveMatchContext = {
      roomId,
      mode,
      durationSec,
      players,
      asteroids,
      projectiles: [],
      teamScores: { alpha: 0, beta: 0 },
      startedAt: now,
      endsAt: now + durationSec * 1000,
      ended: false,
      interval: null,
    };

    const tickMs = Math.round(1000 / GAME_CONSTANTS.TICK_RATE_HZ);
    let lastTick = now;

    ctx.interval = setInterval(() => {
      const current = Date.now();
      const dt = Math.min(0.1, (current - lastTick) / 1000);
      lastTick = current;
      this.step(ctx, dt, current);
    }, tickMs);

    return ctx;
  }

  public stopMatch(ctx: ActiveMatchContext): void {
    if (ctx.interval) {
      clearInterval(ctx.interval);
      ctx.interval = null;
    }
    ctx.ended = true;
  }

  private step(ctx: ActiveMatchContext, dt: number, now: number): void {
    if (ctx.ended) return;

    const connectedCount = Array.from(ctx.players.values()).filter((p) => p.connected).length;
    if (now >= ctx.endsAt || (ctx.players.size <= 1 && connectedCount <= 1 && now - ctx.startedAt > 5000)) {
      this.finishMatch(ctx, now);
      return;
    }

    // 1. Update players
    let playerIdx = 0;
    const totalPlayers = ctx.players.size;
    for (const player of ctx.players.values()) {
      playerIdx++;

      if (!player.alive) {
        if (now >= player.respawnAt) {
          const spawn = getSpawnPosition(playerIdx, totalPlayers, player.team);
          player.position = { ...spawn };
          player.velocity = { x: 0, y: 0, z: 0 };
          player.yaw = Math.atan2(spawn.x, spawn.z);
          player.pitch = 0;
          player.hp = GAME_CONSTANTS.MAX_HP;
          player.boostEnergy = 100;
          player.alive = true;
          player.spawnProtectedUntil = now + GAME_CONSTANTS.SPAWN_PROTECTION_MS;
          this.io.to(ctx.roomId).emit('game:respawn', {
            playerId: player.id,
            position: player.position,
          });
        }
        continue;
      }

      if (!player.connected) {
        // Apply damping only
        player.velocity.x *= Math.exp(-GAME_CONSTANTS.SHIP_DAMPING * dt);
        player.velocity.y *= Math.exp(-GAME_CONSTANTS.SHIP_DAMPING * dt);
        player.velocity.z *= Math.exp(-GAME_CONSTANTS.SHIP_DAMPING * dt);
        continue;
      }

      const input = player.lastInput;
      player.yaw = input.yaw;
      player.pitch = clamp(input.pitch, -1.2, 1.2);

      const isBoosting = input.boost && player.boostEnergy > 4 && (Math.abs(input.throttle) > 0.05 || Math.abs(input.strafe) > 0.05);
      if (isBoosting) {
        player.boostEnergy = Math.max(0, player.boostEnergy - GAME_CONSTANTS.BOOST_DRAIN_PER_SEC * dt);
      } else {
        player.boostEnergy = Math.min(100, player.boostEnergy + GAME_CONSTANTS.BOOST_REGEN_PER_SEC * dt);
      }

      const forward = forwardFromYawPitch(player.yaw, player.pitch);
      const right = rightFromYaw(player.yaw);

      const accelScale = isBoosting ? GAME_CONSTANTS.SHIP_ACCEL * 1.65 : GAME_CONSTANTS.SHIP_ACCEL;
      const ax = (forward.x * input.throttle + right.x * input.strafe) * accelScale;
      const ay = (forward.y * input.throttle + input.vertical * 0.85) * accelScale;
      const az = (forward.z * input.throttle + right.z * input.strafe) * accelScale;

      player.velocity.x += ax * dt;
      player.velocity.y += ay * dt;
      player.velocity.z += az * dt;

      const damping = Math.exp(-GAME_CONSTANTS.SHIP_DAMPING * dt);
      player.velocity.x *= damping;
      player.velocity.y *= damping;
      player.velocity.z *= damping;

      const maxSpeed = isBoosting ? GAME_CONSTANTS.SHIP_BOOST_SPEED : GAME_CONSTANTS.SHIP_MAX_SPEED;
      const speed = Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z);
      if (speed > maxSpeed) {
        const s = maxSpeed / speed;
        player.velocity.x *= s;
        player.velocity.y *= s;
        player.velocity.z *= s;
      }

      player.position.x += player.velocity.x * dt;
      player.position.y += player.velocity.y * dt;
      player.position.z += player.velocity.z * dt;

      // Arena boundary containment
      const horizDist = Math.hypot(player.position.x, player.position.z);
      if (horizDist > GAME_CONSTANTS.ARENA_RADIUS) {
        const scale = GAME_CONSTANTS.ARENA_RADIUS / horizDist;
        player.position.x *= scale;
        player.position.z *= scale;
        player.velocity.x *= -0.3;
        player.velocity.z *= -0.3;
      }
      if (Math.abs(player.position.y) > GAME_CONSTANTS.ARENA_HALF_HEIGHT) {
        player.position.y = Math.sign(player.position.y) * GAME_CONSTANTS.ARENA_HALF_HEIGHT;
        player.velocity.y *= -0.3;
      }

      // Asteroid pushback
      for (const ast of ctx.asteroids) {
        const minDist = ast.radius + GAME_CONSTANTS.SHIP_RADIUS;
        const d2 = distSq(player.position, ast.position);
        if (d2 < minDist * minDist && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const nx = (player.position.x - ast.position.x) / d;
          const ny = (player.position.y - ast.position.y) / d;
          const nz = (player.position.z - ast.position.z) / d;
          player.position.x = ast.position.x + nx * minDist;
          player.position.y = ast.position.y + ny * minDist;
          player.position.z = ast.position.z + nz * minDist;
          player.velocity.x += nx * 8;
          player.velocity.y += ny * 8;
          player.velocity.z += nz * 8;
        }
      }

      // Laser firing (authoritative cooldown)
      if (input.fire && now - player.lastFireAt >= GAME_CONSTANTS.FIRE_COOLDOWN_MS) {
        player.lastFireAt = now;
        const muzzleOffset = 3.2;
        const dir = forwardFromYawPitch(player.yaw, player.pitch);
        const proj: Projectile = {
          id: crypto.randomBytes(5).toString('hex'),
          ownerId: player.id,
          ownerTeam: player.team,
          color: player.shipColor,
          position: {
            x: player.position.x + dir.x * muzzleOffset,
            y: player.position.y + dir.y * muzzleOffset,
            z: player.position.z + dir.z * muzzleOffset,
          },
          velocity: {
            x: dir.x * GAME_CONSTANTS.LASER_SPEED + player.velocity.x * 0.25,
            y: dir.y * GAME_CONSTANTS.LASER_SPEED + player.velocity.y * 0.25,
            z: dir.z * GAME_CONSTANTS.LASER_SPEED + player.velocity.z * 0.25,
          },
          createdAt: now,
          expiresAt: now + GAME_CONSTANTS.LASER_LIFETIME_MS,
        };
        ctx.projectiles.push(proj);
      }
    }

    // 2. Update projectiles & check collisions
    const survivingProjectiles: Projectile[] = [];
    for (const proj of ctx.projectiles) {
      if (now >= proj.expiresAt) continue;

      const prevPos = { ...proj.position };
      proj.position.x += proj.velocity.x * dt;
      proj.position.y += proj.velocity.y * dt;
      proj.position.z += proj.velocity.z * dt;

      // Out of bounds
      if (
        Math.hypot(proj.position.x, proj.position.z) > GAME_CONSTANTS.ARENA_RADIUS + 20 ||
        Math.abs(proj.position.y) > GAME_CONSTANTS.ARENA_HALF_HEIGHT + 20
      ) {
        continue;
      }

      // Asteroid hit
      let hitSomething = false;
      for (const ast of ctx.asteroids) {
        if (segmentIntersectsSphere(prevPos, proj.position, ast.position, ast.radius + 0.4)) {
          hitSomething = true;
          break;
        }
      }
      if (hitSomething) continue;

      // Ship hit
      for (const target of ctx.players.values()) {
        if (!target.alive || target.id === proj.ownerId) continue;
        if (now < target.spawnProtectedUntil) continue;
        if (ctx.mode === 'tdm' && proj.ownerTeam !== 'none' && proj.ownerTeam === target.team) continue;

        if (segmentIntersectsSphere(prevPos, proj.position, target.position, GAME_CONSTANTS.SHIP_RADIUS + 0.9)) {
          hitSomething = true;
          target.hp = Math.max(0, target.hp - GAME_CONSTANTS.LASER_DAMAGE);

          const attacker = ctx.players.get(proj.ownerId);
          if (attacker) {
            attacker.score += GAME_CONSTANTS.SCORE_PER_HIT;
          }

          this.io.to(ctx.roomId).emit('game:hit', {
            targetId: target.id,
            attackerId: proj.ownerId,
            position: proj.position,
            hp: target.hp,
          });

          if (target.hp <= 0) {
            target.alive = false;
            target.deaths += 1;
            target.respawnAt = now + GAME_CONSTANTS.RESPAWN_DELAY_MS;

            if (attacker) {
              attacker.kills += 1;
              attacker.score += GAME_CONSTANTS.SCORE_PER_KILL;
              if (ctx.mode === 'tdm' && (attacker.team === 'alpha' || attacker.team === 'beta')) {
                ctx.teamScores[attacker.team] += 1;
              }
            }

            this.io.to(ctx.roomId).emit('game:explosion', {
              playerId: target.id,
              position: target.position,
              color: target.shipColor,
            });

            this.io.to(ctx.roomId).emit('game:kill', {
              killerId: attacker?.id ?? proj.ownerId,
              killerName: attacker?.name ?? 'Unknown',
              killerTeam: attacker?.team ?? 'none',
              victimId: target.id,
              victimName: target.name,
              victimTeam: target.team,
            });
          }
          break;
        }
      }

      if (!hitSomething) {
        survivingProjectiles.push(proj);
      }
    }
    ctx.projectiles = survivingProjectiles;

    // 3. Broadcast snapshot
    const snapshot: GameStateSnapshot = {
      roomId: ctx.roomId,
      mode: ctx.mode,
      timeRemainingSec: Math.max(0, Math.ceil((ctx.endsAt - now) / 1000)),
      teamScores: { ...ctx.teamScores },
      players: Array.from(ctx.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        team: p.team,
        shipColor: p.shipColor,
        position: p.position,
        velocity: p.velocity,
        yaw: p.yaw,
        pitch: p.pitch,
        hp: p.hp,
        maxHp: p.maxHp,
        boostEnergy: Math.round(p.boostEnergy),
        score: p.score,
        kills: p.kills,
        deaths: p.deaths,
        alive: p.alive,
        respawnInMs: p.alive ? 0 : Math.max(0, p.respawnAt - now),
        spawnProtected: p.alive && now < p.spawnProtectedUntil,
      })),
      projectiles: ctx.projectiles.map((pr) => ({
        id: pr.id,
        ownerId: pr.ownerId,
        color: pr.color,
        position: pr.position,
        velocity: pr.velocity,
      })),
      serverTime: now,
    };

    this.io.to(ctx.roomId).emit('game:state', snapshot);
  }

  private async finishMatch(ctx: ActiveMatchContext, now: number): Promise<void> {
    this.stopMatch(ctx);

    const standings: MatchPlayerResult[] = Array.from(ctx.players.values())
      .map((p) => ({
        playerId: p.id,
        name: p.name,
        team: p.team,
        score: p.score,
        kills: p.kills,
        deaths: p.deaths,
      }))
      .sort((a, b) => b.score - a.score || b.kills - a.kills || a.deaths - b.deaths);

    let winnerId: string | null = null;
    let winnerName = 'Draw';
    let winnerTeam: TeamId = 'none';

    if (ctx.mode === 'tdm') {
      if (ctx.teamScores.alpha > ctx.teamScores.beta) {
        winnerTeam = 'alpha';
        winnerName = 'Alpha Squadron';
      } else if (ctx.teamScores.beta > ctx.teamScores.alpha) {
        winnerTeam = 'beta';
        winnerName = 'Beta Squadron';
      } else {
        winnerName = 'Draw';
      }
    } else if (standings.length > 0) {
      winnerId = standings[0].playerId;
      winnerName = standings[0].name;
    }

    const payload: MatchEndPayload = {
      roomId: ctx.roomId,
      mode: ctx.mode,
      winnerId,
      winnerName,
      winnerTeam,
      teamScores: { ...ctx.teamScores },
      standings,
      durationSec: Math.round((now - ctx.startedAt) / 1000),
    };

    await storage.recordMatch(payload);
    this.onMatchFinished(ctx.roomId, payload);
    this.io.to(ctx.roomId).emit('game:ended', payload);
  }
}
