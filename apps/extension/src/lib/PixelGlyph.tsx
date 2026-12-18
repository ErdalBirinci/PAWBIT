import { memo } from 'react';
import { glyphGrid, type UIGlyphName } from '@pawbit/engine';

/** Crisp pixel icon rendered from the shared PAWBIT glyph grid. */
export const PixelGlyph = memo(function PixelGlyph({
  name,
  size = 16,
  className = '',
  title,
  accent,
}: {
  name: UIGlyphName;
  size?: number;
  className?: string;
  title?: string;
  accent?: string;
}) {
  const { cols, rows, spans } = glyphGrid(name);
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox={`0 0 ${cols} ${rows}`}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{ display: 'inline-block', flexShrink: 0, verticalAlign: 'middle' }}
    >
      {spans.map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={s.width} height={1} fill={s.accent ? accent || 'var(--pink)' : 'currentColor'} />
      ))}
    </svg>
  );
});
