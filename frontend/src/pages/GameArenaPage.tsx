import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Volume2, VolumeX, LogOut, Crosshair, ShieldAlert } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { socketClient } from '../net/socketClient';
import { soundEngine } from '../audio/soundEngine';
import { SpaceEnvironment } from '../arena/SpaceEnvironment';
import { SpaceshipMesh } from '../arena/SpaceshipMesh';
import { ExplosionEffect, LaserBolt } from '../arena/ArenaEffects';
import { GameSnapshotPlayer } from '../types/game';

interface CameraRigProps {
  myPlayer: GameSnapshotPlayer | undefined;
  yawRef: React.MutableRefObject<number>;
  pitchRef: React.MutableRefObject<number>;
}

const CameraRig: React.FC<CameraRigProps> = ({ myPlayer, yawRef, pitchRef }) => {
  const { camera } = useThree();
  const smoothPos = useRef(new THREE.Vector3(0, 6, 16));
  const lookTarget = useRef(new THREE.Vector3(0, 0, 0));

  useFrame((_, delta) => {
    if (!myPlayer) return;
    const yaw = yawRef.current;
    const pitch = pitchRef.current;

    const backX = Math.sin(yaw) * Math.cos(pitch);
    const backY = -Math.sin(pitch);
    const backZ = Math.cos(yaw) * Math.cos(pitch);

    const desiredPos = new THREE.Vector3(
      myPlayer.position.x + backX * 12.5,
      myPlayer.position.y + backY * 12.5 + 3.4,
      myPlayer.position.z + backZ * 12.5
    );

    const desiredLook = new THREE.Vector3(
      myPlayer.position.x - backX * 16,
      myPlayer.position.y - backY * 16 + 0.8,
      myPlayer.position.z - backZ * 16
    );

    const t = Math.min(1, delta * 12);
    smoothPos.current.lerp(desiredPos, t);
    lookTarget.current.lerp(desiredLook, t);

    camera.position.copy(smoothPos.current);
    camera.lookAt(lookTarget.current);
  });

  return null;
};

export const GameArenaPage: React.FC = () => {
  const {
    currentRoom,
    playerId,
    asteroids,
    gameSnapshot,
    explosions,
    killFeed,
    settings,
    updateSettings,
    setPage,
  } = useGameStore();

  const [pointerLocked, setPointerLocked] = useState(false);
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  const keysRef = useRef<Record<string, boolean>>({});
  const mouseFireRef = useRef(false);
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const seqRef = useRef(0);
  const lastLocalLaserAt = useRef(0);

  const myPlayer = gameSnapshot?.players.find((p) => p.id === playerId);

  // Sync initial yaw once when player spawns
  const initializedYaw = useRef(false);
  useEffect(() => {
    if (myPlayer && !initializedYaw.current) {
      yawRef.current = myPlayer.yaw;
      pitchRef.current = myPlayer.pitch;
      initializedYaw.current = true;
    }
  }, [myPlayer]);

  // Keyboard & Pointer Lock Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (e.code === 'Space') {
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0 && document.pointerLockElement === canvasWrapRef.current) {
        mouseFireRef.current = true;
      }
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        mouseFireRef.current = false;
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvasWrapRef.current) return;
      const sens = 0.0022 * settings.mouseSensitivity;
      yawRef.current -= e.movementX * sens;
      const ySign = settings.invertY ? 1 : -1;
      pitchRef.current = Math.max(-1.1, Math.min(1.1, pitchRef.current + e.movementY * sens * ySign));
    };
    const onLockChange = () => {
      setPointerLocked(document.pointerLockElement === canvasWrapRef.current);
      if (document.pointerLockElement !== canvasWrapRef.current) {
        mouseFireRef.current = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    document.addEventListener('pointerlockchange', onLockChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('pointerlockchange', onLockChange);
    };
  }, [settings.invertY, settings.mouseSensitivity]);

  // 30Hz Input Loop
  useEffect(() => {
    const interval = window.setInterval(() => {
      const k = keysRef.current;
      const throttle = (k['KeyW'] || k['ArrowUp'] ? 1 : 0) - (k['KeyS'] || k['ArrowDown'] ? 1 : 0);
      const strafe = (k['KeyD'] ? 1 : 0) - (k['KeyA'] ? 1 : 0);
      const vertical = (k['KeyE'] ? 1 : 0) - (k['KeyC'] ? 1 : 0);
      const yawTurn = (k['ArrowLeft'] ? 1 : 0) - (k['ArrowRight'] ? 1 : 0);
      if (yawTurn !== 0) {
        yawRef.current += yawTurn * 0.055;
      }

      const boost = Boolean(k['ShiftLeft'] || k['ShiftRight']);
      const fire = Boolean(k['Space'] || mouseFireRef.current);

      if (fire && myPlayer?.alive) {
        const now = Date.now();
        if (now - lastLocalLaserAt.current >= 210) {
          lastLocalLaserAt.current = now;
          soundEngine.playLaser();
        }
      }

      seqRef.current += 1;
      socketClient.sendInput({
        throttle,
        strafe,
        vertical,
        yaw: yawRef.current,
        pitch: pitchRef.current,
        boost,
        fire,
        seq: seqRef.current,
      });
    }, 33);

    return () => clearInterval(interval);
  }, [myPlayer?.alive]);

  const handleLeaveMatch = () => {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    soundEngine.playClick();
    socketClient.leaveRoom();
    setPage('lobby');
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const sortedPlayers = [...(gameSnapshot?.players ?? [])].sort((a, b) => b.score - a.score);

  return (
    <div
      ref={canvasWrapRef}
      onClick={() => {
        if (!pointerLocked && canvasWrapRef.current) {
          canvasWrapRef.current.requestPointerLock?.();
        }
      }}
      className="relative h-screen w-screen overflow-hidden bg-[#03050c] select-none"
    >
      {/* 3D Canvas */}
      <Canvas camera={{ fov: 65, near: 0.2, far: 500 }}>
        <SpaceEnvironment asteroids={asteroids} highQuality={settings.highQuality} />
        <CameraRig myPlayer={myPlayer} yawRef={yawRef} pitchRef={pitchRef} />

        {gameSnapshot?.players.map((p) => (
          <SpaceshipMesh key={p.id} player={p} isMe={p.id === playerId} />
        ))}

        {gameSnapshot?.projectiles.map((proj) => (
          <LaserBolt key={proj.id} projectile={proj} />
        ))}

        {explosions.map((exp) => (
          <ExplosionEffect key={exp.id} explosion={exp} />
        ))}
      </Canvas>

      {/* Center Reticle */}
      {myPlayer?.alive && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Crosshair className="h-8 w-8 text-cyan-300/75 drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
        </div>
      )}

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 flex items-start justify-between p-4">
        {/* Match Timer & Score */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-cyan-500/25 bg-slate-950/75 px-4 py-2.5 backdrop-blur-md">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-slate-400">
              {currentRoom?.mode === 'tdm' ? 'Team Deathmatch' : 'Free For All'}
            </div>
            <div className="font-display text-2xl font-black text-white">
              {formatTime(gameSnapshot?.timeRemainingSec ?? 0)}
            </div>
          </div>

          {currentRoom?.mode === 'tdm' && gameSnapshot && (
            <div className="ml-3 flex items-center gap-3 border-l border-slate-800 pl-3 font-display text-sm font-bold">
              <span className="text-cyan-400">ALPHA {gameSnapshot.teamScores.alpha}</span>
              <span className="text-slate-500">vs</span>
              <span className="text-rose-400">{gameSnapshot.teamScores.beta} BETA</span>
            </div>
          )}
        </div>

        {/* Center Hint */}
        {!pointerLocked && (
          <div className="hidden sm:block rounded-full border border-cyan-400/40 bg-slate-950/80 px-4 py-1.5 text-xs font-semibold text-cyan-200 backdrop-blur-md">
            Click anywhere in the arena to lock mouse aim (Esc to release)
          </div>
        )}

        {/* Controls: Audio & Leave */}
        <div
          className="pointer-events-auto flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              updateSettings({ soundEnabled: !settings.soundEnabled });
              soundEngine.playClick();
            }}
            className="rounded-xl border border-slate-700 bg-slate-950/80 p-2.5 text-slate-200 hover:bg-slate-800"
            title="Toggle Audio"
          >
            {settings.soundEnabled ? <Volume2 className="h-4 w-4 text-cyan-400" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
          </button>
          <button
            onClick={handleLeaveMatch}
            className="flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
          >
            <LogOut className="h-4 w-4" />
            Leave
          </button>
        </div>
      </div>

      {/* Top-Right Kill Feed & Live Standings */}
      <div className="pointer-events-none absolute top-20 right-4 flex flex-col items-end gap-2">
        {killFeed.map((item) => (
          <div
            key={item.id}
            className="rounded-lg border border-slate-700/70 bg-slate-950/80 px-3 py-1.5 text-xs backdrop-blur-md"
          >
            <span className="font-semibold text-cyan-300">{item.killerName}</span>
            <span className="mx-1.5 text-slate-400">destroyed</span>
            <span className="font-semibold text-rose-300">{item.victimName}</span>
          </div>
        ))}

        <div className="mt-2 hidden md:block w-52 rounded-xl border border-slate-800 bg-slate-950/75 p-3 backdrop-blur-md">
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
            Live Scoreboard
          </div>
          <div className="space-y-1.5">
            {sortedPlayers.slice(0, 5).map((p) => (
              <div key={p.id} className="flex items-center justify-between text-xs">
                <span className={`truncate max-w-[115px] ${p.id === playerId ? 'text-cyan-300 font-bold' : 'text-slate-200'}`}>
                  {p.name}
                </span>
                <span className="font-mono text-slate-300">{p.score}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom-Left Ship Status HUD */}
      {myPlayer && (
        <div className="pointer-events-none absolute bottom-4 left-4 w-72 rounded-2xl border border-cyan-500/25 bg-slate-950/80 p-4 backdrop-blur-md">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-300">HULL INTEGRITY</span>
            <span className="font-display font-bold text-emerald-300">
              {myPlayer.hp} / {myPlayer.maxHp}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all ${
                myPlayer.hp > 50 ? 'bg-emerald-400' : myPlayer.hp > 25 ? 'bg-amber-400' : 'bg-rose-500'
              }`}
              style={{ width: `${(myPlayer.hp / myPlayer.maxHp) * 100}%` }}
            />
          </div>

          <div className="mt-3 flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-slate-300">BOOST</span>
            <span className="font-mono text-cyan-300">{myPlayer.boostEnergy}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-cyan-400 transition-all"
              style={{ width: `${myPlayer.boostEnergy}%` }}
            />
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-slate-800 pt-2.5 text-center">
            <div>
              <div className="text-[10px] text-slate-400">SCORE</div>
              <div className="font-display text-sm font-bold text-cyan-300">{myPlayer.score}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">KILLS</div>
              <div className="font-display text-sm font-bold text-emerald-300">{myPlayer.kills}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">DEATHS</div>
              <div className="font-display text-sm font-bold text-rose-300">{myPlayer.deaths}</div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Right Radar Minimap */}
      {gameSnapshot && myPlayer && (
        <div className="pointer-events-none absolute bottom-4 right-4 hidden sm:flex h-36 w-36 items-center justify-center rounded-full border border-cyan-500/35 bg-slate-950/80 backdrop-blur-md">
          <div className="relative h-32 w-32 rounded-full border border-slate-800">
            {gameSnapshot.players.map((p) => {
              if (!p.alive) return null;
              const rx = (p.position.x / 140) * 58;
              const rz = (p.position.z / 140) * 58;
              return (
                <span
                  key={p.id}
                  className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{
                    left: `${64 + rx}px`,
                    top: `${64 + rz}px`,
                    backgroundColor: p.id === playerId ? '#ffffff' : p.shipColor,
                    boxShadow: `0 0 6px ${p.shipColor}`,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Respawn Overlay */}
      {myPlayer && !myPlayer.alive && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-rose-950/30 backdrop-blur-[2px]">
          <div className="glass-panel rounded-2xl px-8 py-6 text-center">
            <ShieldAlert className="mx-auto h-10 w-10 text-rose-400 mb-2" />
            <div className="font-display text-2xl font-black text-white">SHIP DESTROYED</div>
            <div className="mt-1 text-sm text-slate-300">
              Respawning in{' '}
              <span className="font-display font-bold text-cyan-300">
                {Math.max(1, Math.ceil(myPlayer.respawnInMs / 1000))}s
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
