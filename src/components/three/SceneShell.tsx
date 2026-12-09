import React, { Component, ReactNode, Suspense, useCallback, useEffect, useState } from 'react';
import { Box, Eye } from 'lucide-react';
import {
  isWebGLUnavailable,
  markWebGLUnavailable,
  probeWebGL,
  subscribeWebGLUnavailable,
} from './webglConfig';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function useDocumentVisible(): boolean {
  const [visible, setVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden',
  );

  useEffect(() => {
    const onVisibility = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  return visible;
}

interface ErrorBoundaryProps {
  fallback: ReactNode;
  onError?: () => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    markWebGLUnavailable();
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export interface SceneRenderOpts {
  dpr: [number, number];
  paused: boolean;
  isSoftware: boolean;
  onWebGLUnavailable: () => void;
}

interface SceneShellProps {
  title: string;
  description: string;
  heightClass?: string;
  fallback2D: ReactNode;
  children: (opts: SceneRenderOpts) => ReactNode;
}

export function SceneShell({
  title,
  description,
  heightClass = 'h-72 sm:h-80',
  fallback2D,
  children,
}: SceneShellProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const isTabVisible = useDocumentVisible();
  const [force2D, setForce2D] = useState(false);
  const [webgl, setWebgl] = useState<{ checked: boolean; supported: boolean; isSoftware: boolean }>(
    () => {
      if (isWebGLUnavailable()) {
        return { checked: true, supported: false, isSoftware: false };
      }
      return { checked: false, supported: false, isSoftware: false };
    },
  );

  useEffect(() => {
    const res = probeWebGL();
    setWebgl({ checked: true, supported: res.supported, isSoftware: res.isSoftware });

    return subscribeWebGLUnavailable(() => {
      setWebgl({ checked: true, supported: false, isSoftware: false });
    });
  }, []);

  const handleWebGLUnavailable = useCallback(() => {
    markWebGLUnavailable();
    setWebgl({ checked: true, supported: false, isSoftware: false });
  }, []);

  const showFallback = prefersReducedMotion || force2D || (webgl.checked && !webgl.supported);
  const dpr: [number, number] = webgl.isSoftware ? [1, 1] : [1, 2];

  return (
    <figure
      className="relative rounded-2xl border border-[#E6DEC8] dark:border-red-500/25 bg-gradient-to-b from-[#FFFDF8] to-[#FAF5E9] dark:from-[#09090B] dark:to-black shadow-sm dark:shadow-[0_10px_30px_rgba(0,0,0,0.75)] overflow-hidden"
      aria-label={title}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#E6DEC8] dark:border-red-500/20 bg-[#FFFDF8]/90 dark:bg-black/90">
        <div className="flex items-center gap-2 min-w-0">
          <Box className="w-4 h-4 text-zinc-700 dark:text-red-400 shrink-0" aria-hidden="true" />
          <figcaption className="text-xs font-semibold text-stone-800 dark:text-red-100/90 truncate">
            {title}
          </figcaption>
        </div>
        {webgl.supported && !prefersReducedMotion && (
          <button
            type="button"
            onClick={() => setForce2D((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-800 dark:text-red-300 hover:text-zinc-950 dark:hover:text-red-200 px-2.5 py-1 rounded-md bg-zinc-200/80 dark:bg-red-950/60 hover:bg-zinc-300/80 dark:hover:bg-red-900/70 transition-colors whitespace-nowrap shrink-0"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            {force2D ? 'Show 3D view' : 'Show 2D view'}
          </button>
        )}
      </div>

      <div className={`relative w-full ${heightClass}`}>
        {!webgl.checked ? (
          <div className="w-full h-full bg-[#F5EFE0] dark:bg-black flex items-center justify-center">
            <span className="text-xs text-stone-600 dark:text-red-300/70">Preparing 3D view...</span>
          </div>
        ) : showFallback ? (
          <div className="w-full h-full p-4 flex items-center justify-center">{fallback2D}</div>
        ) : (
          <CanvasErrorBoundary
            onError={handleWebGLUnavailable}
            fallback={<div className="w-full h-full p-4 flex items-center justify-center">{fallback2D}</div>}
          >
            <Suspense
              fallback={
                <div className="w-full h-full bg-[#F5EFE0] dark:bg-black flex items-center justify-center">
                  <span className="text-xs text-stone-600 dark:text-red-300/70">Loading 3D scene...</span>
                </div>
              }
            >
              {children({
                dpr,
                paused: !isTabVisible,
                isSoftware: webgl.isSoftware,
                onWebGLUnavailable: handleWebGLUnavailable,
              })}
            </Suspense>
          </CanvasErrorBoundary>
        )}
      </div>

      <p className="sr-only">{description}</p>
    </figure>
  );
}
