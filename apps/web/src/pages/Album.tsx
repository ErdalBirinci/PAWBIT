import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CHARACTERS,
  GAMES,
  ITEMS,
  STAGES,
  getCharacter,
  type Stage,
} from '@pawbit/engine';
import { api } from '../lib/api';
import { formatDate } from '../lib/i18n';
import { useApp, useAsync } from '../lib/store';
import { ErrorBox, PageHeader, PageLoader, Pill, Tabs } from '../components/ui';
import { PetCanvas } from '../components/PetCanvas';
import { PixelIcon } from '../components/PixelIcon';
import { PixelGlyph } from '../components/PixelGlyph';

type T = (key: string, vars?: Record<string, string | number>) => string;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function speciesLabel(species: string, t: T): string {
  const key = `adopt.species.${slugify(species)}`;
  const out = t(key);
  return out === key ? species : out;
}

function stageLabel(stage: string, t: T): string {
  const key = `adopt.stage.${stage}`;
  const out = t(key);
  return out === key ? stage : out;
}

function rarityLabel(rarity: string, t: T): string {
  const key = `adopt.rarity.${rarity}`;
  const out = t(key);
  return out === key ? rarity : out;
}

function categoryLabel(category: string, t: T): string {
  const key = `album.category.${category}`;
  const out = t(key);
  return out === key ? category : out;
}

function gameCategoryLabel(category: string, t: T): string {
  const key = `album.gameCategory.${category}`;
  const out = t(key);
  return out === key ? category : out;
}

const COLLECTIBLE_CATEGORIES = ['furniture', 'wallpaper', 'flooring', 'clothing', 'toy', 'collectible'] as const;
const COLLECTIBLE_DEFS = ITEMS.filter((i) => (COLLECTIBLE_CATEGORIES as readonly string[]).includes(i.category));

const GAME_PALETTES: Record<string, [string, string, string]> = {
  'catch-ball': ['#FF8FB3', '#E8506A', '#FFE066'],
  'memory-match': ['#C9B8FF', '#8B6CFF', '#FF8FB8'],
  'whack-a-mole': ['#C98A5B', '#8B5A2B', '#FFE066'],
  'fruit-catcher': ['#FF9B6B', '#E86A4A', '#7CC576'],
  'bubble-pop': ['#7FD8FF', '#4A9EE8', '#FF9AD5'],
  'jump-challenge': ['#6FE7C8', '#2BB0A0', '#FFE066'],
  'pet-racing': ['#FFE066', '#FFB84D', '#8B6CFF'],
  'treasure-hunt': ['#FFD166', '#C98A5B', '#7FD8FF'],
  'puzzle-quest': ['#C9B8FF', '#8B6CFF', '#6FE7C8'],
  'rhythm-dance': ['#FF8FB8', '#E8506A', '#C9B8FF'],
};

const ACHIEVEMENT_PALETTE: [string, string, string] = ['#FFE066', '#FFB84D', '#FF8FB8'];
const LOCKED_PALETTE: [string, string, string] = ['#8D82B5', '#65578A', '#3A3260'];

type AchFilter = 'all' | 'unlocked' | 'locked';

export default function Album() {
  const { t, locale } = useApp();
  const [achFilter, setAchFilter] = useState<AchFilter>('all');

  const state = useAsync(async () => {
    const [petsRes, galleryRes, achRes, invRes, scoresRes] = await Promise.all([
      api<any>('/pets'),
      api<any>('/evolution/gallery'),
      api<any>('/achievements'),
      api<any>('/inventory'),
      api<any>('/games/highscores'),
    ]);
    return {
      pets: petsRes.pets || [],
      gallery: galleryRes.pets || [],
      achievements: achRes.achievements || [],
      achievementTotal: achRes.total ?? (achRes.achievements || []).length,
      items: invRes.items || [],
      scores: scoresRes.highscores || [],
    };
  }, []);

  const ownedCharacterIds = useMemo(() => new Set((state.data?.pets || []).map((p: any) => p.characterId)), [state.data]);
  const filteredAchievements = useMemo(() => {
    const list: any[] = state.data?.achievements || [];
    return list.filter((a) => (achFilter === 'all' ? true : achFilter === 'unlocked' ? !!a.unlockedAt : !a.unlockedAt));
  }, [state.data, achFilter]);

  if (state.loading && !state.data) return <PageLoader label={t('album.loading')} />;
  if (state.error && !state.data) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const d = state.data!;

  const pets: any[] = d.pets;
  const gallery: any[] = d.gallery;
  const achievements: any[] = d.achievements;
  const ownedCollectibles = (d.items as any[]).filter(
    (it) => it.quantity > 0 && (COLLECTIBLE_CATEGORIES as readonly string[]).includes(it.category),
  );
  const scoreByGame = new Map<string, any>((d.scores as any[]).map((s: any) => [s.gameId, s]));
  const gamesPlayed = GAMES.filter((g) => (scoreByGame.get(g.id)?.plays || 0) > 0).length;

  const companionOwned = CHARACTERS.filter((c) => ownedCharacterIds.has(c.id)).length;
  const stageTotal = pets.length * STAGES.length;
  const stageReached = gallery.reduce((sum, g) => sum + STAGES.indexOf(g.stage as Stage) + 1, 0);
  const achievementsUnlocked = achievements.filter((a) => !!a.unlockedAt).length;
  const achievementTotal = d.achievementTotal || achievements.length;
  const collectibleTotal = COLLECTIBLE_DEFS.length;

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow={t('album.eyebrow')}
        title={t('album.title')}
        subtitle={t('album.subtitle')}
        actions={
          <>
            <Pill tone="gold"><PixelGlyph name="star" size={13} /> {t('album.companionsCount', { owned: companionOwned, total: CHARACTERS.length })}</Pill>
            <Pill tone="lav"><PixelGlyph name="sparkles" size={13} /> {t('album.achievementsCount', { unlocked: achievementsUnlocked, total: achievementTotal })}</Pill>
            <Link to="/adopt" className="pw-btn pw-btn-secondary pw-btn-sm">{t('album.adoptFriend')}</Link>
          </>
        }
      />

      {/* Album progress */}
      <section className="pw-card p-4 sm:p-5 mb-8" aria-label={t('album.progress')}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-display font-semibold text-xl flex items-center gap-2">
            <PixelGlyph name="star" size={19} /> {t('album.progress')}
          </h2>
          <span className="pw-chip pw-chip-gold">
            {t('album.stickersPlaced', {
              count: companionOwned + stageReached + achievementsUnlocked + ownedCollectibles.length + gamesPlayed,
            })}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ProgressCell label={t('album.progress.companions')} value={companionOwned} total={CHARACTERS.length} color="var(--pink)" />
          <ProgressCell
            label={t('album.progress.stages')}
            value={stageReached}
            total={stageTotal}
            color="var(--gold)"
            emptyText={t('album.progress.stagesEmpty')}
          />
          <ProgressCell label={t('album.progress.arcade')} value={gamesPlayed} total={GAMES.length} color="var(--mint)" />
        </div>
      </section>

      {/* Companion stickers */}
      <section className="mb-10" aria-labelledby="album-companions">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <h2 id="album-companions" className="font-display font-semibold text-2xl flex items-center gap-2">
              <PixelGlyph name="paw" size={21} /> {t('album.companions.title')}
            </h2>
            <p className="pw-muted text-sm mt-1">{t('album.companions.sub')}</p>
          </div>
          <Link to="/pets" className="pw-btn pw-btn-secondary pw-btn-sm">{t('album.companions.myPets')}</Link>
        </div>
        <div className="pw-sticker-grid">
          {CHARACTERS.map((c) => {
            const mine = pets.find((p: any) => p.characterId === c.id);
            const owned = !!mine;
            return (
              <article
                key={c.id}
                className={`pw-sticker text-center flex flex-col items-center gap-2 ${owned ? 'pw-sticker-shine' : 'pw-sticker-locked'}`}
                style={owned ? { borderColor: c.palette.accent } : undefined}
              >
                <span className="absolute top-2 left-2 pw-chip !px-2 !py-0.5 !text-[9px] uppercase">{rarityLabel(c.rarity, t)}</span>
                {owned ? (
                  <span className="absolute top-2 right-2 w-5 h-5 rounded-md grid place-items-center bg-[var(--mint)] text-[#06281f]" title={t('album.adopted')}>
                    <PixelGlyph name="check" size={12} accent="#06281f" />
                  </span>
                ) : (
                  <span className="absolute top-2 right-2 w-5 h-5 rounded-md grid place-items-center bg-[var(--surface-2)] border" style={{ borderColor: 'var(--border)' }} title={t('album.notAdopted')}>
                    <PixelGlyph name="lock" size={12} />
                  </span>
                )}
                <div
                  className="w-full rounded-xl grid place-items-center pt-5 pb-1"
                  style={{ background: `radial-gradient(circle at 50% 60%, ${c.palette.accent}33, transparent 68%)` }}
                >
                  <PetCanvas
                    characterId={c.id}
                    stage={owned ? mine.stage : 'child'}
                    branchId={owned ? mine.branch : null}
                    equipped={owned ? mine.equipped || [] : []}
                    size={86}
                    particles={false}
                    reducedMotion
                    title={owned ? t('album.petTitleOwned', { pet: mine.name, character: c.name }) : t('album.petTitleLocked', { name: c.name })}
                  />
                </div>
                <div>
                  <h3 className="font-display font-semibold text-base leading-tight">{c.name}</h3>
                  <p className="text-[11px] pw-muted capitalize">{speciesLabel(c.species, t)}</p>
                </div>
                {owned ? (
                  <div className="flex flex-col items-center gap-1.5 mt-auto w-full">
                    <span className="pw-chip pw-chip-mint !text-[10px] capitalize">
                      {t('album.stageLevel', { stage: stageLabel(mine.stage, t), level: mine.level })}
                    </span>
                    <Link to={`/play/${mine.id}`} className="pw-btn pw-btn-secondary pw-btn-sm w-full !py-1 text-[12px]">
                      {t('album.openPet', { name: mine.name })}
                    </Link>
                  </div>
                ) : (
                  <Link to={`/adopt?pick=${c.id}`} className="pw-btn pw-btn-secondary pw-btn-sm w-full !py-1 text-[12px] mt-auto">
                    {t('album.adoptName', { name: c.name })}
                  </Link>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Growth stages per pet */}
      <section className="mb-10" aria-labelledby="album-growth">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <h2 id="album-growth" className="font-display font-semibold text-2xl flex items-center gap-2">
              <PixelGlyph name="evolve" size={21} /> {t('album.growth.title')}
            </h2>
            <p className="pw-muted text-sm mt-1">
              {pets.length === 0
                ? t('album.growth.emptyDesc')
                : t('album.growth.desc', { reached: stageReached, total: stageTotal })}
            </p>
          </div>
        </div>
        {gallery.length === 0 ? (
          <div className="pw-card p-8 text-center">
            <div className="w-16 h-16 mx-auto rounded-xl grid place-items-center mb-3" style={{ background: 'var(--surface-3)' }}>
              <PixelGlyph name="evolve" size={32} />
            </div>
            <p className="font-bold text-lg">{t('album.growth.emptyTitle')}</p>
            <p className="pw-muted text-sm mt-1 max-w-md mx-auto">{t('album.growth.emptySub')}</p>
            <Link to="/adopt" className="pw-btn mt-4"><PixelGlyph name="heart" size={15} /> {t('album.growth.adopt')}</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {gallery.map((g) => {
              const character = getCharacter(g.characterId);
              const curIdx = STAGES.indexOf(g.stage as Stage);
              const currentBranch = (g.branches || []).find((b: any) => b.id === g.branch);
              return (
                <article key={g.petId} className="pw-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <PetCanvas
                        characterId={g.characterId}
                        stage={g.stage as Stage}
                        branchId={g.branch}
                        size={46}
                        particles={false}
                        reducedMotion
                        title={g.name}
                      />
                      <div className="min-w-0">
                        <h3 className="font-display font-semibold text-lg leading-tight truncate">{g.name}</h3>
                        <p className="text-[11px] pw-muted truncate">
                          {character.name} · Lv {g.level}
                          {currentBranch ? ` · ${t('album.growth.branch', { branch: currentBranch.title })}` : ''}
                        </p>
                      </div>
                    </div>
                    <Pill tone="mint" className="!text-[10px] capitalize">
                      {t('album.growth.stages', { current: curIdx + 1, total: STAGES.length })}
                    </Pill>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {STAGES.map((s, i) => {
                      const reached = i <= curIdx;
                      const isCurrent = i === curIdx;
                      return (
                        <div
                          key={s}
                          className="relative rounded-lg border-2 p-1.5 pt-2 text-center"
                          style={{
                            borderColor: isCurrent ? 'var(--gold)' : 'var(--border)',
                            background: reached ? `radial-gradient(circle at 50% 55%, ${character.palette.accent}2e, transparent 70%)` : 'var(--surface)',
                          }}
                        >
                          {isCurrent && <span className="absolute -top-2 left-1/2 -translate-x-1/2 pw-chip pw-chip-gold !px-1.5 !py-0 !text-[8px]">{t('album.growth.now')}</span>}
                          <div className="grid place-items-center h-[58px]">
                            <PetCanvas
                              characterId={g.characterId}
                              stage={s}
                              branchId={reached && (s === 'adult' || s === 'legendary') ? g.branch : null}
                              size={52}
                              particles={false}
                              reducedMotion
                              title={t(reached ? 'album.growth.stageTitleReached' : 'album.growth.stageTitleLocked', { stage: stageLabel(s, t) })}
                            />
                          </div>
                          <p className="text-[9px] font-bold capitalize mt-0.5 flex items-center justify-center gap-1">
                            {reached ? <PixelGlyph name="check" size={9} /> : <PixelGlyph name="lock" size={9} />}
                            {stageLabel(s, t)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-3">
                    <span className="text-[10px] pw-faint font-bold mr-0.5">{t('album.growth.branches')}</span>
                    {(g.branches || []).map((b: any) => (
                      <span
                        key={b.id}
                        className={`pw-chip !text-[10px] ${g.branch === b.id ? 'pw-chip-gold' : ''}`}
                        title={b.description}
                      >
                        {b.title}
                        {g.branch === b.id ? ` · ${t('album.growth.chosen')}` : ''}
                      </span>
                    ))}
                    <Link to={`/play/${g.petId}/evolution`} className="text-[11px] font-extrabold text-[var(--lav)] hover:underline ml-auto">
                      {t('album.growth.evolutionDetails')}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Achievement stickers */}
      <section className="mb-10" aria-labelledby="album-achievements">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <h2 id="album-achievements" className="font-display font-semibold text-2xl flex items-center gap-2">
              <PixelGlyph name="sparkles" size={21} /> {t('album.achievements.title')}
            </h2>
            <p className="pw-muted text-sm mt-1">
              {t('album.achievements.sub', { unlocked: achievementsUnlocked, total: achievementTotal })}
            </p>
          </div>
          <Tabs
            active={achFilter}
            onChange={setAchFilter}
            tabs={[
              { id: 'all', label: t('album.tab.all'), count: achievementTotal },
              { id: 'unlocked', label: t('album.tab.unlocked'), count: achievementsUnlocked },
              { id: 'locked', label: t('album.tab.locked'), count: achievementTotal - achievementsUnlocked },
            ]}
          />
        </div>
        {filteredAchievements.length === 0 ? (
          <div className="pw-card p-8 text-center">
            <p className="pw-muted text-sm">
              {achFilter === 'unlocked'
                ? t('album.achievements.emptyUnlocked')
                : achFilter === 'locked'
                  ? t('album.achievements.emptyLocked')
                  : t('album.achievements.emptyAll')}
            </p>
          </div>
        ) : (
          <div className="pw-sticker-grid">
            {filteredAchievements.map((a) => {
              const unlocked = !!a.unlockedAt;
              return (
                <article
                  key={a.id}
                  className={`pw-sticker flex flex-col gap-2 ${unlocked ? 'pw-sticker-shine' : 'pw-sticker-locked'}`}
                  style={unlocked ? { borderColor: 'rgba(255,209,102,.55)' } : undefined}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="w-14 h-14 rounded-xl grid place-items-center shrink-0"
                      style={{
                        background: unlocked ? 'radial-gradient(circle, rgba(255,209,102,.3), transparent 72%)' : 'var(--surface)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <PixelIcon
                        icon={a.icon || 'trophy'}
                        palette={unlocked ? ACHIEVEMENT_PALETTE : LOCKED_PALETTE}
                        size={38}
                        title={a.name}
                        dim={!unlocked}
                      />
                    </div>
                    <span
                      className="w-7 h-7 rounded-md grid place-items-center shrink-0 border"
                      style={{
                        borderColor: unlocked ? 'rgba(111,231,200,.5)' : 'var(--border)',
                        background: unlocked ? 'rgba(111,231,200,.16)' : 'var(--surface-2)',
                        color: unlocked ? 'var(--mint)' : 'var(--faint)',
                      }}
                      title={unlocked ? t('album.tab.unlocked') : t('album.tab.locked')}
                    >
                      <PixelGlyph name={unlocked ? 'check' : 'lock'} size={14} />
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-base leading-tight">{a.name}</h3>
                    <p className="pw-muted text-[11px] mt-1 leading-snug">{a.description}</p>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-auto pt-1">
                    {a.scope === 'character' && a.characterId && (
                      <span className="pw-chip pw-chip-pink !text-[9px]">
                        {t('album.achievements.personal', { character: getCharacter(a.characterId).name })}
                      </span>
                    )}
                    {a.coins > 0 && <span className="pw-chip pw-chip-gold !text-[9px]">{t('album.achievements.coins', { coins: a.coins })}</span>}
                    {a.gems > 0 && <span className="pw-chip pw-chip-lav !text-[9px]">{t('album.achievements.gems', { gems: a.gems })}</span>}
                  </div>
                  <p className={`text-[10px] font-bold ${unlocked ? 'text-[var(--mint)]' : 'pw-faint'}`}>
                    {unlocked
                      ? t('album.achievements.unlockedOn', { date: formatDate(a.unlockedAt, locale) })
                      : t('album.achievements.sealed')}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Room collectibles & game badges */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <section aria-labelledby="album-collectibles">
          <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
            <div>
              <h2 id="album-collectibles" className="font-display font-semibold text-2xl flex items-center gap-2">
                <PixelGlyph name="room" size={21} /> {t('album.collectibles.title')}
              </h2>
              <p className="pw-muted text-sm mt-1">
                {t('album.collectibles.sub', { owned: ownedCollectibles.length, total: collectibleTotal })}
              </p>
            </div>
            <Link to="/shop" className="pw-btn pw-btn-secondary pw-btn-sm">{t('album.collectibles.visitShop')}</Link>
          </div>
          {ownedCollectibles.length === 0 ? (
            <div className="pw-card p-6 text-center">
              <PixelGlyph name="gift" size={28} className="mx-auto mb-2" />
              <p className="font-bold">{t('album.collectibles.emptyTitle')}</p>
              <p className="pw-muted text-sm mt-1">{t('album.collectibles.emptySub')}</p>
              <Link to="/shop/furniture" className="pw-btn pw-btn-sm mt-3">{t('album.collectibles.browse')}</Link>
            </div>
          ) : (
            <div className="pw-sticker-grid">
              {ownedCollectibles.map((it) => (
                <article key={it.id} className="pw-sticker pw-sticker-shine flex items-center gap-2.5 !p-2.5">
                  <div
                    className="w-12 h-12 rounded-lg grid place-items-center shrink-0"
                    style={{ background: `radial-gradient(circle, ${it.palette?.[0] || '#C9B8FF'}33, transparent 70%), var(--surface)` }}
                  >
                    <PixelIcon icon={it.icon} palette={it.palette} size={38} title={it.name} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs leading-tight truncate">{it.name}</h3>
                    <p className="text-[10px] pw-muted capitalize truncate">
                      {categoryLabel(it.category, t)} · {rarityLabel(it.rarity, t)}
                      {it.quantity > 1 ? ` · ×${it.quantity}` : ''}
                    </p>
                    {(it.equippedBy || []).length > 0 && (
                      <p className="text-[10px] text-[var(--pink)] font-bold truncate">
                        {t('album.collectibles.wornBy', { pet: it.equippedBy[0].petName })}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="album-games">
          <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
            <div>
              <h2 id="album-games" className="font-display font-semibold text-2xl flex items-center gap-2">
                <PixelGlyph name="gamepad" size={21} /> {t('album.games.title')}
              </h2>
              <p className="pw-muted text-sm mt-1">
                {t('album.games.sub', { played: gamesPlayed, total: GAMES.length })}
              </p>
            </div>
            <Link to="/arcade" className="pw-btn pw-btn-secondary pw-btn-sm">{t('album.games.openArcade')}</Link>
          </div>
          <div className="pw-sticker-grid">
            {GAMES.map((g) => {
              const score = scoreByGame.get(g.id);
              const played = (score?.plays || 0) > 0;
              const palette = GAME_PALETTES[g.id] || ['#C9B8FF', '#8B6CFF', '#FF8FB8'];
              return (
                <article
                  key={g.id}
                  className={`pw-sticker text-center flex flex-col items-center gap-1.5 ${played ? 'pw-sticker-shine' : 'pw-sticker-locked'}`}
                  style={played ? { borderColor: palette[1] } : undefined}
                >
                  <span className="absolute top-2 right-2 w-5 h-5 rounded-md grid place-items-center border" style={{ borderColor: 'var(--border)', background: 'var(--surface-2)', color: played ? 'var(--mint)' : 'var(--faint)' }}>
                    <PixelGlyph name={played ? 'check' : 'lock'} size={11} />
                  </span>
                  <div className="pt-3">
                    <PixelIcon icon={g.icon} palette={played ? palette : LOCKED_PALETTE} size={50} title={g.name} dim={!played} />
                  </div>
                  <h3 className="font-display font-semibold text-sm leading-tight">{g.name}</h3>
                  <p className="text-[10px] pw-muted capitalize">{gameCategoryLabel(g.category, t)}</p>
                  <p className={`text-[10px] font-bold ${played ? 'text-[var(--gold)]' : 'pw-faint'}`}>
                    {played
                      ? t(score.plays === 1 ? 'album.games.bestOne' : 'album.games.bestMany', {
                          best: score.best,
                          plays: score.plays,
                        })
                      : t('album.games.notPlayed')}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      <div className="pw-card mt-8 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <p className="text-sm pw-muted">
          <PixelGlyph name="heart" size={14} className="mr-1.5" /> {t('album.footer.note')}
        </p>
        <Link to="/friends" className="pw-btn pw-btn-secondary pw-btn-sm shrink-0">{t('album.footer.postcardStudio')}</Link>
      </div>
    </div>
  );
}

function ProgressCell({
  label,
  value,
  total,
  color,
  emptyText,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
  emptyText?: string;
}) {
  const pct = total > 0 ? Math.min(100, (value / total) * 100) : 0;
  return (
    <div className="pw-panel p-3.5">
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <span className="pw-muted">{label}</span>
        <span className="tabular-nums" style={{ color }}>{value}/{total}</span>
      </div>
      <div className="mt-2">
        <div className="pw-bar" style={{ height: 10 }} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={value}>
          <div className="pw-bar-fill" style={{ width: `${pct}%`, ['--bar-color' as any]: color }} />
        </div>
      </div>
      {emptyText && value === 0 && <p className="text-[10px] pw-faint mt-1.5">{emptyText}</p>}
    </div>
  );
}
