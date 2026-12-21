import React, { useState } from 'react';
import { LogIn, ArrowLeft } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { socketClient } from '../net/socketClient';
import { soundEngine } from '../audio/soundEngine';

export const JoinRoomPage: React.FC = () => {
  const { settings, updateSettings, setPage } = useGameStore();
  const [roomId, setRoomId] = useState('');
  const [playerName, setPlayerName] = useState(settings.playerName);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    const cleanId = roomId.trim().toUpperCase();
    if (!cleanId) {
      setError('Please enter a Room ID.');
      return;
    }

    setLoading(true);
    setError(null);
    const cleanName = playerName.trim() || 'Pilot';
    updateSettings({ playerName: cleanName });

    const res = await socketClient.joinRoom(cleanId, cleanName);
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Unable to join room.');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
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
        <h1 className="font-display text-2xl font-bold text-white neon-text-cyan">JOIN BY ROOM ID</h1>
        <p className="mt-1 text-sm text-slate-400">
          Enter the 6-character Room ID shared by your friend.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleJoin(e)} className="mt-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Room ID
            </label>
            <input
              type="text"
              maxLength={8}
              required
              placeholder="e.g. SW8K2M"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value.toUpperCase())}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-center font-display text-xl font-bold tracking-[0.25em] text-cyan-300 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
            />
          </div>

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

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-blue-600 py-3.5 font-display text-sm font-bold tracking-wider text-white shadow-xl shadow-purple-500/25 hover:brightness-110 disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            {loading ? 'CONNECTING...' : 'ENTER ROOM'}
          </button>
        </form>
      </div>
    </div>
  );
};
