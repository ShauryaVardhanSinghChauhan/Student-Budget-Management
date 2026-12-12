import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RupeeCoinMesh } from './RupeeCoinMesh';
import { useSceneTimer } from './webglConfig';

/**
 * Builds a clean, beveled 3D extruded ₹ (Indian Rupee) emblem centered at origin.
 */
let cachedRupeeParts: {
  topGeo: THREE.ExtrudeGeometry;
  midGeo: THREE.ExtrudeGeometry;
  stemGeo: THREE.ExtrudeGeometry;
} | null = null;

function getRupeeExtrudeParts() {
  if (cachedRupeeParts) return cachedRupeeParts;
  // Top horizontal bar
  const topBar = new THREE.Shape();
  topBar.moveTo(-0.34, 0.36);
  topBar.lineTo(0.36, 0.36);
  topBar.lineTo(0.32, 0.48);
  topBar.lineTo(-0.34, 0.48);
  topBar.closePath();

  // Middle horizontal bar
  const midBar = new THREE.Shape();
  midBar.moveTo(-0.34, 0.14);
  midBar.lineTo(0.32, 0.14);
  midBar.lineTo(0.28, 0.25);
  midBar.lineTo(-0.34, 0.25);
  midBar.closePath();

  // Curved neck + diagonal leg of ₹
  const stem = new THREE.Shape();
  stem.moveTo(-0.12, 0.38);
  stem.lineTo(0.02, 0.38);
  stem.quadraticCurveTo(0.24, 0.36, 0.24, 0.14);
  stem.quadraticCurveTo(0.24, -0.06, -0.06, -0.1);
  stem.lineTo(0.28, -0.48);
  stem.lineTo(0.1, -0.48);
  stem.lineTo(-0.28, -0.08);
  stem.lineTo(-0.28, 0.02);
  stem.lineTo(-0.08, 0.02);
  stem.quadraticCurveTo(0.1, 0.03, 0.1, 0.14);
  stem.quadraticCurveTo(0.1, 0.27, -0.12, 0.27);
  stem.closePath();

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: 0.11,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.02,
    bevelThickness: 0.02,
  };

  cachedRupeeParts = {
    topGeo: new THREE.ExtrudeGeometry(topBar, extrudeSettings),
    midGeo: new THREE.ExtrudeGeometry(midBar, extrudeSettings),
    stemGeo: new THREE.ExtrudeGeometry(stem, extrudeSettings),
  };
  return cachedRupeeParts;
}

export function RupeeFigure3D({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  spin = false,
  paused = false,
  withRing = true,
  color = '#f5c451',
  ringColor = '#d4af37',
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  spin?: boolean;
  paused?: boolean;
  withRing?: boolean;
  color?: string;
  ringColor?: string;
}) {
  const ref = useRef<THREE.Group>(null);
  const { topGeo, midGeo, stemGeo } = useMemo(() => getRupeeExtrudeParts(), []);
  const timer = useSceneTimer(paused || !spin);

  useFrame(() => {
    if (!spin || paused || !ref.current) return;
    timer.update();
    const t = timer.getElapsed();
    ref.current.rotation.y = rotation[1] + t * 0.7;
    ref.current.position.y = position[1] + Math.sin(t * 1.8) * 0.06;
  });

  return (
    <group ref={ref} position={position} rotation={rotation} scale={scale}>
      <group position={[0, 0, -0.055]}>
        <mesh geometry={topGeo} castShadow receiveShadow>
          <meshStandardMaterial color={color} metalness={0.9} roughness={0.18} />
        </mesh>
        <mesh geometry={midGeo} castShadow receiveShadow>
          <meshStandardMaterial color={color} metalness={0.9} roughness={0.18} />
        </mesh>
        <mesh geometry={stemGeo} castShadow receiveShadow>
          <meshStandardMaterial color={color} metalness={0.9} roughness={0.18} />
        </mesh>
      </group>

      {withRing && (
        <mesh castShadow>
          <torusGeometry args={[0.66, 0.048, 16, 48]} />
          <meshStandardMaterial color={ringColor} metalness={0.94} roughness={0.15} />
        </mesh>
      )}
    </group>
  );
}

export function RupeeStackTower({
  position = [0, 0, 0],
  count = 5,
  scale = 0.72,
}: {
  position?: [number, number, number];
  count?: number;
  scale?: number;
}) {
  return (
    <group position={position}>
      {Array.from({ length: count }).map((_, i) => (
        <RupeeCoinMesh
          key={i}
          position={[((i % 2) - 0.5) * 0.025, i * 0.085, ((i % 3) - 1) * 0.015]}
          rotation={[Math.PI / 2, 0, i * 0.35]}
          scale={scale}
        />
      ))}
    </group>
  );
}
