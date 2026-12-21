import React from 'react';
import { Rocket, Trophy, Settings, HelpCircle, Users, Wifi, WifiOff, Gamepad2 } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { soundEngine } from '../audio/soundEngine';

export const Navbar: React.FC = () => {
  const { page, setPage, connected, onlinePlayers, setHowToPlayOpen } = useGameStore();

  const navClick = (target: typeof page) => {
    soundEngine.playClick();
    setPage(target);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-cyan-500/15 bg-[#04060e]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <button
          onClick={() => navClick('home')}
          className="flex items-center gap-2.5 text-left group"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/25 group-hover:scale-105 transition-transform">
            <Rocket className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="font-display text-lg font-extrabold tracking-wider text-white neon-text-cyan">
              SPACE WAR
            </span>
            <span className="block text-[10px] uppercase tracking-[0.22em] text-cyan-400/80">
              Orbital Combat
            </span>
          </div>
        </button>

        <nav className="hidden md:flex items-center gap-1.5">
          {[
            { id: 'home' as const, label: 'Home', icon: Rocket },
            { id: 'lobby' as const, label: 'Lobby', icon: Gamepad2 },
            { id: 'leaderboard' as const, label: 'Leaderboard', icon: Trophy },
            { id: 'settings' as const, label: 'Settings', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navClick(item.id)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-all ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
          <button
            onClick={() => {
              soundEngine.playClick();
              setHowToPlayOpen(true);
            }}
            className="flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800/70 hover:text-white transition-all"
          >
            <HelpCircle className="h-4 w-4" />
            How to Play
          </button>
        </nav>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
            <Users className="h-3.5 w-3.5" />
            <span>{onlinePlayers} Online</span>
          </div>
          <div
            title={connected ? 'Connected to Game Server' : 'Reconnecting...'}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium ${
              connected
                ? 'border-cyan-500/25 bg-cyan-500/10 text-cyan-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{connected ? 'Live' : 'Offline'}</span>
          </div>
        </div>
      </div>
    </header>
  );
};
