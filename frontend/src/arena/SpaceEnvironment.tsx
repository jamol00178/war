import React, { useMemo } from 'react';
import { Stars } from '@react-three/drei';
import { AsteroidObstacle } from '../types/game';

interface SpaceEnvironmentProps {
  asteroids: AsteroidObstacle[];
  highQuality: boolean;
}

export const SpaceEnvironment: React.FC<SpaceEnvironmentProps> = ({ asteroids, highQuality }) => {
  const starCount = highQuality ? 4500 : 1800;

  const nebulaClouds = useMemo(
    () => [
      { pos: [-180, 45, -220] as [number, number, number], color: '#3b82f6', scale: 75 },
      { pos: [210, -30, -190] as [number, number, number], color: '#a855f7', scale: 85 },
      { pos: [0, 80, 240] as [number, number, number], color: '#06b6d4', scale: 90 },
    ],
    []
  );

  return (
    <group>
      <color attach="background" args={['#03050c']} />
      <fog attach="fog" args={['#03050c', 130, 320]} />

      <ambientLight intensity={0.45} />
      <directionalLight position={[80, 120, 60]} intensity={1.4} color="#e0f2fe" />
      <pointLight position={[-90, -40, -90]} intensity={0.9} color="#a855f7" distance={300} />

      <Stars radius={190} depth={90} count={starCount} factor={4.5} saturation={0.4} fade speed={0.4} />

      {/* Distant glowing nebula spheres */}
      {nebulaClouds.map((n, i) => (
        <mesh key={i} position={n.pos}>
          <sphereGeometry args={[n.scale, 16, 16]} />
          <meshBasicMaterial color={n.color} transparent opacity={0.06} depthWrite={false} />
        </mesh>
      ))}

      {/* Arena perimeter rings */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -18, 0]}>
        <ringGeometry args={[134, 136, 96]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.22} side={2} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 18, 0]}>
        <ringGeometry args={[134, 136, 96]} />
        <meshBasicMaterial color="#a855f7" transparent opacity={0.14} side={2} />
      </mesh>

      {/* Asteroids */}
      {asteroids.map((ast, idx) => (
        <mesh
          key={ast.id}
          position={[ast.position.x, ast.position.y, ast.position.z]}
          rotation={[idx * 0.7, idx * 1.1, idx * 0.4]}
        >
          <dodecahedronGeometry args={[ast.radius, 1]} />
          <meshStandardMaterial
            color="#334155"
            roughness={0.85}
            metalness={0.2}
            emissive="#0f172a"
            emissiveIntensity={0.35}
          />
        </mesh>
      ))}
    </group>
  );
};
