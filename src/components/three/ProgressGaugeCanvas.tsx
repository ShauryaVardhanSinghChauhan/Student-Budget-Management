import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { StudioLighting } from './StudioLighting';
import { RupeeFigure3D } from './RupeeFigure3D';
import { SoftwareFramePacer, createSafeRenderer, useSceneTimer } from './webglConfig';

function GaugeModel({
  spentRatio,
  paused,
}: {
  spentRatio: number; // 0 to 1+
  paused: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const animatedRatio = useRef(0);
  const timer = useSceneTimer(paused);

  const clampedTarget = Math.max(0.02, Math.min(1, spentRatio));
  const spentColor =
    spentRatio > 1 ? '#dc2626' : spentRatio >= 0.7 ? '#d97706' : '#2563eb';

  // Build ring geometry dynamically only when spentRatio settles or use scale/arcs
  const spentArcAngle = Math.max(0.08, Math.min(Math.PI * 2 - 0.05, clampedTarget * Math.PI * 2));
  const remArcAngle = Math.max(0.04, Math.PI * 2 - spentArcAngle - 0.08);

  const spentGeo = useMemo(
    () => new THREE.TorusGeometry(1.1, 0.24, 24, 56, spentArcAngle),
    [spentArcAngle],
  );
  const remGeo = useMemo(
    () => new THREE.TorusGeometry(1.1, 0.2, 20, 48, remArcAngle),
    [remArcAngle],
  );

  useEffect(() => {
    return () => {
      spentGeo.dispose();
    };
  }, [spentGeo]);

  useEffect(() => {
    return () => {
      remGeo.dispose();
    };
  }, [remGeo]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    if (!paused) {
      timer.update();
      const dt = Math.min(delta, 0.1);
      const t = timer.getElapsed();
      animatedRatio.current = THREE.MathUtils.damp(animatedRatio.current, clampedTarget, 6, dt);
      groupRef.current.rotation.y = THREE.MathUtils.damp(
        groupRef.current.rotation.y,
        Math.sin(t * 0.5) * 0.25 + state.pointer.x * 0.3,
        4,
        dt,
      );
      groupRef.current.rotation.x = THREE.MathUtils.damp(
        groupRef.current.rotation.x,
        -0.45 + state.pointer.y * 0.15,
        4,
        dt,
      );
    }
  });

  return (
    <group ref={groupRef} position={[0, 0.1, 0]} rotation={[-0.45, 0, 0]}>
      {/* Spent arc */}
      <mesh geometry={spentGeo} castShadow receiveShadow rotation={[0, 0, Math.PI / 2]}>
        <meshStandardMaterial color={spentColor} roughness={0.22} metalness={0.25} />
      </mesh>

      {/* Remaining arc */}
      {spentRatio < 0.99 && (
        <mesh
          geometry={remGeo}
          castShadow
          receiveShadow
          rotation={[0, 0, Math.PI / 2 + spentArcAngle + 0.04]}
        >
          <meshStandardMaterial color="#16a34a" roughness={0.35} metalness={0.15} />
        </mesh>
      )}

      {/* Metallic inner core dial with gold bezel + 3D ₹ emblem */}
      <mesh receiveShadow rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.72, 0.72, 0.18, 36]} />
        <meshStandardMaterial color="#181a22" roughness={0.35} metalness={0.65} />
      </mesh>
      <mesh position={[0, 0, 0.08]}>
        <torusGeometry args={[0.68, 0.032, 16, 40]} />
        <meshStandardMaterial color="#d4af37" metalness={0.92} roughness={0.16} />
      </mesh>
      <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.58, 0.58, 0.04, 32]} />
        <meshStandardMaterial color="#1e2433" roughness={0.28} metalness={0.25} />
      </mesh>
      <RupeeFigure3D
        position={[0, 0, 0.17]}
        scale={0.48}
        withRing={false}
        color="#f5c451"
      />
    </group>
  );
}

export default function ProgressGaugeCanvas({
  dpr,
  paused,
  isSoftware,
  onWebGLUnavailable,
  spentRatio,
}: {
  dpr: [number, number];
  paused: boolean;
  isSoftware: boolean;
  onWebGLUnavailable: () => void;
  spentRatio: number;
}) {
  return (
    <Canvas
      shadows={!isSoftware ? 'percentage' : false}
      dpr={dpr}
      frameloop={paused || isSoftware ? 'demand' : 'always'}
      camera={{ position: [0, 0.8, 3.6], fov: 40 }}
      gl={(defaults) => createSafeRenderer(defaults, isSoftware, onWebGLUnavailable)}
    >
      <SoftwareFramePacer paused={paused} isSoftware={isSoftware} />
      <StudioLighting tintAlert={spentRatio > 1} isSoftware={isSoftware} />
      <GaugeModel spentRatio={spentRatio} paused={paused} />
      <ContactShadows
        position={[0, -1.25, 0]}
        opacity={0.35}
        scale={6}
        blur={2.4}
        far={3}
        frames={1}
        resolution={isSoftware ? 128 : 256}
        smooth={!isSoftware}
      />
    </Canvas>
  );
}
