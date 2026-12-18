import { memo, useEffect, useRef } from 'react';
import { renderIcon } from '@pawbit/engine';

const DEFAULT_PALETTE: [string, string, string] = ['#FFD166', '#FF8FB8', '#8B6CFF'];

export interface PixelIconProps {
  icon: string;
  palette?: [string, string, string] | string[] | null;
  size?: number;
  className?: string;
  title?: string;
  dim?: boolean;
}

/** Procedural pixel icon from the shared icon engine (foods, items, achievements, UI). */
export const PixelIcon = memo(function PixelIcon({ icon, palette, size = 32, className, title, dim }: PixelIconProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const p0 = palette?.[0] || DEFAULT_PALETTE[0];
  const p1 = palette?.[1] || DEFAULT_PALETTE[1];
  const p2 = palette?.[2] || DEFAULT_PALETTE[2];

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    try {
      renderIcon(canvas, { icon, palette: [p0, p1, p2], size });
    } catch {
      /* ignore unknown icons */
    }
  }, [icon, p0, p1, p2, size]);

  return (
    <canvas
      ref={ref}
      className={`pixel ${className || ''}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{ width: size, height: size, display: 'block', opacity: dim ? 0.35 : 1, flexShrink: 0 }}
    />
  );
});
