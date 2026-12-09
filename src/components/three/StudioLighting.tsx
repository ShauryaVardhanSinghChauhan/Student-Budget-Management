import { Environment, Lightformer } from '@react-three/drei';

/**
 * Procedural studio lighting + procedural RoomEnvironment Lightformers.
 * Zero external HDR network requests (zero 404 risk).
 */
export function StudioLighting({
  tintAlert = false,
  isSoftware = false,
}: {
  tintAlert?: boolean;
  isSoftware?: boolean;
}) {
  return (
    <>
      <hemisphereLight args={['#eff6ff', '#16181f', 0.72]} />
      <directionalLight
        position={[5, 8, 5]}
        intensity={tintAlert ? 1.4 : 1.75}
        color={tintAlert ? '#fecaca' : '#fef3c7'}
        castShadow={!isSoftware}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-5, 3, -4]} intensity={0.85} color="#93c5fd" />
      <pointLight position={[0, 4, 3]} intensity={0.5} color="#ffffff" />

      <Environment frames={1} resolution={isSoftware ? 32 : 64}>
        <group rotation={[-Math.PI / 3, 0, 1]}>
          <Lightformer
            form="rect"
            intensity={2.5}
            color="#fef3c7"
            position={[0, 5, -5]}
            scale={[10, 4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.7}
            color="#dbeafe"
            position={[-6, 2, 2]}
            scale={[6, 4, 1]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.3}
            color="#ffffff"
            position={[6, 2, 2]}
            scale={[6, 4, 1]}
            rotation={[0, -Math.PI / 2, 0]}
          />
          <Lightformer
            form="ring"
            intensity={1.1}
            color="#f5c451"
            position={[0, -4, 0]}
            scale={[8, 8, 1]}
            rotation={[Math.PI / 2, 0, 0]}
          />
        </group>
      </Environment>
    </>
  );
}
