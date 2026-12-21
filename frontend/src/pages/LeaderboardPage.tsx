import React, { useEffect, useState } from 'react';
import { Trophy, RefreshCw } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { socketClient } from '../net/socketClient';
import { soundEngine } from '../audio/soundEngine';

export const LeaderboardPage: React.FC = () => {
  const { leaderboard } = useGameStore();
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    setLoading(true);
    await socketClient.fetchLeaderboard();
    setLoading(false);
  };

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Trophy className="h-7 w-7 text-amber-400" />
          <div>
            <h1 className="font-display text-3xl font-bold text-white neon-text-cyan">
              GLOBAL LEADERBOARD
            </h1>
            <p className="text-sm text-slate-400">Top orbital commanders ranked by total score.</p>
          </div>
        </div>

        <button
          onClick={() => {
            soundEngine.playClick();
            void refresh();
          }}
          className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="glass-panel rounded-2xl overflow-hidden">
        {leaderboard.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            No matches completed yet. Play a match to claim the #1 spot!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/50 text-xs uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-4">Rank</th>
                  <th className="py-3.5 px-4">Pilot</th>
                  <th className="py-3.5 px-4 text-right">Wins</th>
                  <th className="py-3.5 px-4 text-right">Matches</th>
                  <th className="py-3.5 px-4 text-right">Kills</th>
                  <th className="py-3.5 px-4 text-right">Deaths</th>
                  <th className="py-3.5 px-4 text-right">Total Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {leaderboard.map((entry, idx) => (
                  <tr key={`${entry.name}-${idx}`} className="hover:bg-slate-800/30">
                    <td className="py-3.5 px-4 font-display font-bold text-slate-300">#{idx + 1}</td>
                    <td className="py-3.5 px-4 font-semibold text-white">{entry.name}</td>
                    <td className="py-3.5 px-4 text-right text-amber-300 font-semibold">{entry.wins}</td>
                    <td className="py-3.5 px-4 text-right text-slate-300">{entry.matches}</td>
                    <td className="py-3.5 px-4 text-right text-emerald-300">{entry.kills}</td>
                    <td className="py-3.5 px-4 text-right text-rose-300">{entry.deaths}</td>
                    <td className="py-3.5 px-4 text-right font-display font-bold text-cyan-300">
                      {entry.totalScore.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
