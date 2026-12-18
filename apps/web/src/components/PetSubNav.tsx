import { NavLink } from 'react-router-dom';
import { Activity, BookOpenText, HeartPulse, Home, MessageCircle, Mic, Moon, PawPrint, Sparkles, Utensils } from 'lucide-react';

export const PET_TABS = [
  { slug: '', label: 'Play', icon: PawPrint, end: true },
  { slug: 'status', label: 'Status', icon: Activity },
  { slug: 'feed', label: 'Feeding', icon: Utensils },
  { slug: 'health', label: 'Health', icon: HeartPulse },
  { slug: 'sleep', label: 'Sleep', icon: Moon },
  { slug: 'habitat', label: 'Habitat', icon: Home },
  { slug: 'chat', label: 'AI Chat', icon: MessageCircle },
  { slug: 'voice', label: 'Voice', icon: Mic },
  { slug: 'diary', label: 'Diary', icon: BookOpenText },
  { slug: 'evolution', label: 'Evolution', icon: Sparkles },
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
          <tab.icon size={15} />
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
