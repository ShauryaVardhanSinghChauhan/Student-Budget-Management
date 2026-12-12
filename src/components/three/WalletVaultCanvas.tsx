import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { StudioLighting } from './StudioLighting';
import { RupeeFigure3D, RupeeStackTower } from './RupeeFigure3D';
import { RupeeCoinMesh } from './RupeeCoinMesh';
import { SoftwareFramePacer, createSafeRenderer, useSceneTimer } from './webglConfig';

function WalletVaultModel({ paused, spentCount }: { paused: boolean; spentCount: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const coinRef = useRef<THREE.Group>(null);
  const timer = useSceneTimer(paused);

  useFrame((state, delta) => {
    if (paused) return;
    timer.update();
    const dt = Math.min(delta, 0.1);
    const t = timer.getElapsed();
    if (groupRef.current) {
      groupRef.current.rotation.y = THREE.MathUtils.damp(
        groupRef.current.rotation.y,
        -0.28 + Math.sin(t * 0.45) * 0.14 + state.pointer.x * 0.3,
        4,
        dt,
      );
      groupRef.current.rotation.x = THREE.MathUtils.damp(
        groupRef.current.rotation.x,
        0.12 + state.pointer.y * -0.15,
        4,
        dt,
      );
    }
    if (coinRef.current) {
      coinRef.current.position.y = 0.88 + Math.sin(t * 2) * 0.08;
      coinRef.current.rotation.y = t * 1.1;
    }
  });

  const coinStackCount = Math.max(3, Math.min(8, 3 + Math.floor(spentCount / 2)));

  return (
    <group ref={groupRef} position={[0, -0.1, 0]}>
      {/* Dark Charcoal / Navy Luxury Wallet Body */}
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[1.95, 1.15, 0.44]} />
        <meshPhysicalMaterial
          color="#1e2433"
          roughness={0.48}
          metalness={0.18}
          clearcoat={0.25}
        />
      </mesh>

      {/* Gold metallic spine accent */}
      <mesh castShadow position={[-0.95, 0, 0]}>
        <boxGeometry args={[0.08, 1.17, 0.46]} />
        <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.18} />
      </mesh>

      {/* Magnetic gold clasp strap */}
      <mesh castShadow position={[0.88, 0, 0.14]}>
        <boxGeometry args={[0.38, 0.34, 0.24]} />
        <meshStandardMaterial color="#e5b842" metalness={0.92} roughness={0.16} />
      </mesh>
      <mesh position={[0.98, 0, 0.27]}>
        <cylinderGeometry args={[0.075, 0.075, 0.04, 24]} />
        <meshStandardMaterial color="#fef08a" metalness={0.95} roughness={0.12} />
      </mesh>

      {/* Fanned stylized currency notes peeking out the top */}
      <mesh castShadow position={[-0.2, 0.62, -0.06]} rotation={[0, 0, 0.08]}>
        <boxGeometry args={[1.35, 0.48, 0.04]} />
        <meshStandardMaterial color="#2563eb" roughness={0.35} metalness={0.15} />
      </mesh>
      <mesh castShadow position={[0.08, 0.68, 0.02]} rotation={[0, 0, -0.05]}>
        <boxGeometry args={[1.35, 0.48, 0.04]} />
        <meshStandardMaterial color="#d4af37" roughness={0.28} metalness={0.45} />
      </mesh>

      {/* Embossed 3D ₹ Rupee Crest on wallet front */}
      <RupeeFigure3D
        position={[0, -0.02, 0.24]}
        scale={0.44}
        withRing={true}
        color="#f5c451"
        ringColor="#d4af37"
      />

      {/* Side stacked rupee coin tower */}
      <RupeeStackTower position={[1.42, -0.5, 0.18]} count={coinStackCount} scale={0.78} />

      {/* Floating spinning rupee coin above */}
      <group ref={coinRef} position={[-1.25, 0.88, 0.2]}>
        <RupeeCoinMesh scale={0.78} />
      </group>
    </group>
  );
}

export default function WalletVaultCanvas({
  dpr,
  paused,
  isSoftware,
  onWebGLUnavailable,
  spentCount,
}: {
  dpr: [number, number];
  paused: boolean;
  isSoftware: boolean;
  onWebGLUnavailable: () => void;
  spentCount: number;
}) {
  return (
    <Canvas
      shadows={!isSoftware ? 'percentage' : false}
      dpr={dpr}
      frameloop={paused || isSoftware ? 'demand' : 'always'}
      camera={{ position: [0, 0.9, 4.1], fov: 40 }}
      gl={(defaults) => createSafeRenderer(defaults, isSoftware, onWebGLUnavailable)}
    >
      <SoftwareFramePacer paused={paused} isSoftware={isSoftware} />
      <StudioLighting isSoftware={isSoftware} />
      <WalletVaultModel paused={paused} spentCount={spentCount} />
      <ContactShadows
        position={[0, -0.85, 0]}
        opacity={0.42}
        scale={7}
        blur={2.4}
        far={3}
        frames={1}
        resolution={isSoftware ? 128 : 256}
        smooth={!isSoftware}
      />
    </Canvas>
  );
}
