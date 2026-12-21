import fs from 'fs';
import path from 'path';
import mongoose, { Schema } from 'mongoose';
import { LeaderboardRecord, MatchEndPayload } from '../types/game';

const LeaderboardSchema = new Schema(
  {
    nameKey: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    totalScore: { type: Number, default: 0 },
    kills: { type: Number, default: 0 },
    deaths: { type: Number, default: 0 },
    wins: { type: Number, default: 0 },
    matches: { type: Number, default: 0 },
    updatedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

const MatchResultSchema = new Schema(
  {
    roomId: { type: String, required: true },
    mode: { type: String, required: true },
    winnerName: { type: String, required: true },
    winnerTeam: { type: String, required: true },
    durationSec: { type: Number, required: true },
    standings: { type: Array, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

const LeaderboardModel =
  mongoose.models.Leaderboard || mongoose.model('Leaderboard', LeaderboardSchema);
const MatchResultModel =
  mongoose.models.MatchResult || mongoose.model('MatchResult', MatchResultSchema);

interface LocalDbShape {
  leaderboard: Record<string, LeaderboardRecord>;
  matches: Array<MatchEndPayload & { createdAt: string }>;
}

class StorageService {
  private useMongo = false;
  private localDbPath = path.resolve(process.cwd(), 'data', 'db.json');
  private localData: LocalDbShape = { leaderboard: {}, matches: [] };

  public async init(mongoUri?: string): Promise<void> {
    this.loadLocal();

    if (!mongoUri) {
      console.log('[Storage] No MONGODB_URI provided. Using local JSON persistence.');
      return;
    }

    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 2500,
      });
      this.useMongo = true;
      console.log('[Storage] Connected to MongoDB.');
    } catch (err) {
      this.useMongo = false;
      console.warn(
        '[Storage] MongoDB unavailable, falling back to local JSON persistence:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  public isMongoConnected(): boolean {
    return this.useMongo && mongoose.connection.readyState === 1;
  }

  private loadLocal(): void {
    try {
      if (fs.existsSync(this.localDbPath)) {
        const raw = fs.readFileSync(this.localDbPath, 'utf-8');
        const parsed = JSON.parse(raw) as LocalDbShape;
        this.localData = {
          leaderboard: parsed.leaderboard ?? {},
          matches: parsed.matches ?? [],
        };
      }
    } catch {
      this.localData = { leaderboard: {}, matches: [] };
    }
  }

  private saveLocal(): void {
    try {
      const dir = path.dirname(this.localDbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.localDbPath, JSON.stringify(this.localData, null, 2), 'utf-8');
    } catch (err) {
      console.error('[Storage] Failed to write local DB:', err);
    }
  }

  public async recordMatch(payload: MatchEndPayload): Promise<void> {
    const nowIso = new Date().toISOString();

    if (this.isMongoConnected()) {
      try {
        await MatchResultModel.create({
          roomId: payload.roomId,
          mode: payload.mode,
          winnerName: payload.winnerName,
          winnerTeam: payload.winnerTeam,
          durationSec: payload.durationSec,
          standings: payload.standings,
        });

        for (const p of payload.standings) {
          const nameKey = p.name.toLowerCase();
          const isWin =
            payload.mode === 'ffa'
              ? payload.winnerId === p.playerId
              : payload.winnerTeam !== 'none' && payload.winnerTeam === p.team;

          await LeaderboardModel.findOneAndUpdate(
            { nameKey },
            {
              $set: { name: p.name, updatedAt: new Date() },
              $inc: {
                totalScore: p.score,
                kills: p.kills,
                deaths: p.deaths,
                wins: isWin ? 1 : 0,
                matches: 1,
              },
            },
            { upsert: true }
          );
        }
        return;
      } catch (err) {
        console.error('[Storage] MongoDB write failed, falling back to local:', err);
      }
    }

    this.localData.matches.unshift({ ...payload, createdAt: nowIso });
    if (this.localData.matches.length > 100) {
      this.localData.matches.length = 100;
    }

    for (const p of payload.standings) {
      const key = p.name.toLowerCase();
      const existing = this.localData.leaderboard[key] ?? {
        name: p.name,
        totalScore: 0,
        kills: 0,
        deaths: 0,
        wins: 0,
        matches: 0,
        updatedAt: nowIso,
      };
      const isWin =
        payload.mode === 'ffa'
          ? payload.winnerId === p.playerId
          : payload.winnerTeam !== 'none' && payload.winnerTeam === p.team;

      existing.name = p.name;
      existing.totalScore += p.score;
      existing.kills += p.kills;
      existing.deaths += p.deaths;
      existing.wins += isWin ? 1 : 0;
      existing.matches += 1;
      existing.updatedAt = nowIso;
      this.localData.leaderboard[key] = existing;
    }

    this.saveLocal();
  }

  public async getLeaderboard(limit = 25): Promise<LeaderboardRecord[]> {
    if (this.isMongoConnected()) {
      try {
        const docs = await LeaderboardModel.find({})
          .sort({ totalScore: -1, wins: -1, kills: -1 })
          .limit(limit)
          .lean();
        return docs.map((d: Record<string, unknown>) => ({
          name: String(d.name ?? 'Pilot'),
          totalScore: Number(d.totalScore ?? 0),
          kills: Number(d.kills ?? 0),
          deaths: Number(d.deaths ?? 0),
          wins: Number(d.wins ?? 0),
          matches: Number(d.matches ?? 0),
          updatedAt: d.updatedAt ? new Date(String(d.updatedAt)).toISOString() : new Date().toISOString(),
        }));
      } catch (err) {
        console.error('[Storage] MongoDB read failed, using local:', err);
      }
    }

    return Object.values(this.localData.leaderboard)
      .sort((a, b) => b.totalScore - a.totalScore || b.wins - a.wins || b.kills - a.kills)
      .slice(0, limit);
  }
}

export const storage = new StorageService();
