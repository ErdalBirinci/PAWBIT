import { NavLink } from 'react-router-dom';
import type { UIGlyphName } from '@pawbit/engine';
import { PixelGlyph } from './PixelGlyph';

export const PET_TABS: { slug: string; label: string; icon: UIGlyphName; end?: boolean }[] = [
  { slug: '', label: 'Play', icon: 'paw', end: true },
  { slug: 'status', label: 'Status', icon: 'star' },
  { slug: 'feed', label: 'Feeding', icon: 'food' },
  { slug: 'health', label: 'Health', icon: 'health' },
  { slug: 'sleep', label: 'Sleep', icon: 'moon' },
  { slug: 'habitat', label: 'Habitat', icon: 'room' },
  { slug: 'chat', label: 'AI Chat', icon: 'chat' },
  { slug: 'voice', label: 'Voice', icon: 'sparkles' },
  { slug: 'diary', label: 'Diary', icon: 'diary' },
  { slug: 'evolution', label: 'Evolution', icon: 'evolve' },
];

export function PetSubNav({ petId, className = '' }: { petId: string; className?: string }) {
  return (
    <nav className={`pw-scroll-x mb-5 ${className}`} aria-label="Companion pages">
      {PET_TABS.map((tab) => (
        <NavLink
          key={tab.slug}
          to={tab.slug ? `/play/${petId}/${tab.slug}` : `/play/${petId}`}
          end={tab.end}
          className={({ isActive }) => `pw-tab ${isActive ? 'pw-tab-active' : ''}`}
        >
          <PixelGlyph name={tab.icon} size={16} />
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
