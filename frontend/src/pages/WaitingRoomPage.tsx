import React, { useState } from 'react';
import { Copy, Check, Crown, Play, LogOut, Shield, Users } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { socketClient } from '../net/socketClient';
import { soundEngine } from '../audio/soundEngine';

export const WaitingRoomPage: React.FC = () => {
  const { currentRoom, playerId, setPage } = useGameStore();
  const [copied, setCopied] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  if (!currentRoom) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-slate-400">You are not currently in a room.</p>
        <button
          onClick={() => setPage('lobby')}
          className="mt-4 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Go to Lobby
        </button>
      </div>
    );
  }

  const me = currentRoom.players.find((p) => p.id === playerId);
  const isHost = currentRoom.hostId === playerId;
  const allNonHostReady = currentRoom.players.every((p) => p.isHost || p.isReady);
  const canStart = isHost && currentRoom.players.length >= 2 && allNonHostReady;

  const handleCopy = async () => {
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(currentRoom.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleStart = async () => {
    soundEngine.playClick();
    setStarting(true);
    setStartError(null);
    const res = await socketClient.startGame();
    setStarting(false);
    if (!res.ok) {
      setStartError(res.error ?? 'Could not start match.');
    }
  };

  const handleLeave = () => {
    soundEngine.playClick();
    socketClient.leaveRoom();
    setPage('lobby');
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-6">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-cyan-400 font-semibold">
              <span>{currentRoom.mode === 'tdm' ? 'Team Deathmatch' : 'Free For All'}</span>
              <span>·</span>
              <span>{Math.round(currentRoom.durationSec / 60)} Min Match</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
              {currentRoom.name}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-2 text-center">
              <div className="text-[10px] uppercase tracking-widest text-cyan-300">Room ID</div>
              <div className="font-display text-xl font-black tracking-widest text-white">
                {currentRoom.id}
              </div>
            </div>
            <button
              onClick={() => void handleCopy()}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy ID'}
            </button>
          </div>
        </div>

        {startError && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {startError}
          </div>
        )}

        {/* Team switcher for TDM */}
        {currentRoom.mode === 'tdm' && me && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex items-center gap-2 text-sm text-slate-300">
              <Shield className="h-4 w-4 text-cyan-400" />
              Select Your Squadron:
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  socketClient.switchTeam('alpha');
                }}
                className={`rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all ${
                  me.team === 'alpha'
                    ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/25'
                    : 'border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20'
                }`}
              >
                Alpha (Cyan)
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  socketClient.switchTeam('beta');
                }}
                className={`rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all ${
                  me.team === 'beta'
                    ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/25'
                    : 'border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                }`}
              >
                Beta (Rose)
              </button>
            </div>
          </div>
        )}

        {/* Player List */}
        <div className="mt-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-slate-300">
              <Users className="h-4 w-4 text-cyan-400" />
              Pilots ({currentRoom.playerCount}/{currentRoom.maxPlayers})
            </h2>
            <span className="text-xs text-slate-400">
              Minimum 2 players required to launch
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {currentRoom.players.map((p) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                  p.id === playerId
                    ? 'border-cyan-400/50 bg-cyan-500/10'
                    : 'border-slate-800 bg-slate-900/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="h-3.5 w-3.5 rounded-full shadow-sm"
                    style={{ backgroundColor: p.shipColor, boxShadow: `0 0 10px ${p.shipColor}` }}
                  />
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                      {p.name}
                      {p.id === playerId && (
                        <span className="text-[10px] text-cyan-400 font-normal">(You)</span>
                      )}
                      {p.isHost && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                    </div>
                    {currentRoom.mode === 'tdm' && (
                      <span
                        className={`text-[11px] font-medium uppercase ${
                          p.team === 'alpha' ? 'text-cyan-400' : 'text-rose-400'
                        }`}
                      >
                        {p.team} Squadron
                      </span>
                    )}
                  </div>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    p.isHost
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                      : p.isReady
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {p.isHost ? 'Host' : p.isReady ? 'Ready' : 'Not Ready'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-6">
          <button
            onClick={handleLeave}
            className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-5 py-2.5 text-sm font-semibold text-rose-200 hover:bg-rose-500/20"
          >
            <LogOut className="h-4 w-4" />
            Leave Room
          </button>

          <div className="flex items-center gap-3">
            {!isHost && me && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  socketClient.setReady(!me.isReady);
                }}
                className={`rounded-xl px-6 py-3 font-display text-sm font-bold tracking-wider transition-all ${
                  me.isReady
                    ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25'
                }`}
              >
                {me.isReady ? 'READY ✓' : 'MARK READY'}
              </button>
            )}

            {isHost && (
              <button
                disabled={!canStart || starting}
                onClick={() => void handleStart()}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-7 py-3 font-display text-sm font-bold tracking-wider text-white shadow-xl shadow-cyan-500/25 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition-all"
              >
                <Play className="h-4 w-4 fill-current" />
                {starting
                  ? 'LAUNCHING...'
                  : currentRoom.players.length < 2
                  ? 'WAITING FOR PLAYERS (2+)'
                  : !allNonHostReady
                  ? 'WAITING FOR READY...'
                  : 'START BATTLE'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
