import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCharacter, STAGES, type PetAnimation } from '@pawbit/engine';
import { PetCanvas } from './PetCanvas';
import { PixelGlyph } from './PixelGlyph';
import { Pill, StatBar } from './ui';

export function useCountdown(until: number | null | undefined): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until || until <= Date.now()) return;
    setNow(Date.now());
    const id = window.setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= until) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [until]);
  if (!until) return 0;
  return Math.max(0, Math.ceil((until - now) / 1000));
}

export const MOOD_LABEL: Record<string, { label: string }> = {
  ecstatic: { label: 'Ecstatic' },
  happy: { label: 'Happy' },
  content: { label: 'Content' },
  neutral: { label: 'Okay' },
  sad: { label: 'Sad' },
  hungry: { label: 'Hungry' },
  thirsty: { label: 'Thirsty' },
  tired: { label: 'Tired' },
  dirty: { label: 'Dirty' },
  sick: { label: 'Unwell' },
  sleeping: { label: 'Sleeping' },
};

export function petMoodKey(pet: any): string {
  if (pet.sleeping) return 'sleeping';
  if (pet.sick) return 'sick';
  const mood = pet.mood || 'content';
  return String(mood);
}

/** Card for the dashboard and pet list. Uses live data returned by GET /pets. */
export function PetCard({ pet }: { pet: any }) {
  const character = getCharacter(pet.characterId);
  const ch = pet.character || { name: character.name, species: character.species, title: character.title };
  const moodKey = petMoodKey(pet);
  const mood = MOOD_LABEL[moodKey] || { label: moodKey };
  const eggSeconds = useCountdown(pet.stage === 'egg' ? pet.hatchAt : null);
  const stats = pet.stats || {};
  const stageIdx = STAGES.indexOf(pet.stage);
  const anim: PetAnimation = pet.sleeping ? 'sleep' : pet.sick ? 'sick' : ['happy', 'ecstatic'].includes(moodKey) ? 'happy' : moodKey === 'sad' || moodKey === 'hungry' ? 'sad' : 'idle';

  return (
    <article className="pw-card p-4 sm:p-5 flex flex-col gap-4 pw-card-hover">
      <div className="flex gap-4">
        <div
          className="relative w-[118px] h-[118px] sm:w-[138px] sm:h-[138px] rounded-xl grid place-items-center shrink-0 overflow-hidden"
          style={{
            background: `radial-gradient(circle at 50% 58%, ${character.palette.accent}52, transparent 64%), linear-gradient(180deg, #2a2262 0%, #1b1548 100%)`,
            border: '2px solid var(--pixel-edge)',
            boxShadow: '3px 3px 0 var(--pixel-shadow)',
          }}
        >
          <span
            className="absolute inset-x-0 bottom-0 h-[30%]"
            style={{ background: 'linear-gradient(180deg, rgba(255,255,255,.08), rgba(8,5,24,.32))', borderTop: '2px solid rgba(255,255,255,.08)' }}
            aria-hidden
          />
          <span
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'radial-gradient(ellipse at 50% 78%, rgba(255,241,196,.2), transparent 58%)' }}
            aria-hidden
          />
          <span className="relative z-[1]">
            <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={pet.equipped} sleeping={pet.sleeping} animation={anim} size={pet.stage === 'egg' ? 96 : 118} title={pet.name} />
          </span>
          {pet.stage === 'egg' && eggSeconds > 0 && (
            <span className="absolute bottom-1.5 inset-x-0 z-[2] text-center text-[10px] font-extrabold pw-chip !py-0.5 mx-auto w-max">
              hatching in {eggSeconds}s
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display font-semibold text-2xl leading-tight truncate">{pet.name}</h3>
              <p className="text-xs pw-muted mt-0.5 truncate">
                {ch.name} the {ch.species} · {ch.title}
              </p>
            </div>
            <span className="pw-chip pw-chip-lav shrink-0 font-pixel">Lv {pet.level}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            <Pill tone={pet.stage === 'legendary' ? 'gold' : pet.stage === 'adult' ? 'pink' : 'lav'} className="capitalize">
              {pet.stage}
            </Pill>
            <Pill tone={pet.sleeping ? 'lav' : pet.sick ? 'danger' : 'mint'}>
              <PixelGlyph name={pet.sleeping ? 'moon' : pet.sick ? 'health' : 'heart'} size={13} /> {mood.label}
            </Pill>
            {pet.stage !== 'egg' && (
              <Pill>
                <PixelGlyph name="sparkles" size={13} /> {character.ability.name}
              </Pill>
            )}
          </div>
          {pet.stage !== 'egg' && (
            <div className="mt-3 hidden sm:block">
              <div className="flex justify-between text-[10px] pw-faint mb-1">
                <span>Stage {Math.max(1, stageIdx + 1)} of {STAGES.length}</span>
                <span>{Math.round(pet.friendship ?? stats.friendship ?? 0)} friendship</span>
              </div>
              <div className="pw-bar" style={{ height: 8 }}>
                <div className="pw-bar-fill" style={{ width: `${((stageIdx + 1) / STAGES.length) * 100}%`, ['--bar-color' as any]: 'var(--gold)' }} />
              </div>
            </div>
          )}
        </div>
      </div>

      {pet.stage === 'egg' ? (
        <p className="text-sm pw-muted">Your egg is keeping warm. It will hatch in about {eggSeconds || 20} seconds, then the fun begins.</p>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          <StatBar compact label="Hunger" value={stats.hunger ?? 0} color="var(--coral)" icon={<PixelGlyph name="food" size={13} />} />
          <StatBar compact label="Energy" value={stats.energy ?? 0} color="var(--gold)" icon={<PixelGlyph name="sun" size={13} />} />
          <StatBar compact label="Happiness" value={stats.happiness ?? 0} color="var(--pink)" icon={<PixelGlyph name="heart" size={13} />} />
          <StatBar compact label="Health" value={stats.health ?? 0} color="var(--mint)" icon={<PixelGlyph name="health" size={13} />} />
        </div>
      )}

      <div className="flex flex-wrap gap-2 mt-auto">
        <Link to={`/play/${pet.id}`} className="pw-btn pw-btn-sm flex-1">
          <PixelGlyph name="paw" size={15} accent="#fff" /> Open room
        </Link>
        <Link to={`/play/${pet.id}/feed`} className="pw-btn pw-btn-secondary pw-btn-sm">
          <PixelGlyph name="food" size={15} /> Feed
        </Link>
        <Link to={`/play/${pet.id}/chat`} className="pw-btn pw-btn-secondary pw-btn-sm" aria-label={`Chat with ${pet.name}`}>
          <PixelGlyph name="chat" size={15} /> Chat
        </Link>
      </div>
    </article>
  );
}
