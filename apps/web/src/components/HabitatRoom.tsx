import type { CSSProperties, ReactNode } from 'react';
import { getItem, seasonForDate, type PetAnimation, type Season, type Stage } from '@pawbit/engine';
import { PetCanvas } from './PetCanvas';
import { PixelIcon } from './PixelIcon';

export const WALLPAPERS: Record<string, CSSProperties> = {
  'wall-starlight': {
    background:
      'radial-gradient(2px 2px at 18% 28%, rgba(255,255,255,.85), transparent 60%), radial-gradient(2px 2px at 62% 18%, rgba(255,209,102,.8), transparent 60%), radial-gradient(1.5px 1.5px at 82% 52%, rgba(201,184,255,.85), transparent 60%), radial-gradient(1.5px 1.5px at 36% 62%, rgba(255,143,184,.7), transparent 60%), radial-gradient(2px 2px at 8% 70%, rgba(127,216,255,.7), transparent 60%), linear-gradient(180deg, #1d1650, #32247a)',
  },
  'wall-lavender': { background: 'linear-gradient(180deg,#cdb8ff,#e8dcff 70%,#f4ecff)' },
  'wall-peach': { background: 'linear-gradient(180deg,#ffd2b8,#ffe9d9 65%,#fff5ec)' },
  'wall-forest': {
    background:
      'radial-gradient(circle at 15% 70%, rgba(63,138,85,.55) 0 18%, transparent 19%), radial-gradient(circle at 85% 62%, rgba(63,138,85,.45) 0 22%, transparent 23%), linear-gradient(180deg,#2f5d46,#4c8a63 70%,#7fb98a)',
  },
  'wall-ocean': {
    background:
      'radial-gradient(120% 60% at 50% 100%, rgba(127,216,255,.55), transparent 60%), repeating-linear-gradient(180deg, rgba(255,255,255,.07) 0 2px, transparent 2px 26px), linear-gradient(180deg,#1d4f7a,#2f7fae 70%,#68b8d8)',
  },
  'wall-winter': {
    background:
      'radial-gradient(2px 2px at 20% 30%, #fff, transparent 60%), radial-gradient(2px 2px at 70% 20%, #fff, transparent 60%), radial-gradient(1.5px 1.5px at 45% 60%, #fff, transparent 60%), radial-gradient(2px 2px at 85% 55%, #fff, transparent 60%), linear-gradient(180deg,#7fb6e0,#bfe3ff 70%,#eaf6ff)',
  },
  'wall-spooky': {
    background:
      'radial-gradient(60px 40px at 78% 26%, rgba(255,209,102,.75), transparent 70%), linear-gradient(180deg,#2a1548,#4a2470 70%,#6a3a8a)',
  },
  'wall-holiday': {
    background:
      'repeating-linear-gradient(90deg, rgba(232,80,74,.16) 0 18px, transparent 18px 36px), linear-gradient(180deg,#fff3e2,#ffe6d0 70%,#fff7ec)',
  },
  'wall-aurora': {
    background:
      'radial-gradient(90% 55% at 25% 20%, rgba(111,231,200,.5), transparent 60%), radial-gradient(80% 50% at 75% 30%, rgba(255,143,184,.42), transparent 60%), linear-gradient(180deg,#12103a,#26205e 65%,#3a2f7a)',
  },
};

export const FLOORINGS: Record<string, CSSProperties> = {
  'floor-wood': {
    background:
      'repeating-linear-gradient(90deg, rgba(0,0,0,.12) 0 2px, transparent 2px 64px), repeating-linear-gradient(0deg, rgba(0,0,0,.08) 0 1px, transparent 1px 22px), linear-gradient(180deg,#c98f5f,#a9703f)',
  },
  'floor-meadow': {
    background:
      'radial-gradient(3px 5px at 20% 40%, rgba(255,255,255,.18), transparent 60%), radial-gradient(3px 5px at 70% 65%, rgba(255,255,255,.14), transparent 60%), linear-gradient(180deg,#6bc078,#4fa562)',
  },
  'floor-tile': {
    background:
      'repeating-conic-gradient(rgba(0,0,0,.06) 0% 25%, transparent 0% 50%) 0 0 / 48px 48px, linear-gradient(180deg,#fff3dd,#f3e2c4)',
  },
  'floor-cloud': {
    background:
      'radial-gradient(circle at 20% 40%, rgba(255,255,255,.9) 0 12%, transparent 13%), radial-gradient(circle at 55% 70%, rgba(255,255,255,.8) 0 16%, transparent 17%), radial-gradient(circle at 85% 35%, rgba(255,255,255,.85) 0 12%, transparent 13%), linear-gradient(180deg,#dff1ff,#bcdcff)',
  },
  'floor-starlight': {
    background:
      'radial-gradient(2px 2px at 15% 30%, #fff, transparent 60%), radial-gradient(2px 2px at 55% 65%, #FFE066, transparent 60%), radial-gradient(1.5px 1.5px at 82% 28%, #C9B8FF, transparent 60%), linear-gradient(180deg,#2a2260,#191440)',
  },
};

export interface RoomHabitat {
  wallpaper: string;
  flooring: string;
  placed: string[];
}

export interface RoomPet {
  characterId: string;
  stage: Stage;
  branch?: string | null;
  equipped?: string[];
  sleeping?: boolean;
  animation?: PetAnimation;
}

export type RoomSeason = Season;

const DECOR_ANCHORS: CSSProperties[] = [
  { left: '5%', bottom: '16%' },
  { right: '5%', bottom: '14%' },
  { left: '24%', bottom: '5%' },
  { right: '24%', bottom: '5%' },
  { left: '42%', top: '8%' },
  { right: '8%', top: '10%' },
];

const SEASON_PARTICLES: Record<RoomSeason, { glyph: string; count: number; className: string }> = {
  winter: { glyph: '✦', count: 7, className: 'pw-snow' },
  spring: { glyph: '✿', count: 5, className: 'pw-petal' },
  summer: { glyph: '✧', count: 5, className: 'pw-firefly' },
  autumn: { glyph: '❦', count: 5, className: 'pw-leaf' },
};

/**
 * The pet's living room. Renders wallpaper, flooring, layered furniture,
 * seasonal ambience, day/night lighting and the live animated pet at the centre.
 * Used on the play page, dashboard, visits and the landing preview.
 */
export function HabitatRoom({
  habitat,
  pet,
  petSize = 190,
  night = false,
  season,
  className = '',
  style,
  showPet = true,
  overlay,
  children,
}: {
  habitat: RoomHabitat;
  pet?: RoomPet | null;
  petSize?: number;
  night?: boolean;
  season?: RoomSeason;
  className?: string;
  style?: CSSProperties;
  showPet?: boolean;
  overlay?: ReactNode;
  children?: ReactNode;
}) {
  const wall = WALLPAPERS[habitat.wallpaper] || WALLPAPERS['wall-starlight'];
  const floor = FLOORINGS[habitat.flooring] || FLOORINGS['floor-wood'];
  const placed = (habitat.placed || []).map((id) => ({ id, item: getItem(id) })).filter((x) => !!x.item);
  const bed = placed.find((x) => x.item!.slot === 'bed');
  const rug = placed.find((x) => x.item!.slot === 'rug');
  const toy = placed.find((x) => x.item!.slot === 'toy');
  const decor = placed.filter((x) => x.item!.slot === 'decor');
  const windowItem = decor.find((x) => x.item!.subtype === 'window');
  const otherDecor = decor.filter((x) => x !== windowItem);
  const hasLamp = placed.some((x) => /lamp|lantern|light/i.test(x.id));
  const activeSeason = season || seasonForDate();
  const particles = SEASON_PARTICLES[activeSeason];
  const showSeasonal = !['wall-holiday', 'wall-winter', 'wall-spooky', 'wall-forest'].includes(habitat.wallpaper);

  return (
    <div
      className={`pw-room pw-season-${activeSeason} ${night ? 'is-night' : 'is-day'} ${className}`}
      style={{ width: '100%', aspectRatio: '16 / 10', minHeight: 250, minWidth: 0, background: '#1b1545', ...style }}
      data-wallpaper={habitat.wallpaper}
      data-flooring={habitat.flooring}
      data-season={activeSeason}
    >
      <div className="pw-room-wall" style={wall} />
      <div className="pw-room-floor" style={floor} />
      {habitat.wallpaper === 'wall-starlight' && <div className="pw-starfield" style={{ height: '66%' }} />}

      {/* Daylight beam or night ambience */}
      <div className="pw-room-light" aria-hidden />
      {night && (
        <div className="pw-room-night" aria-hidden>
          <span className="pw-room-moon" />
          <span className="pw-star pw-star-a" />
          <span className="pw-star pw-star-b" />
          <span className="pw-star pw-star-c" />
        </div>
      )}
      {hasLamp && <div className="pw-room-lampglow" aria-hidden />}

      {/* Seasonal wall garland */}
      {showSeasonal && (
        <div className="pw-room-garland" aria-hidden>
          {Array.from({ length: 14 }).map((_, i) => (
            <span key={i} style={{ animationDelay: `${(i % 5) * 0.35}s` }} />
          ))}
        </div>
      )}

      {/* Window */}
      {windowItem?.item && (
        <div className="pw-room-window" style={{ position: 'absolute', right: '8%', top: '9%', zIndex: 1 }} title={windowItem.item.name}>
          <span className="pw-room-window-glow" aria-hidden />
          <PixelIcon icon={windowItem.item.icon} palette={windowItem.item.palette} size={74} />
        </div>
      )}

      {/* Rug under the pet */}
      {rug?.item && (
        <div className="pw-room-rug" style={{ position: 'absolute', left: '50%', bottom: '1%', transform: 'translateX(-50%)', zIndex: 1, opacity: 0.95 }} title={rug.item.name}>
          <PixelIcon icon={rug.item.icon} palette={rug.item.palette} size={Math.min(190, petSize + 24)} />
        </div>
      )}

      {/* Bed */}
      {bed?.item && (
        <div style={{ position: 'absolute', left: '5%', bottom: '12%', zIndex: 2 }} title={bed.item.name}>
          <PixelIcon icon={bed.item.icon} palette={bed.item.palette} size={96} />
        </div>
      )}

      {/* Toy */}
      {toy?.item && (
        <div style={{ position: 'absolute', right: '8%', bottom: '10%', zIndex: 2, animation: 'pw-bob 3.4s ease-in-out infinite' }} title={toy.item.name}>
          <PixelIcon icon={toy.item.icon} palette={toy.item.palette} size={60} />
        </div>
      )}

      {/* Other decorations */}
      {otherDecor.slice(0, 5).map((entry, i) => {
        const anchor = DECOR_ANCHORS[i % DECOR_ANCHORS.length];
        return (
          <div key={entry.id} style={{ position: 'absolute', zIndex: 1, ...anchor }} title={entry.item!.name}>
            <PixelIcon icon={entry.item!.icon} palette={entry.item!.palette} size={i < 2 ? 70 : 54} />
          </div>
        );
      })}

      {/* Spotlight and pet */}
      {showPet && pet && (
        <>
          <div className="pw-room-spotlight" aria-hidden />
          <div
            className="pw-room-pet"
            style={{
              position: 'absolute',
              left: '50%',
              bottom: '7%',
              transform: 'translateX(-50%)',
              zIndex: 4,
            }}
          >
            <PetCanvas
              characterId={pet.characterId}
              stage={pet.stage}
              branchId={pet.branch}
              equipped={pet.equipped}
              sleeping={pet.sleeping}
              animation={pet.animation}
              size={petSize}
              title={pet.characterId}
            />
          </div>
        </>
      )}

      {/* Season particles and foreground layer */}
      {showSeasonal && (
        <div className={`pw-room-ambient ${particles.className}`} aria-hidden>
          {Array.from({ length: particles.count }).map((_, i) => (
            <span key={i} style={{ left: `${8 + ((i * 37) % 84)}%`, animationDelay: `${(i * 0.71) % 4}s`, animationDuration: `${5 + (i % 4)}s` }}>
              {particles.glyph}
            </span>
          ))}
        </div>
      )}
      <div className="pw-room-foreground" aria-hidden>
        <span className="pw-room-plant" />
        <span className="pw-room-tuft pw-room-tuft-a" />
        <span className="pw-room-tuft pw-room-tuft-b" />
      </div>

      <div className="pw-room-vignette" />
      {overlay}
      {children}
    </div>
  );
}
