import type { ReactNode } from 'react';
import type { CharacterConfig } from '@pawbit/engine';
import { useApp } from '../lib/store';
import { HabitatRoom } from './HabitatRoom';
import { PixelGlyph } from './PixelGlyph';

const NURSERY = {
  wallpaper: 'wall-lavender',
  flooring: 'floor-cloud',
  placed: ['window', 'lamp', 'cozy-mat', 'leafy-plant'],
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Cozy nursery scene used during naming and the adoption ceremony. */
export function AdoptScene({
  character,
  petName,
  stage,
  bubble,
  badge,
  children,
  className = '',
}: {
  character: CharacterConfig;
  petName?: string;
  stage: 'baby' | 'egg';
  bubble?: string | null;
  badge?: string;
  children?: ReactNode;
  className?: string;
}) {
  const { t } = useApp();
  const shownName = (petName || '').trim() || character.name;
  const speciesKey = `adopt.species.${slugify(character.species)}`;
  const species = t(speciesKey);
  const speciesText = species === speciesKey ? character.species : species;
  const titleKey = `adopt.title.${slugify(character.species)}`;
  const title = t(titleKey);
  const titleText = title === titleKey ? character.title : title;

  return (
    <div className={`pw-scene-panel p-3 sm:p-4 ${className}`}>
      <HabitatRoom
        habitat={NURSERY}
        pet={{ characterId: character.id, stage, animation: stage === 'baby' ? 'happy' : 'idle', sleeping: false }}
        petSize={stage === 'egg' ? 156 : 190}
        overlay={
          <>
            <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
              <span className="pw-chip pw-scene-chip">
                <PixelGlyph name={stage === 'egg' ? 'star' : 'heart'} size={13} accent="var(--gold)" />
                {badge || (stage === 'egg' ? t('adopt.scene.keepingWarm') : titleText)}
              </span>
              <span className="pw-chip pw-scene-chip">
                <PixelGlyph name="sparkles" size={13} accent="var(--pink)" />
                {stage === 'egg' ? t('adopt.ceremony.eggStage') : t('adopt.scene.nursery')}
              </span>
            </div>

            {bubble && (
              <div className="absolute left-1/2 -translate-x-1/2 top-[21%] z-30 w-[86%] max-w-[320px] pw-anim-pop pointer-events-none">
                <div className="pw-scene-bubble">{bubble}</div>
              </div>
            )}

            {stage === 'egg' && (
              <div className="absolute inset-x-0 bottom-[25%] z-20 flex justify-center gap-2 pointer-events-none" aria-hidden>
                <span className="pw-anim-bob text-[var(--gold)] font-pixel text-lg" style={{ animationDelay: '0.1s' }}>✦</span>
                <span className="pw-anim-bob text-[var(--pink)] font-pixel text-sm" style={{ animationDelay: '0.5s' }}>✦</span>
                <span className="pw-anim-bob text-[var(--mint)] font-pixel text-base" style={{ animationDelay: '0.9s' }}>✦</span>
              </div>
            )}

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
              <span className="pw-chip pw-scene-chip">
                <PixelGlyph name="paw" size={13} accent="#fff" />
                {shownName}
                {stage === 'baby' && <span className="opacity-80"> · {speciesText}</span>}
              </span>
            </div>
          </>
        }
      />
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}
