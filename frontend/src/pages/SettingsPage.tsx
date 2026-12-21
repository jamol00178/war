import React from 'react';
import { Volume2, VolumeX, Music, Sliders, Sparkles } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { soundEngine } from '../audio/soundEngine';

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings } = useGameStore();

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-white neon-text-cyan mb-6">SETTINGS</h1>

      <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
            Default Pilot Name
          </label>
          <input
            type="text"
            maxLength={18}
            value={settings.playerName}
            onChange={(e) => updateSettings({ playerName: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="border-t border-slate-800 pt-5 space-y-4">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-cyan-400">
            Audio
          </h2>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-sm text-slate-200">
              {settings.soundEnabled ? <Volume2 className="h-4 w-4 text-cyan-400" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
              Master Sound Effects
            </div>
            <button
              onClick={() => {
                updateSettings({ soundEnabled: !settings.soundEnabled });
                soundEngine.playClick();
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                settings.soundEnabled
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {settings.soundEnabled ? 'Enabled' : 'Muted'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-sm text-slate-200">
              <Music className="h-4 w-4 text-purple-400" />
              Background Space Music
            </div>
            <button
              onClick={() => {
                soundEngine.playClick();
                updateSettings({ musicEnabled: !settings.musicEnabled });
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                settings.musicEnabled
                  ? 'bg-purple-500/20 text-purple-200 border border-purple-400/40'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {settings.musicEnabled ? 'Enabled' : 'Muted'}
            </button>
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>SFX Volume</span>
              <span>{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>Music Volume</span>
              <span>{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
              className="w-full accent-purple-400"
            />
          </div>
        </div>

        <div className="border-t border-slate-800 pt-5 space-y-4">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-cyan-400">
            <Sliders className="h-4 w-4" /> Controls & Graphics
          </h2>

          <div>
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>Mouse Aim Sensitivity</span>
              <span>{settings.mouseSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.5}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => updateSettings({ mouseSensitivity: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-200">Invert Y-Axis</span>
            <button
              onClick={() => {
                soundEngine.playClick();
                updateSettings({ invertY: !settings.invertY });
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                settings.invertY
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {settings.invertY ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm text-slate-200">
              <Sparkles className="h-4 w-4 text-amber-400" />
              High Graphics Quality (Dense Starfield & Particles)
            </span>
            <button
              onClick={() => {
                soundEngine.playClick();
                updateSettings({ highQuality: !settings.highQuality });
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                settings.highQuality
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {settings.highQuality ? 'High' : 'Balanced'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
