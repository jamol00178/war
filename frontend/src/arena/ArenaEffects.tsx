import React, { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ExplosionEvent, GameSnapshotProjectile } from '../types/game';

export const LaserBolt: React.FC<{ projectile: GameSnapshotProjectile }> = ({ projectile }) => {
  const quaternion = useMemo(() => {
    const dir = new THREE.Vector3(
      projectile.velocity.x,
      projectile.velocity.y,
      projectile.velocity.z
    ).normalize();
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return q;
  }, [projectile.velocity.x, projectile.velocity.y, projectile.velocity.z]);

  return (
    <mesh
      position={[projectile.position.x, projectile.position.y, projectile.position.z]}
      quaternion={quaternion}
    >
      <cylinderGeometry args={[0.14, 0.14, 2.8, 6]} />
      <meshBasicMaterial color={projectile.color} />
    </mesh>
  );
};

export const ExplosionEffect: React.FC<{ explosion: ExplosionEvent }> = ({ explosion }) => {
  const meshRef = React.useRef<THREE.Mesh>(null);
  const ringRef = React.useRef<THREE.Mesh>(null);

  useFrame(() => {
    const age = (Date.now() - explosion.createdAt) / 1000;
    const progress = Math.min(1, age / 0.85);
    if (meshRef.current) {
      const scale = 1 + progress * 8.5;
      meshRef.current.scale.setScalar(scale);
      (meshRef.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - progress));
    }
    if (ringRef.current) {
      const rScale = 1 + progress * 12;
      ringRef.current.scale.setScalar(rScale);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.65 * (1 - progress));
    }
  });

  return (
    <group position={[explosion.position.x, explosion.position.y, explosion.position.z]}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[1, 14, 14]} />
        <meshBasicMaterial color="#fb923c" transparent opacity={0.85} />
      </mesh>
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.8, 1.15, 24]} />
        <meshBasicMaterial color={explosion.color} transparent opacity={0.65} side={2} />
      </mesh>
    </group>
  );
};
