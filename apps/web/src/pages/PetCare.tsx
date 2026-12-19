import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Brain,
  Check,
  Clock,
  Droplets,
  Heart,
  HeartPulse,
  Moon,
  ShowerHead,
  Sparkles,
  Star,
  Sunrise,
  Utensils,
  Zap,
} from 'lucide-react';
import { getCharacter, getWarnings } from '@pawbit/engine';
import { api, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { usePet } from '../lib/usePet';
import { PetSubNav } from '../components/PetSubNav';
import { HabitatRoom } from '../components/HabitatRoom';
import { PetCanvas } from '../components/PetCanvas';
import { PixelIcon } from '../components/PixelIcon';
import { ErrorBox, PageHeader, PageLoader, Pill, ProgressRing, Spinner, StatBar } from '../components/ui';
import { MOOD_LABEL, petMoodKey } from '../components/PetCard';

type Mode = 'status' | 'feed' | 'health' | 'sleep';

const TITLES: Record<Mode, { eyebrowKey: string; subtitleKey: string }> = {
  status: { eyebrowKey: 'care.title.status.eyebrow', subtitleKey: 'care.title.status.subtitle' },
  feed: { eyebrowKey: 'care.title.feed.eyebrow', subtitleKey: 'care.title.feed.subtitle' },
  health: { eyebrowKey: 'care.title.health.eyebrow', subtitleKey: 'care.title.health.subtitle' },
  sleep: { eyebrowKey: 'care.title.sleep.eyebrow', subtitleKey: 'care.title.sleep.subtitle' },
};

const NEED_ROWS = [
  { key: 'hunger', labelKey: 'shared.need.hunger', color: 'var(--coral)', icon: Utensils },
  { key: 'thirst', labelKey: 'shared.need.thirst', color: 'var(--sky)', icon: Droplets },
  { key: 'happiness', labelKey: 'shared.need.happiness', color: 'var(--pink)', icon: Heart },
  { key: 'energy', labelKey: 'shared.need.energy', color: 'var(--gold)', icon: Sparkles },
  { key: 'health', labelKey: 'shared.need.health', color: 'var(--mint)', icon: HeartPulse },
  { key: 'hygiene', labelKey: 'shared.need.hygiene', color: 'var(--lav)', icon: ShowerHead },
];

const GROWTH_ROWS = [
  { key: 'friendship', labelKey: 'shared.growth.friendship', color: 'var(--pink)', icon: Heart },
  { key: 'intelligence', labelKey: 'shared.growth.intelligence', color: 'var(--sky)', icon: Brain },
  { key: 'discipline', labelKey: 'shared.growth.discipline', color: 'var(--lav)', icon: Star },
];

const AFFINITY_LABEL: Record<string, string> = {
  care: 'shared.affinity.care',
  play: 'shared.affinity.play',
  explore: 'shared.affinity.explore',
  learn: 'shared.affinity.learn',
  social: 'shared.affinity.social',
  art: 'shared.affinity.art',
};

export default function PetCare({ mode }: { mode: Mode }) {
  const { petId = '' } = useParams();
  const { toast, refresh, t, locale } = useApp();
  const { data, error, loading, reload, act } = usePet(petId);
  const inv = useAsync<{ foods: any[]; items: any[] }>(() => api('/inventory'), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [selectedFood, setSelectedFood] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reaction, setReaction] = useState<string | null>(null);

  const label = (key: string, fallback: string) => {
    const value = t(key);
    return value === key ? fallback : value;
  };
  if (loading && !data) return <PageLoader label={t('care.loading')} />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <ErrorBox message={t('ui.companionNotFound')} onRetry={reload} />;

  const { pet, habitat, equipped, localHour } = data;
  const character = getCharacter(pet.characterId);
  const stats = pet.stats;
  const warnings = pet.stage === 'egg' ? [] : getWarnings(pet);
  const moodKey = petMoodKey(pet);
  const moodLabel = label(`shared.mood.${moodKey}`, (MOOD_LABEL[moodKey] || { label: moodKey }).label);
  const stageLabel = label(`shared.stage.${pet.stage}`, pet.stage);
  const reactionLabel = (value: string) => label(`care.reaction.${value}`, value);

  async function doAct(action: string, extra: Record<string, unknown> = {}, key = action) {
    if (busy) return;
    setBusy(key);
    setMessage(null);
    try {
      const res = await act({ action, ...extra });
      if (res.ok) {
        setMessage(res.message || t('ui.done'));
        setReaction(res.reaction || null);
        const bits = [
          res.xpGained ? t('ui.xpGain', { count: res.xpGained }) : '',
          res.coinsGained ? t('ui.coinsGain', { count: res.coinsGained }) : '',
        ].filter(Boolean);
        toast(`${res.message || t('ui.done')}${bits.length ? ' ' + bits.join(', ') : ''}`, 'success');
        for (const a of res.achievements || []) {
          const gems = a.gems ? `, ${t('ui.gemsGain', { count: a.gems })}` : '';
          toast(t('ui.achievementToast', { name: a.name, coins: a.coins || 0, xp: a.xp || 0, gems }), 'achievement', t('ui.achievementUnlocked'));
        }
        void refresh();
      } else {
        toast(res.message || t('ui.notPossible'), 'info');
        setMessage(res.message || null);
      }
      if (res.evolvedTo) {
        toast(t('ui.evolved', { name: pet.name, stage: label(`shared.stage.${res.evolvedTo}`, res.evolvedTo) }), 'achievement', t('ui.evolution'));
      }
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      if (action === 'feed' || action === 'medicine') inv.reload();
      setBusy(null);
    }
  }

  const petHeader = (
    <>
      <PageHeader
        eyebrow={`${t(TITLES[mode].eyebrowKey)} · ${character.name}`}
        title={mode === 'status' ? t('care.statusTitle', { name: pet.name }) : mode === 'feed' ? t('care.feedTitle', { name: pet.name }) : mode === 'health' ? t('care.healthTitle') : t('care.sleepTitle', { name: pet.name })}
        subtitle={t(TITLES[mode].subtitleKey)}
        actions={
          <>
            <div className="flex items-center gap-2 pw-panel !rounded-2xl px-2 py-1">
              <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={equipped} sleeping={pet.sleeping} size={38} particles={false} title={pet.name} />
              <span className="text-xs font-extrabold pr-1.5">{t('care.petLevel', { name: pet.name, level: pet.level })}</span>
            </div>
            <Pill tone="lav">{moodLabel}</Pill>
          </>
        }
      />
      <PetSubNav petId={petId} />
      {message && (
        <div className="pw-card p-3.5 mb-4 flex items-center gap-3 pw-anim-pop" role="status">
          <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={equipped} size={44} animation={reaction === 'love' ? 'love' : 'happy'} particles={false} title={pet.name} />
          <p className="text-sm font-bold flex-1">{message}</p>
          {reaction && <Pill tone={reaction === 'love' ? 'pink' : reaction === 'dislike' ? 'danger' : reaction === 'full' ? 'gold' : 'mint'}>{reactionLabel(reaction)}</Pill>}
        </div>
      )}
    </>
  );

  if (pet.stage === 'egg') {
    return (
      <div className="pw-page">
        {petHeader}
        <div className="pw-card p-8 text-center">
          <div className="grid place-items-center mb-3">
            <PetCanvas characterId={pet.characterId} stage="egg" size={170} title={t('ui.egg')} />
          </div>
          <h2 className="font-display font-semibold text-2xl">{t('ui.eggStill', { name: pet.name })}</h2>
          <p className="pw-muted text-sm mt-2 max-w-md mx-auto">{t('ui.eggInfo')}</p>
          <Link to={`/play/${petId}`} className="pw-btn mt-5">{t('ui.backToRoom')} <ArrowRight size={15} /></Link>
        </div>
      </div>
    );
  }

  // ── STATUS ──────────────────────────────────────────────────────
  if (mode === 'status') {
    const counts = pet.careCounts || {};
    const affinity = pet.affinity || {};
    return (
      <div className="pw-page">
        {petHeader}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-5 items-start">
          <div className="pw-card p-5">
            <div className="rounded-3xl p-4 grid place-items-center mb-4" style={{ background: `radial-gradient(circle at 50% 55%, ${character.palette.accent}30, transparent 65%), var(--surface)` }}>
              <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={equipped} sleeping={pet.sleeping} animation={pet.sleeping ? 'sleep' : warnings.length ? 'sad' : 'happy'} size={200} title={pet.name} />
            </div>
            <h2 className="font-display font-semibold text-2xl text-center">{pet.name}</h2>
            <p className="pw-muted text-sm text-center mt-0.5">{t('ui.characterLine', { name: character.name, species: character.species, title: character.title })}</p>
            <div className="flex flex-wrap justify-center gap-1.5 mt-3">
              <Pill tone="lav" className="capitalize">{stageLabel}</Pill>
              <Pill>{t('ui.levelShort', { level: pet.level })}</Pill>
              {pet.branch && <Pill tone="pink">{character.branches.find((b) => b.id === pet.branch)?.title || pet.branch}</Pill>}
              <Pill tone={pet.sick ? 'danger' : 'mint'}>{pet.sick ? t('shared.mood.sick') : pet.sleeping ? t('shared.mood.sleeping') : moodLabel}</Pill>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-5 text-center">
              <div className="pw-panel p-2.5">
                <p className="pw-faint text-[10px] font-bold">{t('care.ageLabel')}</p>
                <p className="font-display font-semibold text-lg">{data.ageHours < 1 ? '<1h' : `${Math.floor(data.ageHours)}h`}</p>
              </div>
              <div className="pw-panel p-2.5">
                <p className="pw-faint text-[10px] font-bold">{t('care.careScoreLabel')}</p>
                <p className="font-display font-semibold text-lg">{Math.round(pet.careScore)}</p>
              </div>
              <div className="pw-panel p-2.5">
                <p className="pw-faint text-[10px] font-bold">{t('care.xpLabel')}</p>
                <p className="font-display font-semibold text-lg">{pet.experience}</p>
              </div>
            </div>
            <div className="pw-panel p-3.5 mt-4">
              <p className="text-sm font-bold flex items-center gap-1.5"><Sparkles size={15} className="text-[var(--gold)]" /> {character.ability.name}</p>
              <p className="text-xs pw-muted mt-1">{character.ability.description}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><Activity size={18} className="text-[var(--lav)]" /> {t('care.coreNeeds')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                {NEED_ROWS.map((row) => (
                  <StatBar key={row.key} label={t(row.labelKey)} value={stats[row.key]} color={row.color} icon={<row.icon size={12} />} />
                ))}
              </div>
            </div>

            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-3">{t('care.growthAttributes')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {GROWTH_ROWS.map((row) => (
                  <StatBar key={row.key} label={t(row.labelKey)} value={stats[row.key]} color={row.color} icon={<row.icon size={12} />} />
                ))}
              </div>
              <hr className="pw-divider" />
              <p className="pw-eyebrow mb-2">{t('care.affinities')}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                {Object.keys(AFFINITY_LABEL).map((k) => (
                  <StatBar key={k} compact label={t(AFFINITY_LABEL[k])} value={affinity[k] ?? 0} color="var(--lav)" />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="pw-card p-5">
                <h2 className="font-display font-semibold text-xl mb-3">{t('care.careHistory')}</h2>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {Object.entries(counts).length === 0 && <p className="pw-muted text-sm">{t('care.noCare')}</p>}
                  {Object.entries(counts).map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between pw-panel px-3 py-2">
                      <span className="pw-muted text-xs font-bold capitalize">{label(`shared.action.${k}`, k.replace('-', ' '))}</span>
                      <span className="font-extrabold">{String(v)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="pw-card p-5">
                <h2 className="font-display font-semibold text-xl mb-2">{t('care.careTips', { name: character.name })}</h2>
                <ul className="space-y-2 text-sm pw-muted">
                  {(character.careTips || []).map((tip: string) => (
                    <li key={tip} className="flex gap-2"><Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> {tip}</li>
                  ))}
                  <li className="flex gap-2"><Clock size={15} className="text-[var(--sky)] shrink-0 mt-0.5" /> {character.sleep.nocturnal ? t('care.sleepsNocturnal', { start: character.sleep.start, end: character.sleep.end }) : t('care.sleeps', { start: character.sleep.start, end: character.sleep.end })}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── FEEDING ─────────────────────────────────────────────────────
  if (mode === 'feed') {
    const foods = (inv.data?.foods || []).filter((f) => f.quantity > 0);
    const food = foods.find((f) => f.id === selectedFood) || foods[0] || null;
    const fav = food ? character.preferredFoods.includes(food.id) : false;
    const disliked = food ? character.dislikedFoods.includes(food.id) : false;
    return (
      <div className="pw-page">
        {petHeader}
        <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-5 items-start">
          <div className="pw-card p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display font-semibold text-xl">{t('care.foodBag')}</h2>
              <Link to="/shop/food" className="pw-btn pw-btn-secondary pw-btn-sm">{t('care.foodShop')} <ArrowRight size={13} /></Link>
            </div>
            {inv.loading && !inv.data ? (
              <PageLoader label={t('care.openingBag')} />
            ) : inv.error && !inv.data ? (
              <ErrorBox message={inv.error} onRetry={inv.reload} />
            ) : foods.length === 0 ? (
              <div className="pw-panel p-6 text-center">
                <p className="font-bold">{t('care.noFoodTitle')}</p>
                <p className="pw-muted text-sm mt-1">{t('care.noFoodText')}</p>
                <Link to="/shop/food" className="pw-btn mt-4 pw-btn-sm">{t('care.goFoodShop')}</Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {foods.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setSelectedFood(f.id)}
                    className={`pw-panel p-3 flex items-center gap-3 text-left transition-all ${food?.id === f.id ? '!border-[var(--lav)] bg-[var(--surface-3)]' : 'hover:border-[var(--border-strong)]'}`}
                    aria-pressed={food?.id === f.id}
                  >
                    <PixelIcon icon={f.icon} palette={f.palette} size={40} title={f.name} />
                    <span className="flex-1 min-w-0">
                      <span className="font-bold text-sm block truncate">{f.name}</span>
                      <span className="text-[11px] pw-muted block capitalize">{t('care.foodMeta', { category: label(`shared.cat.${f.category}`, f.category), hunger: f.hunger })}</span>
                    </span>
                    <span className="pw-chip shrink-0">×{f.quantity}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-4">{t('care.mealPreview')}</h2>
              {!food ? (
                <p className="pw-muted text-sm">{t('care.chooseFood', { name: pet.name })}</p>
              ) : (
                <>
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-3xl grid place-items-center shrink-0" style={{ background: 'var(--surface)' }}>
                      <PixelIcon icon={food.icon} palette={food.palette} size={58} title={food.name} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display font-semibold text-xl">{food.name}</h3>
                      <p className="pw-muted text-xs mt-1 leading-relaxed">{food.description}</p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <Pill className="capitalize">{label(`shared.cat.${food.category}`, food.category)}</Pill>
                        {fav && <Pill tone="pink">{t('care.favoriteFood')}</Pill>}
                        {disliked && <Pill tone="danger">{t('care.disliked')}</Pill>}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-5 gap-2 mt-5 text-center">
                    {[
                      [t('shared.need.hunger'), food.hunger, 'var(--coral)'],
                      [t('shared.need.thirst'), food.thirst, 'var(--sky)'],
                      [t('care.happyStat'), food.happiness, 'var(--pink)'],
                      [t('shared.need.health'), food.health, 'var(--mint)'],
                      [t('shared.need.energy'), food.energy, 'var(--gold)'],
                    ].map(([label, val, color]) => (
                      <div key={label as string} className="pw-panel p-2">
                        <p className="text-[10px] pw-faint font-bold">{label}</p>
                        <p className="font-display font-semibold text-lg" style={{ color: (val as number) < 0 ? 'var(--danger)' : (color as string) }}>
                          {(val as number) > 0 ? '+' : ''}{val as number}
                        </p>
                      </div>
                    ))}
                  </div>
                  {fav && <p className="text-xs pw-muted mt-3">{t('care.favoriteBoost', { name: character.name })}</p>}
                  <button className="pw-btn w-full mt-4 pw-btn-lg" disabled={!!busy || pet.sleeping} onClick={() => doAct('feed', { foodId: food.id }, 'feed')}>
                    {busy === 'feed' ? <Spinner size={17} /> : <Utensils size={17} />} {t('care.feedTitle', { name: food.name })}
                  </button>
                  {pet.sleeping && <p className="text-xs pw-muted mt-2 text-center">{t('care.asleepFeed', { name: pet.name })}</p>}
                  <p className="text-[11px] pw-faint mt-2 text-center">{t('care.fullWarning')}</p>
                </>
              )}
            </div>
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-2">{t('care.quickDrinks')}</h2>
              <p className="pw-muted text-sm mb-3">{t('care.waterFree')}</p>
              <button className="pw-btn pw-btn-secondary w-full" disabled={!!busy || pet.sleeping} onClick={() => doAct('water')}>
                {busy === 'water' ? <Spinner size={16} /> : <Droplets size={16} />} {t('care.giveWater')}
              </button>
              <div className="flex items-center justify-between text-xs pw-muted mt-3">
                <span>{t('care.thirstNow')}</span>
                <span className="font-extrabold">{Math.round(stats.thirst)}/100</span>
              </div>
              <div className="pw-bar mt-1"><div className="pw-bar-fill" style={{ width: `${stats.thirst}%`, ['--bar-color' as any]: 'var(--sky)' }} /></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── HEALTH ──────────────────────────────────────────────────────
  if (mode === 'health') {
    const items = (inv.data?.items || []).filter((i) => ['medicine', 'vitamins'].includes(i.id) && i.quantity > 0);
    const quality = pet.sick ? t('care.quality.needsCare') : stats.health >= 80 ? t('care.quality.thriving') : stats.health >= 55 ? t('care.quality.okay') : t('care.quality.watch');
    const qualityColor = pet.sick ? 'var(--danger)' : stats.health >= 80 ? 'var(--mint)' : stats.health >= 55 ? 'var(--gold)' : 'var(--coral)';
    return (
      <div className="pw-page">
        {petHeader}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.25fr] gap-5 items-start">
          <div className="pw-card p-5 text-center">
            <div className="flex justify-center mb-2">
              <ProgressRing value={stats.health} size={150} stroke={12} color={qualityColor} label={t('care.healthRing', { value: Math.round(stats.health) })}>
                <HeartPulse size={22} style={{ color: qualityColor }} />
                <span className="font-display font-semibold text-3xl">{Math.round(stats.health)}</span>
                <span className="text-[10px] pw-faint font-bold">{t('care.healthLabel')}</span>
              </ProgressRing>
            </div>
            <h2 className="font-display font-semibold text-2xl mt-2" style={{ color: qualityColor }}>{quality}</h2>
            <p className="pw-muted text-sm mt-1">{pet.sick ? t('care.sickText', { name: pet.name }) : t('care.healthyText', { name: pet.name })}</p>
            <div className="grid grid-cols-2 gap-2.5 mt-5 text-left">
              <div className="pw-panel p-3">
                <p className="text-[10px] pw-faint font-bold">{t('care.hygieneLabel')}</p>
                <StatBar compact label={t('care.cleanliness')} value={stats.hygiene} color="var(--lav)" />
              </div>
              <div className="pw-panel p-3">
                <p className="text-[10px] pw-faint font-bold">{t('care.energyLabel')}</p>
                <StatBar compact label={t('care.rest')} value={stats.energy} color="var(--gold)" />
              </div>
            </div>
            {warnings.length > 0 && (
              <div className="mt-4 text-left">
                <p className="pw-eyebrow mb-1.5">{t('care.gentleWarnings')}</p>
                <div className="flex flex-wrap gap-1.5 justify-center">
                  {warnings.map((w: any) => (
                    <Pill key={w.key} tone={w.severity === 'critical' ? 'danger' : 'gold'} className="capitalize">{t('care.warnPill', { need: label(`shared.need.${w.key}`, w.key), level: w.severity === 'critical' ? t('care.warnVeryLow') : t('care.warnLow') })}</Pill>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="pw-card p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-display font-semibold text-xl">{t('care.medicineCabinet')}</h2>
                <Link to="/shop/medicine" className="pw-btn pw-btn-secondary pw-btn-sm">{t('care.pharmacy')} <ArrowRight size={13} /></Link>
              </div>
              {inv.error && !inv.data ? (
                <ErrorBox message={inv.error} onRetry={inv.reload} />
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {['medicine', 'vitamins'].map((id) => {
                  const owned = items.find((i) => i.id === id);
                  const def = owned || null;
                  return (
                    <div key={id} className="pw-panel p-3.5 flex flex-col gap-2">
                      <div className="flex items-center gap-2.5">
                        <PixelIcon icon={id === 'medicine' ? 'medicine' : 'pills'} palette={id === 'medicine' ? ['#7FD8FF', '#4A9EE8', '#FFFFFF'] : ['#FFE066', '#FFB84D', '#FFF7E0']} size={34} title={id === 'medicine' ? t('care.item.careDrops') : t('care.item.sunnyVitamins')} />
                        <div>
                          <p className="font-bold text-sm">{id === 'medicine' ? t('care.item.careDrops') : t('care.item.sunnyVitamins')}</p>
                          <p className="text-[11px] pw-muted">{id === 'medicine' ? t('care.item.careDropsDesc') : t('care.item.sunnyVitaminsDesc')}</p>
                        </div>
                        <span className="pw-chip ml-auto">×{def?.quantity ?? 0}</span>
                      </div>
                      <button
                        className="pw-btn pw-btn-secondary pw-btn-sm w-full"
                        disabled={!def || !!busy || pet.sleeping}
                        onClick={() => doAct('medicine', { itemId: id }, 'medicine')}
                      >
                        {busy === 'medicine' ? <Spinner size={14} /> : <HeartPulse size={14} />} {t('care.giveItem', { item: id === 'medicine' ? t('care.item.careDrops') : t('care.vitaminsShort') })}
                      </button>
                    </div>
                  );
                })}
              </div>
              )}
              <p className="text-xs pw-muted mt-3">{t('care.noMedicineTip')}</p>
            </div>

            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-3">{t('care.comfortRecovery')}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { action: 'comfort', label: t('care.comfort'), icon: Heart },
                  { action: 'brush', label: t('care.brush'), icon: Sparkles },
                  { action: 'bathe', label: t('care.bathe'), icon: ShowerHead },
                  { action: 'clean-room', label: t('care.cleanRoom'), icon: Sparkles },
                ].map((b) => (
                  <button key={b.action} className="pw-btn pw-btn-secondary flex-col !rounded-2xl py-3 text-xs" disabled={!!busy || pet.sleeping} onClick={() => doAct(b.action)}>
                    {busy === b.action ? <Spinner size={16} /> : <b.icon size={17} />} {b.label}
                  </button>
                ))}
              </div>
              <ul className="mt-4 space-y-2 text-sm pw-muted">
                <li className="flex gap-2"><Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> {t('care.healthTip1')}</li>
                <li className="flex gap-2"><Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> {t('care.healthTip2')}</li>
                <li className="flex gap-2"><Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> {t('care.healthTip3')}</li>
              </ul>
              <Link to="/shop/medicine" className="pw-btn mt-4">{t('care.buyMedicine')}</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── SLEEP ───────────────────────────────────────────────────────
  const quality = stats.energy >= 75 ? { label: t('care.wellRested'), color: 'var(--mint)' } : stats.energy >= 45 ? { label: t('care.restingOkay'), color: 'var(--gold)' } : { label: t('care.needsSleep'), color: 'var(--coral)' };
  const wakeTime = pet.wakeUntil ? new Date(pet.wakeUntil).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <div className="pw-page">
      {petHeader}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-5 items-start">
        <div className="space-y-4">
          <HabitatRoom
            habitat={habitat}
            pet={{ characterId: pet.characterId, stage: pet.stage, branch: pet.branch, equipped, sleeping: pet.sleeping, animation: pet.sleeping ? 'sleep' : 'idle' }}
            petSize={200}
            night
            overlay={
              <div className="absolute top-3 left-3 z-10 flex gap-1.5">
                <span className="pw-chip !bg-[rgba(10,7,26,.6)] !text-white backdrop-blur"><Moon size={12} /> {localHour >= 21 || localHour < 6 ? t('care.nightTime') : t('care.cozyNight')}</span>
                {pet.sleeping && <span className="pw-chip !bg-[rgba(10,7,26,.6)] !text-white backdrop-blur">{t('shared.mood.sleeping')}</span>}
              </div>
            }
          />
          <div className="flex flex-wrap gap-2">
            {pet.sleeping ? (
              <button className="pw-btn pw-btn-gold" disabled={!!busy} onClick={() => doAct('wake')}>
                {busy === 'wake' ? <Spinner size={16} /> : <Sunrise size={16} />} {t('care.wakeUp', { name: pet.name })}
              </button>
            ) : (
              <button className="pw-btn" disabled={!!busy} onClick={() => doAct('sleep')}>
                {busy === 'sleep' ? <Spinner size={16} /> : <Moon size={16} />} {t('care.tuckIn', { name: pet.name })}
              </button>
            )}
            <button className="pw-btn pw-btn-secondary" disabled={!!busy || pet.sleeping} onClick={() => doAct('comfort')}>
              <Heart size={16} /> {t('care.lullaby')}
            </button>
          </div>
          <p className="text-xs pw-muted">{t('care.autoTuck')}</p>
        </div>

        <div className="space-y-4">
          <div className="pw-card p-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display font-semibold text-xl">{t('care.sleepQuality')}</h2>
              <span className="pw-chip" style={{ color: quality.color, borderColor: quality.color }}>{quality.label}</span>
            </div>
            <div className="flex items-center gap-4">
              <ProgressRing value={stats.energy} size={104} stroke={9} color="var(--gold)" label={t('care.energyRing', { value: Math.round(stats.energy) })}>
                <Zap size={16} className="text-[var(--gold)]" />
                <span className="font-display font-semibold text-2xl">{Math.round(stats.energy)}</span>
              </ProgressRing>
              <div className="flex-1 space-y-2 text-sm">
                <StatBar compact label={t('shared.need.energy')} value={stats.energy} color="var(--gold)" />
                <StatBar compact label={t('shared.need.health')} value={stats.health} color="var(--mint)" />
                <StatBar compact label={t('shared.need.happiness')} value={stats.happiness} color="var(--pink)" />
              </div>
            </div>
            <p className="text-xs pw-muted mt-3">{pet.sleeping ? t('care.asleepNow', { name: pet.name, around: wakeTime ? t('care.wakeAround', { time: wakeTime }) : '' }) : t('care.awakeNow', { name: pet.name })}</p>
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><Moon size={18} className="text-[var(--lav)]" /> {t('care.sleepRhythm', { name: character.name })}</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between pw-panel px-3 py-2">
                <span className="pw-muted">{t('care.usualWindow')}</span>
                <span className="font-extrabold">{character.sleep.start}:00 – {character.sleep.end}:00</span>
              </div>
              <div className="flex justify-between pw-panel px-3 py-2">
                <span className="pw-muted">{t('care.chronotype')}</span>
                <span className="font-extrabold">{character.sleep.nocturnal ? t('care.nocturnal') : t('care.dayActive')}</span>
              </div>
              <div className="flex justify-between pw-panel px-3 py-2">
                <span className="pw-muted">{t('care.yourLocalTime')}</span>
                <span className="font-extrabold">{String(localHour).padStart(2, '0')}:00</span>
              </div>
              <div className="flex justify-between pw-panel px-3 py-2">
                <span className="pw-muted">{t('care.currentState')}</span>
                <span className="font-extrabold">{pet.sleeping ? t('care.asleep') : t('care.awake')}</span>
              </div>
            </div>
            <p className="text-xs pw-muted mt-3">{t('care.sleepNote')}</p>
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-2">{t('care.offlineRest')}</h2>
            <p className="text-sm pw-muted">{t('care.offlineText')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
