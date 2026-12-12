import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { StudioLighting } from './StudioLighting';
import { RupeeCoinMesh } from './RupeeCoinMesh';
import { RupeeFigure3D, RupeeStackTower } from './RupeeFigure3D';
import { SoftwareFramePacer, createSafeRenderer, useSceneTimer } from './webglConfig';

function PiggyBankModel({ paused }: { paused: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const coinsRef = useRef<THREE.Group>(null);
  const timer = useSceneTimer(paused);

  // Curly tail curve
  const tailGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const angle = t * Math.PI * 3.2;
      const r = 0.1 + t * 0.08;
      pts.push(
        new THREE.Vector3(
          -1.08 - t * 0.28,
          0.16 + Math.sin(angle) * r,
          Math.cos(angle) * r,
        ),
      );
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 24, 0.045, 10, false);
  }, []);

  useEffect(() => {
    return () => {
      tailGeo.dispose();
    };
  }, [tailGeo]);

  useFrame((state, delta) => {
    if (paused) return;
    timer.update();
    const dt = Math.min(delta, 0.1);
    const t = timer.getElapsed();
    if (groupRef.current) {
      // Gentle idle rotation + subtle mouse reaction
      const targetRotY = -0.35 + t * 0.25 + state.pointer.x * 0.35;
      const targetRotX = state.pointer.y * -0.15;
      groupRef.current.rotation.y = THREE.MathUtils.damp(
        groupRef.current.rotation.y,
        targetRotY,
        4,
        dt,
      );
      groupRef.current.rotation.x = THREE.MathUtils.damp(
        groupRef.current.rotation.x,
        targetRotX,
        4,
        dt,
      );
      groupRef.current.position.y = Math.sin(t * 1.4) * 0.05;
    }
    if (coinsRef.current) {
      coinsRef.current.rotation.y = t * 0.45;
      coinsRef.current.children.forEach((child, idx) => {
        child.position.y = 0.65 + Math.sin(t * 2.1 + idx * 1.3) * 0.16;
        child.rotation.y = t * (1.1 + idx * 0.15);
      });
    }
  });

  const ceramicPink = '#f472b6';
  const snoutPink = '#fb7185';
  const darkDetail = '#1e293b';

  return (
    <>
      <group ref={groupRef} position={[0, 0.1, 0]}>
        {/* 1. Main torso (glossy ceramic) */}
        <mesh castShadow receiveShadow scale={[1.28, 0.95, 0.95]}>
          <sphereGeometry args={[0.92, 36, 28]} />
          <meshPhysicalMaterial
            color={ceramicPink}
            roughness={0.18}
            metalness={0.04}
            clearcoat={0.9}
            clearcoatRoughness={0.1}
          />
        </mesh>

        {/* 2. Snout cylinder + rim */}
        <mesh
          castShadow
          receiveShadow
          position={[1.15, -0.05, 0]}
          rotation={[0, 0, -Math.PI / 2]}
        >
          <cylinderGeometry args={[0.32, 0.36, 0.26, 28]} />
          <meshPhysicalMaterial
            color={snoutPink}
            roughness={0.22}
            metalness={0.04}
            clearcoat={0.85}
          />
        </mesh>
        {/* Nostrils */}
        <mesh position={[1.28, 0.02, 0.11]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 0.03, 16]} />
          <meshStandardMaterial color={darkDetail} roughness={0.6} />
        </mesh>
        <mesh position={[1.28, 0.02, -0.11]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 0.03, 16]} />
          <meshStandardMaterial color={darkDetail} roughness={0.6} />
        </mesh>

        {/* 3. Glossy eyes */}
        <mesh position={[0.88, 0.28, 0.42]}>
          <sphereGeometry args={[0.085, 16, 16]} />
          <meshStandardMaterial color={darkDetail} roughness={0.12} metalness={0.2} />
        </mesh>
        <mesh position={[0.88, 0.28, -0.42]}>
          <sphereGeometry args={[0.085, 16, 16]} />
          <meshStandardMaterial color={darkDetail} roughness={0.12} metalness={0.2} />
        </mesh>

        {/* 4. Perked ears */}
        <mesh
          castShadow
          position={[0.58, 0.78, 0.42]}
          rotation={[0.35, 0, -0.25]}
        >
          <coneGeometry args={[0.2, 0.38, 20]} />
          <meshPhysicalMaterial color={ceramicPink} roughness={0.22} clearcoat={0.8} />
        </mesh>
        <mesh
          castShadow
          position={[0.58, 0.78, -0.42]}
          rotation={[-0.35, 0, -0.25]}
        >
          <coneGeometry args={[0.2, 0.38, 20]} />
          <meshPhysicalMaterial color={ceramicPink} roughness={0.22} clearcoat={0.8} />
        </mesh>

        {/* 5. Four grounded stubby legs */}
        {[
          [0.52, -0.78, 0.44],
          [0.52, -0.78, -0.44],
          [-0.52, -0.78, 0.44],
          [-0.52, -0.78, -0.44],
        ].map(([x, y, z], i) => (
          <mesh key={i} castShadow receiveShadow position={[x, y, z]}>
            <cylinderGeometry args={[0.17, 0.14, 0.48, 20]} />
            <meshPhysicalMaterial color={ceramicPink} roughness={0.24} clearcoat={0.75} />
          </mesh>
        ))}

        {/* 6. Curly tail */}
        <mesh geometry={tailGeo} castShadow>
          <meshPhysicalMaterial color={snoutPink} roughness={0.25} clearcoat={0.8} />
        </mesh>

        {/* 7. Metallic coin slot bezel + dark slot */}
        <mesh position={[0, 0.89, 0]} castShadow>
          <boxGeometry args={[0.54, 0.05, 0.16]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.918, 0]}>
          <boxGeometry args={[0.44, 0.02, 0.075]} />
          <meshStandardMaterial color="#0f172a" roughness={0.9} />
        </mesh>
      </group>

      {/* Sculptural 3D ₹ Rupee Monument + Coin Stacks */}
      <RupeeFigure3D
        position={[-1.95, 0.05, 0.3]}
        scale={0.62}
        spin={true}
        paused={paused}
        withRing={true}
      />
      <RupeeStackTower position={[1.85, -0.82, 0.35]} count={5} scale={0.72} />
      <RupeeStackTower position={[-1.55, -0.82, -0.65]} count={3} scale={0.65} />

      {/* Orbiting floating gold rupee coins */}
      <group ref={coinsRef}>
        <RupeeCoinMesh position={[1.75, 0.7, 0.85]} scale={0.75} />
        <RupeeCoinMesh position={[-1.65, 0.95, 0.95]} scale={0.68} />
        <RupeeCoinMesh position={[0.15, 1.55, -0.3]} scale={0.82} />
        <RupeeCoinMesh position={[-1.35, 0.4, -1.3]} scale={0.65} />
        <RupeeCoinMesh position={[1.45, 0.35, -1.2]} scale={0.7} />
      </group>
    </>
  );
}

export default function HeroPiggyCanvas({
  dpr,
  paused,
  isSoftware,
  onWebGLUnavailable,
}: {
  dpr: [number, number];
  paused: boolean;
  isSoftware: boolean;
  onWebGLUnavailable: () => void;
}) {
  return (
    <Canvas
      shadows={!isSoftware ? 'percentage' : false}
      dpr={dpr}
      frameloop={paused || isSoftware ? 'demand' : 'always'}
      camera={{ position: [0, 1.25, 4.4], fov: 40 }}
      gl={(defaults) => createSafeRenderer(defaults, isSoftware, onWebGLUnavailable)}
    >
      <SoftwareFramePacer paused={paused} isSoftware={isSoftware} />
      <StudioLighting isSoftware={isSoftware} />
      <PiggyBankModel paused={paused} />
      <ContactShadows
        position={[0, -0.95, 0]}
        opacity={0.4}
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
