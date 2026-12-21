import React from 'react';
import { X, Keyboard, Mouse, Crosshair, Shield, Zap } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { soundEngine } from '../audio/soundEngine';

export const HowToPlayModal: React.FC = () => {
  const { howToPlayOpen, setHowToPlayOpen } = useGameStore();
  if (!howToPlayOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glass-panel relative w-full max-w-2xl rounded-2xl p-6 sm:p-8">
        <button
          onClick={() => {
            soundEngine.playClick();
            setHowToPlayOpen(false);
          }}
          className="absolute right-4 top-4 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="font-display text-2xl font-bold text-white neon-text-cyan">
          HOW TO PLAY
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          Master your starfighter controls and dominate the orbital arena.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-4">
            <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
              <Keyboard className="h-4 w-4" /> Flight Controls
            </div>
            <ul className="mt-3 space-y-2 text-xs text-slate-300">
              <li><span className="font-semibold text-white">W / S</span> or <span className="font-semibold text-white">Up / Down</span> — Forward & Reverse thrust</li>
              <li><span className="font-semibold text-white">A / D</span> — Strafe Left & Right</li>
              <li><span className="font-semibold text-white">E / C</span> — Ascend & Descend</li>
              <li><span className="font-semibold text-white">Shift</span> — Afterburner Boost</li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-4">
            <div className="flex items-center gap-2 text-purple-400 font-semibold text-sm">
              <Mouse className="h-4 w-4" /> Aim & Weapons
            </div>
            <ul className="mt-3 space-y-2 text-xs text-slate-300">
              <li><span className="font-semibold text-white">Mouse Move</span> (click arena to lock) — Aim 360°</li>
              <li><span className="font-semibold text-white">Arrow Left / Right</span> — Keyboard Yaw turn</li>
              <li><span className="font-semibold text-white">Space</span> or <span className="font-semibold text-white">Left Click</span> — Fire Laser Cannons</li>
              <li><span className="font-semibold text-white">Esc</span> — Release mouse cursor</li>
            </ul>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-700/50 bg-slate-900/50 p-3 text-xs text-slate-300">
            <Crosshair className="h-4 w-4 text-rose-400 mb-1.5" />
            <div className="font-semibold text-white">Combat Scoring</div>
            +15 pts per laser hit, +100 pts per enemy ship destroyed.
          </div>
          <div className="rounded-xl border border-slate-700/50 bg-slate-900/50 p-3 text-xs text-slate-300">
            <Shield className="h-4 w-4 text-emerald-400 mb-1.5" />
            <div className="font-semibold text-white">Respawn Shield</div>
            3s respawn delay with 2s spawn protection after re-entry.
          </div>
          <div className="rounded-xl border border-slate-700/50 bg-slate-900/50 p-3 text-xs text-slate-300">
            <Zap className="h-4 w-4 text-amber-400 mb-1.5" />
            <div className="font-semibold text-white">2 Game Modes</div>
            Free For All (solo) & Team Deathmatch (Alpha vs Beta).
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={() => {
              soundEngine.playClick();
              setHowToPlayOpen(false);
            }}
            className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25 hover:brightness-110"
          >
            Got It, Ready to Launch
          </button>
        </div>
      </div>
    </div>
  );
};
