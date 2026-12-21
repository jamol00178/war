import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { GameSnapshotPlayer } from '../types/game';

interface SpaceshipMeshProps {
  player: GameSnapshotPlayer;
  isMe: boolean;
}

export const SpaceshipMesh: React.FC<SpaceshipMeshProps> = ({ player, isMe }) => {
  const groupRef = useRef<THREE.Group>(null);
  const targetPos = useRef(new THREE.Vector3(player.position.x, player.position.y, player.position.z));

  targetPos.current.set(player.position.x, player.position.y, player.position.z);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const lerpFactor = Math.min(1, delta * 18);
    groupRef.current.position.lerp(targetPos.current, lerpFactor);
    groupRef.current.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  });

  if (!player.alive) return null;

  return (
    <group ref={groupRef} position={[player.position.x, player.position.y, player.position.z]}>
      {/* Main Fuselage */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.95, 4.4, 8]} />
        <meshStandardMaterial
          color={player.shipColor}
          metalness={0.65}
          roughness={0.25}
          emissive={player.shipColor}
          emissiveIntensity={0.2}
        />
      </mesh>

      {/* Cockpit Canopy */}
      <mesh position={[0, 0.45, -0.35]}>
        <sphereGeometry args={[0.52, 12, 12]} />
        <meshStandardMaterial color="#e0f2fe" metalness={0.9} roughness={0.1} emissive="#38bdf8" emissiveIntensity={0.35} />
      </mesh>

      {/* Swept Wings */}
      <mesh position={[0, 0, 0.5]}>
        <boxGeometry args={[4.6, 0.14, 1.35]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
      </mesh>

      {/* Wingtip Accents */}
      <mesh position={[-2.2, 0.08, 0.6]}>
        <boxGeometry args={[0.35, 0.25, 1.2]} />
        <meshStandardMaterial color={player.shipColor} emissive={player.shipColor} emissiveIntensity={0.7} />
      </mesh>
      <mesh position={[2.2, 0.08, 0.6]}>
        <boxGeometry args={[0.35, 0.25, 1.2]} />
        <meshStandardMaterial color={player.shipColor} emissive={player.shipColor} emissiveIntensity={0.7} />
      </mesh>

      {/* Twin Engine Thrusters */}
      <mesh position={[-0.55, 0, 2.25]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.25, 0.12, 0.8, 8]} />
        <meshBasicMaterial color="#38bdf8" />
      </mesh>
      <mesh position={[0.55, 0, 2.25]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.25, 0.12, 0.8, 8]} />
        <meshBasicMaterial color="#38bdf8" />
      </mesh>

      {/* Spawn Protection Shield */}
      {player.spawnProtected && (
        <mesh>
          <sphereGeometry args={[3.1, 18, 18]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.18} wireframe />
        </mesh>
      )}

      {/* Overhead Name & HP tag for other ships */}
      {!isMe && (
        <Html position={[0, 2.6, 0]} center distanceFactor={38}>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-md bg-slate-950/80 px-2 py-0.5 text-center border border-slate-700/70">
            <div className="text-[10px] font-bold text-white">{player.name}</div>
            <div className="mt-0.5 h-1 w-14 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${Math.max(0, (player.hp / player.maxHp) * 100)}%` }}
              />
            </div>
          </div>
        </Html>
      )}
    </group>
  );
};
