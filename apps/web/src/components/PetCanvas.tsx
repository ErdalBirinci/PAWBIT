import { memo, useEffect, useRef } from 'react';
import { renderPet, type PetAnimation, type Stage } from '@pawbit/engine';

export interface PetCanvasProps {
  characterId: string;
  stage: Stage;
  branchId?: string | null;
  equipped?: string[];
  animation?: PetAnimation;
  sleeping?: boolean;
  size?: number;
  particles?: boolean;
  reducedMotion?: boolean;
  seed?: string;
  className?: string;
  title?: string;
}

const reduceQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

/** Animated pixel-art pet rendered on canvas from the shared PAWBIT engine. */
export const PetCanvas = memo(function PetCanvas({
  characterId,
  stage,
  branchId,
  equipped,
  animation = 'idle',
  sleeping = false,
  size = 160,
  particles = true,
  reducedMotion,
  seed,
  className,
  title,
}: PetCanvasProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const equippedKey = (equipped || []).join(',');

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduced = reducedMotion ?? !!reduceQuery?.matches;
    let raf = 0;
    let last = 0;
    const start = performance.now();
    const draw = (now: number) => {
      if (now - start - last >= 55 || last === 0) {
        last = now - start;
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
            seed,
            size,
            time: reduced ? 0 : now - start,
          });
        } catch {
          /* unknown character fallback handled in engine */
        }
      }
      if (!reduced) raf = requestAnimationFrame(draw);
    };
    if (reduced) {
      draw(performance.now());
    } else {
      raf = requestAnimationFrame(draw);
    }
    return () => cancelAnimationFrame(raf);
  }, [characterId, stage, branchId, equippedKey, animation, sleeping, particles, reducedMotion, seed, size]);

  return <canvas ref={ref} className={`pixel ${className || ''}`} role="img" aria-label={title || `${characterId} companion`} style={{ width: size, height: size, display: 'block' }} />;
});
