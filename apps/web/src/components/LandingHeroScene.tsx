import { useEffect, useRef, useState } from 'react';
import { getCharacter, type PetAnimation, type Stage, type UIGlyphName } from '@pawbit/engine';
import { HabitatRoom } from './HabitatRoom';
import { PixelGlyph } from './PixelGlyph';
import { StatBar } from './ui';
import { useApp } from '../lib/store';

type FriendId = 'fixo' | 'mochi' | 'lumi';
type CareKind = 'water' | 'feed' | 'play';

const FRIENDS: { id: FriendId; stage: Stage; bond: number }[] = [
  { id: 'fixo', stage: 'teen', bond: 62 },
  { id: 'mochi', stage: 'child', bond: 54 },
  { id: 'lumi', stage: 'child', bond: 58 },
];

const CARE: Record<
  CareKind,
  { labelKey: string; glyph: UIGlyphName; anim: PetAnimation; bubbleKey: string; gain: number; accent: string; statKey: string }
> = {
  water: { labelKey: 'lp.hero.water', glyph: 'water', anim: 'happy', bubbleKey: 'lp.hero.waterBubble', gain: 8, accent: 'var(--sky)', statKey: 'lp.hero.thirst' },
  feed: { labelKey: 'lp.hero.feed', glyph: 'food', anim: 'eat', bubbleKey: 'lp.hero.feedBubble', gain: 10, accent: 'var(--gold)', statKey: 'lp.hero.hunger' },
  play: { labelKey: 'lp.hero.play', glyph: 'play', anim: 'play', bubbleKey: 'lp.hero.playBubble', gain: 11, accent: 'var(--pink)', statKey: 'lp.hero.joy' },
};

const HABITAT = {
  wallpaper: 'wall-starlight',
  flooring: 'floor-wood',
  placed: ['window', 'cozy-mat', 'lamp', 'bookcase', 'leafy-plant'],
};

interface Burst {
  id: number;
  kind: CareKind;
  gain: number;
}

const PARTICLES = [
  { x: 24, dx: -42, dy: -78, rot: -18, d: 950, delay: 0 },
  { x: 38, dx: -18, dy: -112, rot: 12, d: 1100, delay: 70 },
  { x: 50, dx: 4, dy: -128, rot: 0, d: 1000, delay: 30 },
  { x: 62, dx: 24, dy: -108, rot: 16, d: 1150, delay: 90 },
  { x: 74, dx: 46, dy: -80, rot: -10, d: 980, delay: 40 },
  { x: 44, dx: -30, dy: -62, rot: 20, d: 900, delay: 130 },
  { x: 58, dx: 32, dy: -64, rot: -16, d: 920, delay: 110 },
];

export function LandingHeroScene() {
  const { t } = useApp();
  const [friendId, setFriendId] = useState<FriendId>('fixo');
  const [bond, setBond] = useState(62);
  const [anim, setAnim] = useState<PetAnimation>('idle');
  const [bubble, setBubble] = useState<string | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null);
  const [reactionCount, setReactionCount] = useState(0);
  const [night, setNight] = useState(false);
  const burstId = useRef(0);
  const animTimer = useRef<number | null>(null);
  const bubbleTimer = useRef<number | null>(null);

  const friend = FRIENDS.find((f) => f.id === friendId) || FRIENDS[0];
  const character = getCharacter(friendId);

  useEffect(() => {
    return () => {
      if (animTimer.current) window.clearTimeout(animTimer.current);
      if (bubbleTimer.current) window.clearTimeout(bubbleTimer.current);
    };
  }, []);

  function chooseFriend(id: FriendId) {
    const next = FRIENDS.find((f) => f.id === id) || FRIENDS[0];
    setFriendId(next.id);
    setBond(next.bond);
    setAnim('idle');
    setBubble(null);
    setBurst(null);
    setReactionCount(0);
  }

  function care(kind: CareKind) {
    const action = CARE[kind];
    if (animTimer.current) window.clearTimeout(animTimer.current);
    if (bubbleTimer.current) window.clearTimeout(bubbleTimer.current);
    setAnim(action.anim);
    setBubble(t(action.bubbleKey));
    setBond((prev) => Math.min(100, prev + action.gain));
    burstId.current += 1;
    setBurst({ id: burstId.current, kind, gain: action.gain });
    setReactionCount((n) => n + 1);
    animTimer.current = window.setTimeout(() => setAnim('idle'), 2200);
    bubbleTimer.current = window.setTimeout(() => setBubble(null), 3600);
  }

  const careAction = burst ? CARE[burst.kind] : null;

  return (
    <div className="relative w-full max-w-[560px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('lp.hero.chooseCompanion')}>
          {FRIENDS.map((f) => {
            const active = f.id === friendId;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => chooseFriend(f.id)}
                className={`pw-adopt-step ${active ? 'pw-adopt-step-active !font-pixel' : ''}`}
              >
                <PixelGlyph name="paw" size={13} accent="#fff" />
                {getCharacter(f.id).name}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          aria-pressed={night}
          onClick={() => setNight((v) => !v)}
          className="pw-icon-btn !w-9 !h-9"
          aria-label={night ? t('lp.hero.toDayAria') : t('lp.hero.toNightAria')}
          title={night ? t('lp.hero.daytime') : t('lp.hero.nightTime')}
        >
          <PixelGlyph name={night ? 'sun' : 'moon'} size={17} />
        </button>
      </div>

      <HabitatRoom
        habitat={HABITAT}
        pet={{ characterId: friendId, stage: friend.stage, animation: anim }}
        petSize={188}
        night={night}
        className="shadow-xl"
        overlay={
          <>
            <div className="absolute top-3 left-3 right-3 z-20 flex items-start justify-between gap-2 pointer-events-none">
              <div className="pw-chip pw-scene-chip">
                <PixelGlyph name="heart" size={13} accent="#fff" /> {character.title}
              </div>
              <div className="pw-chip pw-scene-chip">
                <PixelGlyph name="sparkles" size={13} accent="var(--gold)" /> {night ? t('lp.hero.cozyNight') : t('lp.hero.sunnyRoom')}
              </div>
            </div>

            {bubble && (
              <div className="absolute left-1/2 -translate-x-1/2 top-[19%] z-30 w-[84%] max-w-[330px] pw-anim-pop pointer-events-none">
                <div className="pw-scene-bubble">{bubble}</div>
              </div>
            )}

            {burst && careAction && (
              <div className="pw-fx-layer" key={burst.id} aria-hidden>
                <div className="pw-fx-ring" />
                <div
                  className="pw-fx-particle"
                  style={{
                    ['--fx-x' as string]: '80%',
                    ['--fx-y' as string]: '74%',
                    ['--fx-dx' as string]: '-20px',
                    ['--fx-dy' as string]: '-16px',
                    ['--fx-rot' as string]: '-12deg',
                    ['--fx-duration' as string]: '1200ms',
                    animationDelay: '0ms',
                  }}
                >
                  <PixelGlyph name="heart" size={28} accent="var(--pink)" />
                </div>
                {PARTICLES.map((p, i) => (
                  <div
                    key={i}
                    className="pw-fx-particle"
                    style={{
                      ['--fx-x' as string]: `${p.x}%`,
                      ['--fx-y' as string]: '46%',
                      ['--fx-dx' as string]: `${p.dx}px`,
                      ['--fx-dy' as string]: `${p.dy}px`,
                      ['--fx-rot' as string]: `${p.rot}deg`,
                      ['--fx-duration' as string]: `${p.d}ms`,
                      animationDelay: `${p.delay}ms`,
                    }}
                  >
                    {i % 3 === 0 ? (
                      <PixelGlyph name={careAction.glyph} size={20} accent={careAction.accent} />
                    ) : i % 3 === 1 ? (
                      <PixelGlyph name="heart" size={18} accent="var(--pink)" />
                    ) : (
                      <PixelGlyph name="sparkles" size={18} accent="var(--gold)" />
                    )}
                  </div>
                ))}
                <div className="pw-fx-chip">+{burst.gain} {t(careAction.statKey)}</div>
              </div>
            )}

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
              <span className="pw-chip pw-scene-chip">
                <PixelGlyph name="star" size={13} accent="var(--gold)" /> {t('lp.hero.petLevel', { name: character.name, level: 7 + reactionCount })}
              </span>
            </div>
          </>
        }
      />

      <div className="pw-card p-3 sm:p-4 mt-4">
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(CARE) as CareKind[]).map((kind) => {
            const action = CARE[kind];
            return (
              <button
                key={kind}
                type="button"
                onClick={() => care(kind)}
                className="pw-btn pw-btn-secondary !flex-col !gap-1 !rounded-[10px] !px-2 !py-2.5 text-xs sm:text-sm"
                aria-label={`${t(action.labelKey)} ${character.name}`}
              >
                <PixelGlyph name={action.glyph} size={22} accent={action.accent} />
                {t(action.labelKey)}
              </button>
            );
          })}
        </div>
        <div className="mt-3">
          <StatBar label={t('lp.hero.bond', { name: character.name })} value={bond} color="var(--pink)" compact />
        </div>
        <p className="text-[11px] pw-muted mt-2 text-center" aria-live="polite">
          {reactionCount === 0
            ? t('lp.hero.tryCare', { name: character.name })
            : t(reactionCount === 1 ? 'lp.hero.reactedOne' : 'lp.hero.reactedMany', {
                name: character.name,
                mood: t(bond >= 90 ? 'lp.hero.moodHigh' : 'lp.hero.moodHappy'),
                count: reactionCount,
              })}
        </p>
      </div>
    </div>
  );
}
