import { NavLink } from 'react-router-dom';
import type { UIGlyphName } from '@pawbit/engine';
import { useApp } from '../lib/store';
import { PixelGlyph } from './PixelGlyph';

export const PET_TABS: { slug: string; labelKey: string; icon: UIGlyphName; end?: boolean }[] = [
  { slug: '', labelKey: 'shared.tab.play', icon: 'paw', end: true },
  { slug: 'status', labelKey: 'shared.tab.status', icon: 'star' },
  { slug: 'feed', labelKey: 'shared.tab.feeding', icon: 'food' },
  { slug: 'health', labelKey: 'shared.tab.health', icon: 'health' },
  { slug: 'sleep', labelKey: 'shared.tab.sleep', icon: 'moon' },
  { slug: 'habitat', labelKey: 'shared.tab.habitat', icon: 'room' },
  { slug: 'chat', labelKey: 'shared.tab.aiChat', icon: 'chat' },
  { slug: 'voice', labelKey: 'shared.tab.voice', icon: 'sparkles' },
  { slug: 'diary', labelKey: 'shared.tab.diary', icon: 'diary' },
  { slug: 'evolution', labelKey: 'shared.tab.evolution', icon: 'evolve' },
];

export function PetSubNav({ petId, className = '' }: { petId: string; className?: string }) {
  const { t } = useApp();
  return (
    <nav className={`pw-scroll-x mb-5 ${className}`} aria-label={t('shared.tab.navAria')}>
      {PET_TABS.map((tab) => (
        <NavLink
          key={tab.slug}
          to={tab.slug ? `/play/${petId}/${tab.slug}` : `/play/${petId}`}
          end={tab.end}
          className={({ isActive }) => `pw-tab ${isActive ? 'pw-tab-active' : ''}`}
        >
          <PixelGlyph name={tab.icon} size={16} />
          {t(tab.labelKey)}
        </NavLink>
      ))}
    </nav>
  );
}
