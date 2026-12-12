import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { StudioLighting } from './StudioLighting';
import { RupeeCoinMesh } from './RupeeCoinMesh';
import { RupeeFigure3D } from './RupeeFigure3D';
import { SoftwareFramePacer, createSafeRenderer, useSceneTimer } from './webglConfig';

function CoinFlowSceneGroup({
  previousRatio,
  totalRatio,
  paused,
}: {
  previousRatio: number; // height factor for left pile
  totalRatio: number; // height factor for right pile
  paused: boolean;
}) {
  const flyingRef = useRef<THREE.Group>(null);
  const sceneRef = useRef<THREE.Group>(null);
  const timer = useSceneTimer(paused);

  const leftCount = Math.max(1, Math.min(8, Math.round(previousRatio * 6)));
  const rightCount = Math.max(2, Math.min(10, Math.round(totalRatio * 8)));

  useFrame((state, delta) => {
    if (paused) return;
    timer.update();
    const dt = Math.min(delta, 0.1);
    const t = timer.getElapsed();
    if (sceneRef.current) {
      sceneRef.current.rotation.y = THREE.MathUtils.damp(
        sceneRef.current.rotation.y,
        state.pointer.x * 0.2,
        4,
        dt,
      );
    }
    if (flyingRef.current) {
      flyingRef.current.children.forEach((coin, idx) => {
        const phase = (t * 0.55 + idx * 0.25) % 1;
        const x = THREE.MathUtils.lerp(-1.35, 1.35, phase);
        const arcY = Math.sin(phase * Math.PI) * 1.15 - 0.15;
        coin.position.set(x, arcY, Math.sin(phase * Math.PI * 2) * 0.12);
        coin.rotation.y = t * 2.4 + idx;
        coin.rotation.z = (phase - 0.5) * -0.5;
      });
    }
  });

  return (
    <group ref={sceneRef} position={[0, -0.25, 0]}>
      {/* Left pedestal: Previous Remaining */}
      <mesh receiveShadow position={[-1.4, -0.78, 0]}>
        <cylinderGeometry args={[0.72, 0.78, 0.14, 32]} />
        <meshStandardMaterial color="#1e2430" roughness={0.42} metalness={0.35} />
      </mesh>
      {Array.from({ length: leftCount }).map((_, i) => (
        <RupeeCoinMesh
          key={`l-${i}`}
          position={[-1.4, -0.64 + i * 0.11, 0]}
          rotation={[Math.PI / 2, 0, i * 0.25]}
          scale={0.85}
        />
      ))}

      {/* Central spinning 3D ₹ Rupee Emblem above transfer bridge */}
      <RupeeFigure3D
        position={[0, 0.18, -0.15]}
        scale={0.56}
        spin={true}
        paused={paused}
        withRing={true}
      />

      {/* Right pedestal: Next Month Total Planned */}
      <mesh receiveShadow position={[1.4, -0.78, 0]}>
        <cylinderGeometry args={[0.82, 0.88, 0.14, 32]} />
        <meshStandardMaterial color="#1d4ed8" roughness={0.3} metalness={0.38} />
      </mesh>
      <mesh position={[1.4, -0.71, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.83, 0.025, 12, 36]} />
        <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.18} />
      </mesh>
      {Array.from({ length: rightCount }).map((_, i) => (
        <RupeeCoinMesh
          key={`r-${i}`}
          position={[1.4, -0.64 + i * 0.11, 0]}
          rotation={[Math.PI / 2, 0, -i * 0.2]}
          scale={0.9}
        />
      ))}

      {/* Flowing coins arcing left -> right */}
      <group ref={flyingRef}>
        {[0, 1, 2, 3].map((i) => (
          <RupeeCoinMesh key={`flow-${i}`} scale={0.62} />
        ))}
      </group>
    </group>
  );
}

export default function RolloverFlowCanvas({
  dpr,
  paused,
  isSoftware,
  onWebGLUnavailable,
  previousRatio,
  totalRatio,
}: {
  dpr: [number, number];
  paused: boolean;
  isSoftware: boolean;
  onWebGLUnavailable: () => void;
  previousRatio: number;
  totalRatio: number;
}) {
  return (
    <Canvas
      shadows={!isSoftware ? 'percentage' : false}
      dpr={dpr}
      frameloop={paused || isSoftware ? 'demand' : 'always'}
      camera={{ position: [0, 0.9, 4.3], fov: 40 }}
      gl={(defaults) => createSafeRenderer(defaults, isSoftware, onWebGLUnavailable)}
    >
      <SoftwareFramePacer paused={paused} isSoftware={isSoftware} />
      <StudioLighting isSoftware={isSoftware} />
      <CoinFlowSceneGroup
        previousRatio={previousRatio}
        totalRatio={totalRatio}
        paused={paused}
      />
      <ContactShadows
        position={[0, -1.1, 0]}
        opacity={0.35}
        scale={7.5}
        blur={2.4}
        far={3}
        frames={1}
        resolution={isSoftware ? 128 : 256}
        smooth={!isSoftware}
      />
    </Canvas>
  );
}
