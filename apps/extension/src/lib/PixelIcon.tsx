import { memo, useEffect, useRef } from 'react';
import { renderIcon } from '@pawbit/engine';

const DEFAULT_PALETTE: [string, string, string] = ['#FFD166', '#FF8FB8', '#8B6CFF'];

/** Procedural pixel icon from the shared PAWBIT icon engine (foods, items, quests). */
export const PixelIcon = memo(function PixelIcon({ icon, palette, size = 28, dim }: { icon: string; palette?: readonly string[] | null; size?: number; dim?: boolean }) {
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
      /* unknown icon: keep blank */
    }
  }, [icon, p0, p1, p2, size]);

  return <canvas ref={ref} className="pixel" aria-hidden style={{ width: size, height: size, opacity: dim ? 0.35 : 1, flexShrink: 0 }} />;
});
