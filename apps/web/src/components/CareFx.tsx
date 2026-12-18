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
  label?: string;
}

const PRESETS: Record<string, Preset> = {
  water: { glyph: 'water', count: 10, color: '#7FD8FF', label: '+Thirst' },
  feed: { glyph: 'food', count: 8, color: '#FFD166', label: '+Hunger' },
  pet: { glyph: 'heart', count: 10, color: '#FF8FB8', label: '+Happiness' },
  hug: { glyph: 'heart', count: 10, color: '#FF8FB8', label: '+Happiness' },
  comfort: { glyph: 'heart', count: 9, color: '#FF8FB8', label: '+Happiness' },
  play: { glyph: 'star', count: 8, color: '#FFE066', label: '+Happiness' },
  train: { glyph: 'star', count: 8, color: '#C9B8FF', label: '+Discipline' },
  reward: { glyph: 'gift', count: 8, color: '#FFD166', label: '+Happiness' },
  brush: { glyph: 'sparkles', count: 8, color: '#C9B8FF', label: '+Hygiene' },
  bathe: { glyph: 'sparkles', count: 9, color: '#7FD8FF', label: '+Hygiene' },
  'clean-room': { glyph: 'sparkles', count: 9, color: '#6FE7C8', label: '+Hygiene' },
  sleep: { glyph: 'moon', count: 7, color: '#C9B8FF', label: '+Energy' },
  wake: { glyph: 'sun', count: 7, color: '#FFE066' },
  medicine: { glyph: 'health', count: 8, color: '#6FE7C8', label: '+Health' },
  hatch: { glyph: 'sparkles', count: 10, color: '#FFE066' },
};

const STAT_NAMES: { key: string; label: string }[] = [
  { key: 'thirst', label: 'Thirst' },
  { key: 'hunger', label: 'Hunger' },
  { key: 'happiness', label: 'Happiness' },
  { key: 'energy', label: 'Energy' },
  { key: 'hygiene', label: 'Hygiene' },
  { key: 'health', label: 'Health' },
  { key: 'friendship', label: 'Friendship' },
  { key: 'discipline', label: 'Discipline' },
];

/** Builds short stat/XP labels for a successful care response. */
export function careGainLabels(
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
      if (after - before >= 0.5) labels.push(`+${Math.round(after - before)} ${stat.label}`);
    }
  }
  const fallback = PRESETS[action]?.label;
  if (labels.length === 0 && fallback) labels.push(fallback);
  if (res?.xpGained) labels.push(`+${res.xpGained} XP`);
  if (res?.coinsGained) labels.push(`+${res.coinsGained} coins`);
  return labels.slice(0, 3);
}

/** Particle burst, pixel ring and small gain chips rendered inside the pet room. */
export const CareFx = memo(function CareFx({ burst }: { burst: CareBurst | null }) {
  if (!burst) return null;
  const preset = PRESETS[burst.action] || { glyph: 'heart' as UIGlyphName, count: 8, color: '#FF8FB8' };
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
