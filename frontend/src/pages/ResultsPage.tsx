import React from 'react';
import { Trophy, Skull, RotateCcw, Home } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { socketClient } from '../net/socketClient';
import { soundEngine } from '../audio/soundEngine';

export const ResultsPage: React.FC = () => {
  const { matchResult, playerId, currentRoom, setPage } = useGameStore();

  if (!matchResult) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-slate-400">No recent match results.</p>
        <button
          onClick={() => setPage('home')}
          className="mt-4 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Home
        </button>
      </div>
    );
  }

  const me = matchResult.standings.find((s) => s.playerId === playerId);
  const won =
    matchResult.mode === 'ffa'
      ? matchResult.winnerId === playerId
      : matchResult.winnerTeam !== 'none' && me?.team === matchResult.winnerTeam;
  const isHost = currentRoom?.hostId === playerId;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
        <div
          className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${
            won
              ? 'bg-amber-500/20 border border-amber-400/40 text-amber-300'
              : 'bg-rose-500/15 border border-rose-400/35 text-rose-300'
          }`}
        >
          {won ? <Trophy className="h-8 w-8" /> : <Skull className="h-8 w-8" />}
        </div>

        <h1
          className={`font-display text-4xl font-black tracking-wider ${
            won ? 'text-amber-300' : 'text-rose-300'
          }`}
        >
          {won ? 'VICTORY' : 'DEFEAT'}
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          Winner:{' '}
          <span className="font-semibold text-white">{matchResult.winnerName}</span>
          {matchResult.mode === 'tdm' && (
            <span className="ml-2 text-slate-400">
              (Alpha {matchResult.teamScores.alpha} — {matchResult.teamScores.beta} Beta)
            </span>
          )}
        </p>

        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-3 px-3">Rank</th>
                <th className="py-3 px-3">Pilot</th>
                {matchResult.mode === 'tdm' && <th className="py-3 px-3">Team</th>}
                <th className="py-3 px-3 text-right">Kills</th>
                <th className="py-3 px-3 text-right">Deaths</th>
                <th className="py-3 px-3 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {matchResult.standings.map((row, idx) => (
                <tr
                  key={row.playerId}
                  className={row.playerId === playerId ? 'bg-cyan-500/10' : ''}
                >
                  <td className="py-3 px-3 font-display font-bold text-slate-300">#{idx + 1}</td>
                  <td className="py-3 px-3 font-semibold text-white">
                    {row.name}
                    {row.playerId === playerId && (
                      <span className="ml-1.5 text-xs text-cyan-400">(You)</span>
                    )}
                  </td>
                  {matchResult.mode === 'tdm' && (
                    <td className="py-3 px-3 uppercase text-xs font-semibold">
                      <span className={row.team === 'alpha' ? 'text-cyan-400' : 'text-rose-400'}>
                        {row.team}
                      </span>
                    </td>
                  )}
                  <td className="py-3 px-3 text-right text-emerald-300 font-semibold">{row.kills}</td>
                  <td className="py-3 px-3 text-right text-rose-300">{row.deaths}</td>
                  <td className="py-3 px-3 text-right font-display font-bold text-cyan-300">
                    {row.score.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {isHost && currentRoom && (
            <button
              onClick={() => {
                soundEngine.playClick();
                socketClient.playAgain();
              }}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 font-display text-sm font-bold tracking-wider text-white shadow-lg shadow-cyan-500/25 hover:brightness-110"
            >
              <RotateCcw className="h-4 w-4" />
              PLAY AGAIN (WAITING ROOM)
            </button>
          )}
          <button
            onClick={() => {
              soundEngine.playClick();
              socketClient.leaveRoom();
              setPage('home');
            }}
            className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800"
          >
            <Home className="h-4 w-4" />
            Back to Home
          </button>
        </div>
      </div>
    </div>
  );
};
