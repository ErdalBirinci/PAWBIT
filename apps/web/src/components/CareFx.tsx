import { memo, type CSSProperties } from 'react';
import type { UIGlyphName } from '@pawbit/engine';
import { PixelGlyph } from './PixelGlyph';

export interface CareBurst {
  id: number;
  action: string;
  labels: string[];
}

interface Preset {
  glyph: UIGlyphName;
  count: number;
  color: string;
  stat?: string;
}

const PRESETS: Record<string, Preset> = {
  water: { glyph: 'water', count: 10, color: '#7FD8FF', stat: 'shared.need.thirst' },
  feed: { glyph: 'food', count: 8, color: '#FFD166', stat: 'shared.need.hunger' },
  pet: { glyph: 'heart', count: 10, color: '#FF8FB8', stat: 'shared.need.happiness' },
  hug: { glyph: 'heart', count: 10, color: '#FF8FB8', stat: 'shared.need.happiness' },
  comfort: { glyph: 'heart', count: 9, color: '#FF8FB8', stat: 'shared.need.happiness' },
  play: { glyph: 'star', count: 8, color: '#FFE066', stat: 'shared.need.happiness' },
  train: { glyph: 'star', count: 8, color: '#C9B8FF', stat: 'shared.growth.discipline' },
  reward: { glyph: 'gift', count: 8, color: '#FFD166', stat: 'shared.need.happiness' },
  brush: { glyph: 'sparkles', count: 8, color: '#C9B8FF', stat: 'shared.need.hygiene' },
  bathe: { glyph: 'sparkles', count: 9, color: '#7FD8FF', stat: 'shared.need.hygiene' },
  'clean-room': { glyph: 'sparkles', count: 9, color: '#6FE7C8', stat: 'shared.need.hygiene' },
  sleep: { glyph: 'moon', count: 7, color: '#C9B8FF', stat: 'shared.need.energy' },
  wake: { glyph: 'sun', count: 7, color: '#FFE066' },
  medicine: { glyph: 'health', count: 8, color: '#6FE7C8', stat: 'shared.need.health' },
  hatch: { glyph: 'sparkles', count: 10, color: '#FFE066' },
};

const STAT_NAMES: { key: string; labelKey: string }[] = [
  { key: 'thirst', labelKey: 'shared.need.thirst' },
  { key: 'hunger', labelKey: 'shared.need.hunger' },
  { key: 'happiness', labelKey: 'shared.need.happiness' },
  { key: 'energy', labelKey: 'shared.need.energy' },
  { key: 'hygiene', labelKey: 'shared.need.hygiene' },
  { key: 'health', labelKey: 'shared.need.health' },
  { key: 'friendship', labelKey: 'shared.growth.friendship' },
  { key: 'discipline', labelKey: 'shared.growth.discipline' },
];

type TFn = (key: string, vars?: Record<string, string | number>) => string;

/** Builds short stat/XP labels for a successful care response. */
export function careGainLabels(
  t: TFn,
  action: string,
  res: any,
  beforeStats: Record<string, number> | null | undefined,
): string[] {
  const labels: string[] = [];
  const afterStats = res?.pet?.stats;
  if (beforeStats && afterStats) {
    for (const stat of STAT_NAMES) {
      const before = Number(beforeStats[stat.key] ?? 0);
      const after = Number(afterStats[stat.key] ?? 0);
      if (after - before >= 0.5) labels.push(`+${Math.round(after - before)} ${t(stat.labelKey)}`);
    }
  }
  const fallback = PRESETS[action]?.stat;
  if (labels.length === 0 && fallback) labels.push(`+${t(fallback)}`);
  if (res?.xpGained) labels.push(t('ui.xpGain', { count: res.xpGained }));
  if (res?.coinsGained) labels.push(t('ui.coinsGain', { count: res.coinsGained }));
  return labels.slice(0, 3);
}

/** Particle burst, pixel ring and small gain chips rendered inside the pet room. */
export const CareFx = memo(function CareFx({ burst }: { burst: CareBurst | null }) {
  if (!burst) return null;
  const preset = PRESETS[burst.action] || PRESETS.pet;
  return (
    <div className="pw-fx-layer" key={burst.id} aria-hidden>
      <span className="pw-fx-ring" />
      {Array.from({ length: preset.count }, (_, i) => {
        const spread = ((i * 47) % 100) - 50;
        const dx = Math.round(spread * 1.5);
        const dy = -70 - ((i * 31) % 90);
        const duration = 850 + (i % 4) * 170;
        return (
          <span
            key={`${burst.id}-${i}`}
            className="pw-fx-particle"
            style={{
              '--fx-x': `${50 + spread * 0.5}%`,
              '--fx-y': `${22 + (i % 4) * 4}%`,
              '--fx-dx': `${dx}px`,
              '--fx-dy': `${dy}px`,
              '--fx-rot': `${spread}deg`,
              '--fx-duration': `${duration}ms`,
              color: preset.color,
              animationDelay: `${(i % 5) * 35}ms`,
            } as CSSProperties}
          >
            <PixelGlyph name={preset.glyph} size={16 + (i % 3) * 4} accent={preset.color} />
          </span>
        );
      })}
      {burst.labels.map((label, i) => (
        <span
          key={`${burst.id}-label-${i}`}
          className="pw-fx-chip"
          style={{ bottom: `${64 + i * 9}%`, animationDelay: `${i * 110}ms` }}
        >
          {label}
        </span>
      ))}
    </div>
  );
});
