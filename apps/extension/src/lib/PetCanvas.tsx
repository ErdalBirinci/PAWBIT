import { memo, useEffect, useRef } from 'react';
import { renderPet, type PetAnimation, type Stage } from '@pawbit/engine';

const reduceQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

export interface PetCanvasProps {
  characterId: string;
  stage: Stage;
  branchId?: string | null;
  equipped?: string[];
  animation?: PetAnimation;
  sleeping?: boolean;
  size?: number;
  particles?: boolean;
  title?: string;
}

/** Animated pixel pet rendered from the shared PAWBIT engine onto a canvas. */
export const PetCanvas = memo(function PetCanvas({ characterId, stage, branchId, equipped, animation = 'idle', sleeping = false, size = 128, particles = true, title }: PetCanvasProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const equippedKey = (equipped || []).join(',');

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduced = !!reduceQuery?.matches;
    let raf = 0;
    let last = -1000;
    const start = performance.now();
    const draw = (now: number) => {
      if (now - last >= 60) {
        last = now;
        try {
          renderPet(canvas, {
            characterId,
            stage,
            branchId: branchId || null,
            animation,
            sleeping,
            equipped: equippedKey ? equippedKey.split(',') : [],
            particles,
            reducedMotion: reduced,
            size,
            time: reduced ? 0 : now - start,
          });
        } catch {
          /* engine falls back to a default sprite */
        }
      }
      if (!reduced) raf = requestAnimationFrame(draw);
    };
    if (reduced) {
      draw(start);
    } else {
      raf = requestAnimationFrame(draw);
    }
    return () => cancelAnimationFrame(raf);
  }, [characterId, stage, branchId, equippedKey, animation, sleeping, particles, size]);

  return <canvas ref={ref} className="pixel" role="img" aria-label={title || `${characterId} companion`} style={{ width: size, height: size }} />;
});
