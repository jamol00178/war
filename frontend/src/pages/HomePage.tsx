import React, { useEffect } from 'react';
import {
  Play,
  PlusCircle,
  LogIn,
  HelpCircle,
  Trophy,
  Users,
  Sparkles,
  ShieldCheck,
  Crosshair,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { socketClient } from '../net/socketClient';
import { soundEngine } from '../audio/soundEngine';

export const HomePage: React.FC = () => {
  const { setPage, onlinePlayers, publicRooms, leaderboard, setHowToPlayOpen, settings, connected } = useGameStore();
  const [quickLoading, setQuickLoading] = React.useState(false);

  useEffect(() => {
    socketClient.requestRooms();
    void socketClient.fetchLeaderboard();
  }, []);

  const handlePlayNow = async () => {
    soundEngine.playClick();
    if (!connected) {
      setPage('lobby');
      return;
    }
    setQuickLoading(true);
    await socketClient.quickPlay(settings.playerName);
    setQuickLoading(false);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-16">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
        {/* Hero */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            Real-Time 3D Browser Space Combat
          </div>

          <h1 className="font-display text-5xl font-black tracking-tight text-white sm:text-6xl lg:text-7xl neon-text-cyan">
            SPACE WAR
          </h1>

          <p className="max-w-xl text-base text-slate-300 sm:text-lg leading-relaxed">
            Pilot your starfighter in a 3D cosmic arena. Create a private room with a Room ID to
            battle friends in real time, or jump into public Free-For-All and Team Deathmatch skirmishes.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              disabled={quickLoading}
              onClick={() => void handlePlayNow()}
              className="flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-7 py-3.5 font-display text-sm font-bold tracking-wider text-white shadow-xl shadow-cyan-500/25 hover:scale-[1.02] hover:brightness-110 disabled:opacity-60 transition-all"
            >
              <Play className="h-5 w-5 fill-current" />
              {quickLoading ? 'MATCHING...' : 'PLAY NOW'}
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                setPage('create-room');
              }}
              className="flex items-center gap-2 rounded-xl border border-cyan-400/35 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/15 transition-all"
            >
              <PlusCircle className="h-4 w-4" />
              Create Room
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                setPage('join-room');
              }}
              className="flex items-center gap-2 rounded-xl border border-purple-400/35 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-purple-200 hover:bg-purple-500/15 transition-all"
            >
              <LogIn className="h-4 w-4" />
              Join Room
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                setHowToPlayOpen(true);
              }}
              className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/50 px-5 py-3.5 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-all"
            >
              <HelpCircle className="h-4 w-4" />
              How to Play
            </button>
          </div>

          {/* Live Stats Strip */}
          <div className="grid grid-cols-3 gap-3 pt-4 max-w-lg">
            <div className="glass-panel rounded-xl p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Users className="h-3.5 w-3.5 text-emerald-400" />
                Online Players
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-white">{onlinePlayers}</div>
            </div>
            <div className="glass-panel rounded-xl p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
                Active Rooms
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-white">{publicRooms.length}</div>
            </div>
            <div className="glass-panel rounded-xl p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-purple-400" />
                Max / Room
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-white">2–8</div>
            </div>
          </div>
        </div>

        {/* Right Side: Top Pilots Leaderboard Preview */}
        <div className="lg:col-span-5">
          <div className="glass-panel rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-400" />
                <h2 className="font-display text-lg font-bold text-white">TOP COMMANDERS</h2>
              </div>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setPage('leaderboard');
                }}
                className="text-xs font-semibold text-cyan-400 hover:text-cyan-300"
              >
                View Full Board →
              </button>
            </div>

            {leaderboard.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
                No matches recorded yet. Be the first commander on the leaderboard!
              </div>
            ) : (
              <div className="space-y-2.5">
                {leaderboard.slice(0, 5).map((entry, idx) => (
                  <div
                    key={`${entry.name}-${idx}`}
                    className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/60 px-4 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-lg font-display text-xs font-bold ${
                          idx === 0
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                            : idx === 1
                            ? 'bg-slate-400/20 text-slate-200 border border-slate-400/30'
                            : idx === 2
                            ? 'bg-orange-500/20 text-orange-300 border border-orange-400/30'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-white">{entry.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {entry.wins}W · {entry.kills} Kills
                        </div>
                      </div>
                    </div>
                    <div className="font-display text-sm font-bold text-cyan-300">
                      {entry.totalScore.toLocaleString()} pts
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
