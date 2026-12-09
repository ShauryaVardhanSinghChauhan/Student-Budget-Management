import { useMemo } from 'react';
import * as THREE from 'three';

let sharedRupeeFaceTexture: THREE.CanvasTexture | null = null;

function getRupeeFaceTexture(): THREE.CanvasTexture {
  if (sharedRupeeFaceTexture) {
    return sharedRupeeFaceTexture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.65, '#eab308');
    grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Outer embossed ring
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 96, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp ₹ glyph
    ctx.fillStyle = '#78350f';
    ctx.font = 'bold 124px "Outfit", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('₹', 128, 134);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  sharedRupeeFaceTexture = tex;
  return tex;
}

export function RupeeCoinMesh({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}) {
  const faceTexture = useMemo(() => getRupeeFaceTexture(), []);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Coin core body */}
      <mesh castShadow receiveShadow rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.38, 0.38, 0.075, 28]} />
        <meshStandardMaterial
          color="#f59e0b"
          metalness={0.88}
          roughness={0.2}
        />
      </mesh>
      {/* Front & Back embossed faces */}
      <mesh position={[0, 0, 0.039]}>
        <circleGeometry args={[0.35, 28]} />
        <meshStandardMaterial
          map={faceTexture}
          metalness={0.82}
          roughness={0.24}
        />
      </mesh>
      <mesh position={[0, 0, -0.039]} rotation={[0, Math.PI, 0]}>
        <circleGeometry args={[0.35, 28]} />
        <meshStandardMaterial
          map={faceTexture}
          metalness={0.82}
          roughness={0.24}
        />
      </mesh>
      {/* Milled raised rim */}
      <mesh castShadow>
        <torusGeometry args={[0.37, 0.025, 10, 28]} />
        <meshStandardMaterial
          color="#fbbf24"
          metalness={0.92}
          roughness={0.16}
        />
      </mesh>
    </group>
  );
}
