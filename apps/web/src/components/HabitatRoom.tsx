import type { CSSProperties, ReactNode } from 'react';
import { getItem, type PetAnimation, type Stage } from '@pawbit/engine';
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

const DECOR_ANCHORS: CSSProperties[] = [
  { left: '5%', bottom: '16%' },
  { right: '5%', bottom: '14%' },
  { left: '24%', bottom: '5%' },
  { right: '24%', bottom: '5%' },
  { left: '42%', top: '8%' },
  { right: '8%', top: '10%' },
];

/**
 * The pet's living room. Renders wallpaper, flooring and placed furniture with
 * the live animated pet in the centre. Used on the play page, dashboard and
 * friend visits.
 */
export function HabitatRoom({
  habitat,
  pet,
  petSize = 190,
  night = false,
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

  return (
    <div
      className={`pw-room ${className}`}
      style={{ width: '100%', aspectRatio: '16 / 10', minHeight: 250, minWidth: 0, background: '#1b1545', ...style }}
      data-wallpaper={habitat.wallpaper}
      data-flooring={habitat.flooring}
    >
      <div className="pw-room-wall" style={wall} />
      <div className="pw-room-floor" style={floor} />
      {habitat.wallpaper === 'wall-starlight' && <div className="pw-starfield" style={{ height: '66%' }} />}

      {/* Window */}
      {windowItem?.item && (
        <div style={{ position: 'absolute', right: '8%', top: '9%', zIndex: 1 }} title={windowItem.item.name}>
          <PixelIcon icon={windowItem.item.icon} palette={windowItem.item.palette} size={74} />
        </div>
      )}

      {/* Rug under the pet */}
      {rug?.item && (
        <div style={{ position: 'absolute', left: '50%', bottom: '1%', transform: 'translateX(-50%)', zIndex: 1, opacity: 0.95 }} title={rug.item.name}>
          <PixelIcon icon={rug.item.icon} palette={rug.item.palette} size={Math.min(170, petSize + 10)} />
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

      {/* Pet */}
      {showPet && pet && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: '9%',
            transform: 'translateX(-50%)',
            zIndex: 4,
            filter: 'drop-shadow(0 12px 16px rgba(8, 4, 24, 0.35))',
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
      )}

      {night && <div className="pw-room-night" />}
      <div className="pw-room-vignette" />
      {overlay}
      {children}
    </div>
  );
}
