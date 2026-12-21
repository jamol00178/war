import React, { useState } from 'react';
import { Rocket, Lock, Globe, ArrowLeft } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { socketClient } from '../net/socketClient';
import { soundEngine } from '../audio/soundEngine';
import { GameMode } from '../types/game';

export const CreateRoomPage: React.FC = () => {
  const { settings, updateSettings, setPage } = useGameStore();
  const [playerName, setPlayerName] = useState(settings.playerName);
  const [roomName, setRoomName] = useState(`${settings.playerName}'s Sector`);
  const [mode, setMode] = useState<GameMode>('ffa');
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [durationSec, setDurationSec] = useState(180);
  const [isPrivate, setIsPrivate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    setLoading(true);
    setError(null);

    const cleanName = playerName.trim() || 'Commander';
    updateSettings({ playerName: cleanName });

    const res = await socketClient.createRoom({
      playerName: cleanName,
      roomName: roomName.trim() || `${cleanName}'s Sector`,
      mode,
      maxPlayers,
      durationSec,
      isPrivate,
    });

    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Failed to create room.');
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <button
        onClick={() => {
          soundEngine.playClick();
          setPage('home');
        }}
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-white neon-text-cyan">CREATE BATTLE ROOM</h1>
        <p className="mt-1 text-sm text-slate-400">
          Configure your orbital arena and invite friends with the generated Room ID.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Your Pilot Name
              </label>
              <input
                type="text"
                maxLength={18}
                required
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Room Name
              </label>
              <input
                type="text"
                maxLength={28}
                required
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Game Mode
            </label>
            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  id: 'ffa' as const,
                  title: 'Free For All',
                  desc: 'Every pilot for themselves',
                },
                {
                  id: 'tdm' as const,
                  title: 'Team Deathmatch',
                  desc: 'Alpha vs Beta squadrons',
                },
              ].map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setMode(m.id);
                  }}
                  className={`rounded-xl border p-3.5 text-left transition-all ${
                    mode === m.id
                      ? 'border-cyan-400 bg-cyan-500/15 text-white'
                      : 'border-slate-700/70 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="font-display text-sm font-bold">{m.title}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Max Players ({maxPlayers})
              </label>
              <input
                type="range"
                min={2}
                max={8}
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>2</span>
                <span>4</span>
                <span>6</span>
                <span>8</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Match Duration
              </label>
              <select
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value={120}>2 Minutes</option>
                <option value={180}>3 Minutes</option>
                <option value={300}>5 Minutes</option>
                <option value={420}>7 Minutes</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-slate-900/60 px-4 py-3">
            <div className="flex items-center gap-3">
              {isPrivate ? (
                <Lock className="h-5 w-5 text-purple-400" />
              ) : (
                <Globe className="h-5 w-5 text-cyan-400" />
              )}
              <div>
                <div className="text-sm font-semibold text-white">
                  {isPrivate ? 'Private Room (Invite via Room ID)' : 'Public Room (Visible in Lobby)'}
                </div>
                <div className="text-xs text-slate-400">
                  Friends can always join directly using your Room ID.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setIsPrivate(!isPrivate);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                isPrivate
                  ? 'bg-purple-500/20 text-purple-200 border border-purple-400/40'
                  : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
              }`}
            >
              {isPrivate ? 'Private' : 'Public'}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-3.5 font-display text-sm font-bold tracking-wider text-white shadow-xl shadow-cyan-500/25 hover:brightness-110 disabled:opacity-50"
          >
            <Rocket className="h-4 w-4" />
            {loading ? 'INITIALIZING SECTOR...' : 'LAUNCH ROOM'}
          </button>
        </form>
      </div>
    </div>
  );
};
