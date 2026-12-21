import { GameMode } from '../types/game';

export function sanitizeText(input: unknown, maxLength: number, fallback: string): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLength);
}

export function sanitizeRoomId(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function validateGameMode(input: unknown): GameMode {
  return input === 'tdm' ? 'tdm' : 'ffa';
}

export function validateMaxPlayers(input: unknown): number {
  const num = Number(input);
  if (!Number.isFinite(num)) return 6;
  return clamp(Math.round(num), 2, 8);
}

export function validateDuration(input: unknown): number {
  const num = Number(input);
  if (!Number.isFinite(num)) return 180;
  return clamp(Math.round(num), 60, 600);
}

export class SocketRateLimiter {
  private buckets = new Map<string, { count: number; resetAt: number }>();

  public allow(key: string, maxRequests: number, windowMs: number): boolean {
    const now = Date.now();
    const bucket = this.buckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      this.buckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (bucket.count >= maxRequests) {
      return false;
    }
    bucket.count += 1;
    return true;
  }

  public clearPrefix(prefix: string): void {
    for (const key of this.buckets.keys()) {
      if (key.startsWith(prefix)) {
        this.buckets.delete(key);
      }
    }
  }
}
