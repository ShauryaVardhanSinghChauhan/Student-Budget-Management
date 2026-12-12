import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import * as THREE from 'three';
import { StudioLighting } from './StudioLighting';
import { RupeeFigure3D } from './RupeeFigure3D';
import { formatINR } from '../../lib/money';
import { SoftwareFramePacer, createSafeRenderer, useSceneTimer } from './webglConfig';

export interface StackEnvelopeItem {
  id: string;
  category: string;
  limitPaise: number;
  color: string;
}

function EnvelopeBarMesh({
  item,
  index,
  totalCount,
  maxPaise,
  isRejected,
  paused,
  hoveredId,
  onHover,
}: {
  item: StackEnvelopeItem;
  index: number;
  totalCount: number;
  maxPaise: number;
  isRejected: boolean;
  paused: boolean;
  hoveredId: string | null;
  onHover: (id: string | null) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const currentScaleY = useRef(0.3);

  const spacing = 0.88;
  const x = (index - (totalCount - 1) / 2) * spacing;
  const normalized = Math.max(0.18, Math.min(2.4, (item.limitPaise / Math.max(100, maxPaise)) * 2.2));
  const isHovered = hoveredId === item.id;
  const displayColor = isRejected ? '#dc2626' : item.color;

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    if (!paused) {
      const dt = Math.min(delta, 0.1);
      currentScaleY.current = THREE.MathUtils.damp(currentScaleY.current, normalized, 7, dt);
      groupRef.current.scale.y = currentScaleY.current;
      const targetScaleXZ = isHovered ? 1.09 : 1;
      groupRef.current.scale.x = THREE.MathUtils.damp(groupRef.current.scale.x, targetScaleXZ, 9, dt);
      groupRef.current.scale.z = THREE.MathUtils.damp(groupRef.current.scale.z, targetScaleXZ, 9, dt);
    } else {
      groupRef.current.scale.set(isHovered ? 1.09 : 1, normalized, isHovered ? 1.09 : 1);
    }
  });

  return (
    <group position={[x, -0.9, 0]}>
      <group
        ref={groupRef}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(item.id);
        }}
        onPointerOut={() => onHover(null)}
      >
        {/* Main envelope box pivoted at bottom-center */}
        <mesh castShadow receiveShadow position={[0, 0.5, 0]}>
          <boxGeometry args={[0.64, 1, 0.44]} />
          <meshStandardMaterial
            color={displayColor}
            roughness={0.32}
            metalness={0.08}
            emissive={isRejected ? '#991b1b' : isHovered ? displayColor : '#000000'}
            emissiveIntensity={isRejected ? 0.25 : isHovered ? 0.2 : 0}
          />
        </mesh>

        {/* Sleek top envelope flap trim */}
        <mesh castShadow position={[0, 1.01, 0]}>
          <boxGeometry args={[0.66, 0.04, 0.46]} />
          <meshStandardMaterial
            color={isRejected ? '#fca5a5' : '#f8fafc'}
            roughness={0.25}
            metalness={0.15}
          />
        </mesh>
      </group>

      {isHovered && (
        <Html position={[0, normalized + 0.35, 0]} center distanceFactor={6} zIndexRange={[20, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-lg bg-black/95 text-white px-2.5 py-1.5 text-xs shadow-lg border border-red-500/40">
            <div className="font-semibold">{item.category}</div>
            <div className="font-mono-num text-red-300">{formatINR(item.limitPaise)}</div>
          </div>
        </Html>
      )}
    </group>
  );
}

function EnvelopeStackSceneGroup({
  envelopes,
  allowancePaise,
  isRejected,
  paused,
}: {
  envelopes: StackEnvelopeItem[];
  allowancePaise: number;
  isRejected: boolean;
  paused: boolean;
}) {
  const stackRef = useRef<THREE.Group>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const timer = useSceneTimer(paused);

  const maxLimit = envelopes.reduce((m, e) => Math.max(m, e.limitPaise), 100000);
  const referenceMax = Math.max(maxLimit, Math.trunc(allowancePaise * 0.45), 100000);

  useFrame((state, delta) => {
    if (paused || !stackRef.current) return;
    timer.update();
    const dt = Math.min(delta, 0.1);
    const t = timer.getElapsed();
    if (isRejected) {
      // Shake horizontally when rejected
      stackRef.current.position.x = Math.sin(t * 32) * 0.09;
      stackRef.current.rotation.z = Math.sin(t * 28) * 0.025;
    } else {
      stackRef.current.position.x = THREE.MathUtils.damp(stackRef.current.position.x, 0, 10, dt);
      stackRef.current.rotation.z = THREE.MathUtils.damp(stackRef.current.rotation.z, 0, 10, dt);
      stackRef.current.rotation.y = THREE.MathUtils.damp(
        stackRef.current.rotation.y,
        state.pointer.x * 0.16,
        5,
        dt,
      );
    }
  });

  const trayWidth = Math.max(3.2, envelopes.length * 0.92 + 0.6);

  return (
    <group ref={stackRef}>
      {/* Charcoal + gold metallic base tray */}
      <mesh receiveShadow position={[0, -0.96, 0]}>
        <boxGeometry args={[trayWidth, 0.1, 1.3]} />
        <meshStandardMaterial
          color={isRejected ? '#7f1d1d' : '#1c1f27'}
          roughness={0.42}
          metalness={0.35}
        />
      </mesh>
      <mesh position={[0, -0.905, 0.655]}>
        <boxGeometry args={[trayWidth, 0.025, 0.025]} />
        <meshStandardMaterial
          color={isRejected ? '#ef4444' : '#d4af37'}
          metalness={0.9}
          roughness={0.2}
        />
      </mesh>

      {/* Sculptural 3D ₹ emblem anchored alongside tray */}
      <RupeeFigure3D
        position={[-trayWidth / 2 - 0.55, -0.15, 0.25]}
        scale={0.5}
        spin={true}
        paused={paused}
        color={isRejected ? '#ef4444' : '#f5c451'}
        ringColor={isRejected ? '#b91c1c' : '#d4af37'}
      />

      {envelopes.map((item, idx) => (
        <EnvelopeBarMesh
          key={item.id}
          item={item}
          index={idx}
          totalCount={envelopes.length}
          maxPaise={referenceMax}
          isRejected={isRejected}
          paused={paused}
          hoveredId={hoveredId}
          onHover={setHoveredId}
        />
      ))}
    </group>
  );
}

export default function EnvelopeStackCanvas({
  dpr,
  paused,
  isSoftware,
  onWebGLUnavailable,
  envelopes,
  allowancePaise,
  isRejected,
}: {
  dpr: [number, number];
  paused: boolean;
  isSoftware: boolean;
  onWebGLUnavailable: () => void;
  envelopes: StackEnvelopeItem[];
  allowancePaise: number;
  isRejected: boolean;
}) {
  const camDistance = Math.max(4.4, envelopes.length * 0.65 + 1.8);

  return (
    <Canvas
      shadows={!isSoftware ? 'percentage' : false}
      dpr={dpr}
      frameloop={paused || isSoftware ? 'demand' : 'always'}
      camera={{ position: [0, 1.3, camDistance], fov: 40 }}
      gl={(defaults) => createSafeRenderer(defaults, isSoftware, onWebGLUnavailable)}
    >
      <SoftwareFramePacer paused={paused} isSoftware={isSoftware} />
      <StudioLighting tintAlert={isRejected} isSoftware={isSoftware} />
      <EnvelopeStackSceneGroup
        envelopes={envelopes}
        allowancePaise={allowancePaise}
        isRejected={isRejected}
        paused={paused}
      />
      <ContactShadows
        position={[0, -1.02, 0]}
        opacity={0.35}
        scale={9}
        blur={2.2}
        far={3}
        frames={1}
        resolution={isSoftware ? 128 : 256}
        smooth={!isSoftware}
      />
    </Canvas>
  );
}
