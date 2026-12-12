import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

let consoleFilterInstalled = false;

/**
 * Installs a narrow Three.js console handler so upstream @react-three/fiber v9's
 * internal `new THREE.Clock()` deprecation warning does not spam the console,
 * while all app scene timing uses `THREE.Timer` via `useSceneTimer()`.
 */
function installThreeConsoleFilter(): void {
  if (consoleFilterInstalled || typeof window === 'undefined') return;
  consoleFilterInstalled = true;
  if (typeof THREE.setConsoleFunction !== 'function') return;

  const previousHandler =
    typeof THREE.getConsoleFunction === 'function' ? THREE.getConsoleFunction() : null;

  THREE.setConsoleFunction((type, message, ...params) => {
    if (
      type === 'warn' &&
      typeof message === 'string' &&
      message.includes('THREE.Clock: This module has been deprecated')
    ) {
      return;
    }
    if (previousHandler) {
      previousHandler(type, message, ...params);
    } else {
      console[type](message, ...params);
    }
  });
}

installThreeConsoleFilter();

export interface WebGLProbeResult {
  supported: boolean;
  isSoftware: boolean;
}

let cachedProbe: WebGLProbeResult | null = null;
let webglUnavailable = false;
const listeners = new Set<() => void>();

export function isWebGLUnavailable(): boolean {
  return webglUnavailable;
}

export function markWebGLUnavailable(): void {
  if (webglUnavailable) return;
  webglUnavailable = true;
  cachedProbe = { supported: false, isSoftware: false };
  listeners.forEach((cb) => cb());
}

export function subscribeWebGLUnavailable(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/**
 * Probes WebGL support once without calling WEBGL_lose_context.loseContext(),
 * avoiding Chrome's "Web page caused context loss and was blocked" threshold.
 */
export function probeWebGL(): WebGLProbeResult {
  if (webglUnavailable) {
    return { supported: false, isSoftware: false };
  }
  if (cachedProbe) {
    return cachedProbe;
  }
  if (typeof document === 'undefined') {
    cachedProbe = { supported: false, isSoftware: false };
    return cachedProbe;
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;

    const attrs: WebGLContextAttributes = {
      alpha: true,
      antialias: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    };

    const gl =
      (canvas.getContext('webgl2', attrs) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null);

    if (!gl) {
      webglUnavailable = true;
      cachedProbe = { supported: false, isSoftware: false };
      return cachedProbe;
    }

    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = String(
      ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    );
    const isSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);

    cachedProbe = { supported: true, isSoftware };
    return cachedProbe;
  } catch {
    webglUnavailable = true;
    cachedProbe = { supported: false, isSoftware: false };
    return cachedProbe;
  }
}

/**
 * Safe WebGLRenderer factory for React Three Fiber <Canvas gl={...}>.
 * Checks context acquisition before instantiating Three's WebGLRenderer,
 * disables R3F's forced loseContext() on unmount so route changes never trip
 * Chrome's context-loss blocker, and listens for real context loss events.
 */
export function createSafeRenderer(
  defaults: { canvas: unknown },
  isSoftware: boolean,
  onUnavailable: () => void,
): THREE.WebGLRenderer {
  const canvas = defaults.canvas as HTMLCanvasElement;

  if (webglUnavailable) {
    onUnavailable();
    throw new Error('WebGL context unavailable');
  }

  const handleLoss = (event: Event) => {
    event.preventDefault();
    markWebGLUnavailable();
    onUnavailable();
  };

  if ('addEventListener' in canvas) {
    canvas.addEventListener('webglcontextlost', handleLoss, false);
    canvas.addEventListener('webglcontextcreationerror', handleLoss, false);
  }

  const attrs: WebGLContextAttributes = {
    alpha: true,
    antialias: !isSoftware,
    powerPreference: isSoftware ? 'default' : 'high-performance',
    failIfMajorPerformanceCaveat: false,
  };

  let context =
    (canvas.getContext('webgl2', attrs) as WebGL2RenderingContext | null) ||
    (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null);

  if (!context && attrs.antialias) {
    const fallbackAttrs: WebGLContextAttributes = { ...attrs, antialias: false };
    context =
      (canvas.getContext('webgl2', fallbackAttrs) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', fallbackAttrs) as WebGLRenderingContext | null);
  }

  if (!context) {
    markWebGLUnavailable();
    onUnavailable();
    throw new Error('WebGL context could not be created');
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: !isSoftware,
    powerPreference: isSoftware ? 'default' : 'high-performance',
  });

  installThreeConsoleFilter();
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !isSoftware;
  if (!isSoftware) {
    renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  // Prevent R3F unmount from calling WEBGL_lose_context.loseContext(),
  // which causes Chrome to block WebGL after repeated route switches.
  renderer.forceContextLoss = () => {};

  const originalDispose = renderer.dispose.bind(renderer);
  renderer.dispose = () => {
    if ('removeEventListener' in canvas) {
      canvas.removeEventListener('webglcontextlost', handleLoss, false);
      canvas.removeEventListener('webglcontextcreationerror', handleLoss, false);
    }
    originalDispose();
    // Shrink backing store immediately so detached canvases release VRAM cleanly
    canvas.width = 1;
    canvas.height = 1;
  };

  return renderer;
}

/**
 * Paces frame invalidation on Software WebGL (e.g., SwiftShader) when
 * frameloop="demand" is active so 3D scenes animate without starving the GPU.
 */
export function SoftwareFramePacer({
  paused,
  isSoftware,
}: {
  paused: boolean;
  isSoftware: boolean;
}) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    invalidate();
    if (!isSoftware || paused) return;

    let timerId = 0;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      invalidate();
      timerId = window.setTimeout(tick, 120);
    };

    timerId = window.setTimeout(tick, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [invalidate, isSoftware, paused]);

  return null;
}

/**
 * Replacement for deprecated THREE.Clock using THREE.Timer with automatic
 * Page Visibility handling and cleanup.
 */
export function useSceneTimer(paused = false): THREE.Timer {
  const timer = useMemo(() => new THREE.Timer(), []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      timer.connect(document);
    }
    return () => {
      timer.dispose();
    };
  }, [timer]);

  useEffect(() => {
    if (!paused) {
      timer.reset();
    }
  }, [paused, timer]);

  return timer;
}
