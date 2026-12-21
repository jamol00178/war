import React, { useEffect, useState } from 'react';
import { RefreshCw, PlusCircle, LogIn, Users, Swords, ArrowRight } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { socketClient } from '../net/socketClient';
import { soundEngine } from '../audio/soundEngine';

export const LobbyPage: React.FC = () => {
  const { publicRooms, settings, setPage, setErrorBanner, errorBanner } = useGameStore();
  const [joiningId, setJoiningId] = useState<string | null>(null);

  useEffect(() => {
    socketClient.requestRooms();
  }, []);

  const handleJoin = async (roomId: string) => {
    soundEngine.playClick();
    setJoiningId(roomId);
    setErrorBanner(null);
    const res = await socketClient.joinRoom(roomId, settings.playerName);
    setJoiningId(null);
    if (!res.ok) {
      setErrorBanner(res.error ?? 'Failed to join room');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-white neon-text-cyan">GAME LOBBY</h1>
          <p className="text-sm text-slate-400 mt-1">
            Join an open sector or create a private room for your squad.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => {
              soundEngine.playClick();
              socketClient.requestRooms();
            }}
            className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setPage('join-room');
            }}
            className="flex items-center gap-2 rounded-xl border border-purple-400/35 bg-purple-500/10 px-4 py-2.5 text-sm font-semibold text-purple-200 hover:bg-purple-500/20"
          >
            <LogIn className="h-4 w-4" />
            Join by Room ID
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              void socketClient.quickPlay(settings.playerName);
            }}
            className="mt-6 mr-3 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 hover:brightness-110"
          >
            <Swords className="h-4 w-4" />
            Quick Match
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setPage('create-room');
            }}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25 hover:brightness-110"
          >
            <PlusCircle className="h-4 w-4" />
            Create Room
          </button>
        </div>
      </div>

      {errorBanner && (
        <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {errorBanner}
        </div>
      )}

      {publicRooms.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center">
          <Swords className="mx-auto h-12 w-12 text-cyan-400/70 mb-3" />
          <h2 className="font-display text-xl font-bold text-white">No Public Rooms Active</h2>
          <p className="mt-2 text-sm text-slate-400 max-w-md mx-auto">
            Create a new battle room and share the Room ID with your friends to start playing!
          </p>
          <button
            onClick={() => {
              soundEngine.playClick();
              void socketClient.quickPlay(settings.playerName);
            }}
            className="mt-6 mr-3 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 hover:brightness-110"
          >
            <Swords className="h-4 w-4" />
            Quick Match
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setPage('create-room');
            }}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25"
          >
            <PlusCircle className="h-4 w-4" />
            Create First Room
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {publicRooms.map((room) => {
            const isFull = room.playerCount >= room.maxPlayers;
            return (
              <div key={room.id} className="glass-panel rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-white">{room.name}</h3>
                      <span className="text-xs font-mono text-cyan-400">ID: {room.id}</span>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase ${
                        room.status === 'playing'
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                      }`}
                    >
                      {room.status === 'playing' ? 'In Battle' : 'Waiting'}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center gap-3 text-xs text-slate-300">
                    <span className="rounded-lg bg-slate-800/80 px-2.5 py-1 font-medium">
                      {room.mode === 'tdm' ? 'Team Deathmatch' : 'Free For All'}
                    </span>
                    <span className="flex items-center gap-1 rounded-lg bg-slate-800/80 px-2.5 py-1">
                      <Users className="h-3.5 w-3.5 text-cyan-400" />
                      {room.playerCount}/{room.maxPlayers}
                    </span>
                  </div>
                </div>

                <button
                  disabled={isFull || joiningId === room.id}
                  onClick={() => void handleJoin(room.id)}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500/20 border border-cyan-400/35 py-2.5 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {joiningId === room.id ? 'Joining...' : isFull ? 'Room Full' : 'Join Sector'}
                  {!isFull && <ArrowRight className="h-4 w-4" />}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
