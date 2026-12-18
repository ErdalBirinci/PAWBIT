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

const TITLES: Record<Mode, { eyebrow: string; subtitle: string }> = {
  status: { eyebrow: 'Pet Status', subtitle: 'Every attribute that shapes your companion’s day. All values come from the server and keep changing over time.' },
  feed: { eyebrow: 'Feeding', subtitle: 'Choose food from your bag. Preferences change the reaction, and every meal updates real stats.' },
  health: { eyebrow: 'Health Center', subtitle: 'Track health and recovery. Care is always family-friendly and essential care is never locked.' },
  sleep: { eyebrow: 'Sleep Environment', subtitle: 'Rest restores energy. Sleep schedules follow each companion’s own rhythm.' },
};

const NEED_ROWS = [
  { key: 'hunger', label: 'Hunger', color: 'var(--coral)', icon: Utensils },
  { key: 'thirst', label: 'Thirst', color: 'var(--sky)', icon: Droplets },
  { key: 'happiness', label: 'Happiness', color: 'var(--pink)', icon: Heart },
  { key: 'energy', label: 'Energy', color: 'var(--gold)', icon: Sparkles },
  { key: 'health', label: 'Health', color: 'var(--mint)', icon: HeartPulse },
  { key: 'hygiene', label: 'Hygiene', color: 'var(--lav)', icon: ShowerHead },
];

const GROWTH_ROWS = [
  { key: 'friendship', label: 'Friendship', color: 'var(--pink)', icon: Heart },
  { key: 'intelligence', label: 'Intelligence', color: 'var(--sky)', icon: Brain },
  { key: 'discipline', label: 'Discipline', color: 'var(--lav)', icon: Star },
];

const AFFINITY_LABEL: Record<string, string> = { care: 'Care', play: 'Play', explore: 'Explore', learn: 'Learn', social: 'Social', art: 'Art' };

export default function PetCare({ mode }: { mode: Mode }) {
  const { petId = '' } = useParams();
  const { toast, refresh } = useApp();
  const { data, error, loading, reload, act } = usePet(petId);
  const inv = useAsync<{ foods: any[]; items: any[] }>(() => api('/inventory'), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [selectedFood, setSelectedFood] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reaction, setReaction] = useState<string | null>(null);

  if (loading && !data) return <PageLoader label="Checking on your companion…" />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <ErrorBox message="Companion not found." onRetry={reload} />;

  const { pet, habitat, equipped, localHour } = data;
  const character = getCharacter(pet.characterId);
  const stats = pet.stats;
  const warnings = pet.stage === 'egg' ? [] : getWarnings(pet);
  const moodKey = petMoodKey(pet);
  const moodLabel = (MOOD_LABEL[moodKey] || { label: moodKey }).label;

  async function doAct(action: string, extra: Record<string, unknown> = {}, key = action) {
    if (busy) return;
    setBusy(key);
    setMessage(null);
    try {
      const res = await act({ action, ...extra });
      if (res.ok) {
        setMessage(res.message || 'Done!');
        setReaction(res.reaction || null);
        const bits = [res.xpGained ? `+${res.xpGained} XP` : '', res.coinsGained ? `+${res.coinsGained} coins` : ''].filter(Boolean);
        toast(`${res.message || 'Done!'}${bits.length ? ' ' + bits.join(', ') : ''}`, 'success');
        for (const a of res.achievements || []) toast(`${a.name} — +${a.coins || 0} coins, +${a.xp || 0} XP${a.gems ? `, +${a.gems} gems` : ''}`, 'achievement', 'Achievement unlocked');
        void refresh();
      } else {
        toast(res.message || 'Not possible right now.', 'info');
        setMessage(res.message || null);
      }
      if (res.evolvedTo) toast(`${pet.name} evolved into the ${res.evolvedTo} stage!`, 'achievement', 'Evolution!');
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
        eyebrow={`${TITLES[mode].eyebrow} · ${character.name}`}
        title={mode === 'status' ? `${pet.name}’s status` : mode === 'feed' ? `Feed ${pet.name}` : mode === 'health' ? `Health center` : `${pet.name}’s sleep`}
        subtitle={TITLES[mode].subtitle}
        actions={
          <>
            <div className="flex items-center gap-2 pw-panel !rounded-2xl px-2 py-1">
              <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={equipped} sleeping={pet.sleeping} size={38} particles={false} title={pet.name} />
              <span className="text-xs font-extrabold pr-1.5">{pet.name} · Lv {pet.level}</span>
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
          {reaction && <Pill tone={reaction === 'love' ? 'pink' : reaction === 'dislike' ? 'danger' : reaction === 'full' ? 'gold' : 'mint'}>{reaction === 'love' ? 'Loved it!' : reaction === 'like' ? 'Liked it' : reaction === 'dislike' ? 'Not a favorite' : reaction === 'full' ? 'Too full' : reaction}</Pill>}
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
            <PetCanvas characterId={pet.characterId} stage="egg" size={170} title="Egg" />
          </div>
          <h2 className="font-display font-semibold text-2xl">{pet.name} is still an egg</h2>
          <p className="pw-muted text-sm mt-2 max-w-md mx-auto">Eggs hatch about 20 seconds after adoption. Once your baby arrives, this page fills with real needs and care options.</p>
          <Link to={`/play/${petId}`} className="pw-btn mt-5">Back to the room <ArrowRight size={15} /></Link>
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
        <div className="grid lg:grid-cols-[1fr_1.4fr] gap-5 items-start">
          <div className="pw-card p-5">
            <div className="rounded-3xl p-4 grid place-items-center mb-4" style={{ background: `radial-gradient(circle at 50% 55%, ${character.palette.accent}30, transparent 65%), var(--surface)` }}>
              <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={equipped} sleeping={pet.sleeping} animation={pet.sleeping ? 'sleep' : warnings.length ? 'sad' : 'happy'} size={200} title={pet.name} />
            </div>
            <h2 className="font-display font-semibold text-2xl text-center">{pet.name}</h2>
            <p className="pw-muted text-sm text-center mt-0.5">{character.name} the {character.species} · {character.title}</p>
            <div className="flex flex-wrap justify-center gap-1.5 mt-3">
              <Pill tone="lav" className="capitalize">{pet.stage}</Pill>
              <Pill>Lv {pet.level}</Pill>
              {pet.branch && <Pill tone="pink">{character.branches.find((b) => b.id === pet.branch)?.title || pet.branch}</Pill>}
              <Pill tone={pet.sick ? 'danger' : 'mint'}>{pet.sick ? 'Unwell' : pet.sleeping ? 'Sleeping' : moodLabel}</Pill>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-5 text-center">
              <div className="pw-panel p-2.5">
                <p className="pw-faint text-[10px] font-bold">AGE</p>
                <p className="font-display font-semibold text-lg">{data.ageHours < 1 ? '<1h' : `${Math.floor(data.ageHours)}h`}</p>
              </div>
              <div className="pw-panel p-2.5">
                <p className="pw-faint text-[10px] font-bold">CARE SCORE</p>
                <p className="font-display font-semibold text-lg">{Math.round(pet.careScore)}</p>
              </div>
              <div className="pw-panel p-2.5">
                <p className="pw-faint text-[10px] font-bold">XP</p>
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
              <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><Activity size={18} className="text-[var(--lav)]" /> Core needs</h2>
              <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3.5">
                {NEED_ROWS.map((row) => (
                  <StatBar key={row.key} label={row.label} value={stats[row.key]} color={row.color} icon={<row.icon size={12} />} />
                ))}
              </div>
            </div>

            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-3">Growth attributes</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                {GROWTH_ROWS.map((row) => (
                  <StatBar key={row.key} label={row.label} value={stats[row.key]} color={row.color} icon={<row.icon size={12} />} />
                ))}
              </div>
              <hr className="pw-divider" />
              <p className="pw-eyebrow mb-2">Affinities (shape adult evolution)</p>
              <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
                {Object.keys(AFFINITY_LABEL).map((k) => (
                  <StatBar key={k} compact label={AFFINITY_LABEL[k]} value={affinity[k] ?? 0} color="var(--lav)" />
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="pw-card p-5">
                <h2 className="font-display font-semibold text-xl mb-3">Care history</h2>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {Object.entries(counts).length === 0 && <p className="pw-muted text-sm">No care actions yet.</p>}
                  {Object.entries(counts).map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between pw-panel px-3 py-2">
                      <span className="pw-muted text-xs font-bold capitalize">{k.replace('-', ' ')}</span>
                      <span className="font-extrabold">{String(v)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="pw-card p-5">
                <h2 className="font-display font-semibold text-xl mb-2">Care tips for {character.name}</h2>
                <ul className="space-y-2 text-sm pw-muted">
                  {(character.careTips || []).map((tip: string) => (
                    <li key={tip} className="flex gap-2"><Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> {tip}</li>
                  ))}
                  <li className="flex gap-2"><Clock size={15} className="text-[var(--sky)] shrink-0 mt-0.5" /> Sleeps {character.sleep.start}:00–{character.sleep.end}:00{character.sleep.nocturnal ? ' (nocturnal)' : ''}.</li>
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
        <div className="grid lg:grid-cols-[1.25fr_1fr] gap-5 items-start">
          <div className="pw-card p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display font-semibold text-xl">Your food bag</h2>
              <Link to="/shop/food" className="pw-btn pw-btn-secondary pw-btn-sm">Food shop <ArrowRight size={13} /></Link>
            </div>
            {inv.loading && !inv.data ? (
              <PageLoader label="Opening your bag…" />
            ) : inv.error && !inv.data ? (
              <ErrorBox message={inv.error} onRetry={inv.reload} />
            ) : foods.length === 0 ? (
              <div className="pw-panel p-6 text-center">
                <p className="font-bold">No food in your bag.</p>
                <p className="pw-muted text-sm mt-1">Pick up fruit, vegetables, meals or treats from the food shop. Apples and carrots are cheap and filling.</p>
                <Link to="/shop/food" className="pw-btn mt-4 pw-btn-sm">Go to the food shop</Link>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2.5">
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
                      <span className="text-[11px] pw-muted block capitalize">{f.category} · +{f.hunger} hunger</span>
                    </span>
                    <span className="pw-chip shrink-0">×{f.quantity}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-4">Meal preview</h2>
              {!food ? (
                <p className="pw-muted text-sm">Choose a food from your bag to see its effect on {pet.name}.</p>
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
                        <Pill className="capitalize">{food.category}</Pill>
                        {fav && <Pill tone="pink">Favorite food</Pill>}
                        {disliked && <Pill tone="danger">Disliked</Pill>}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-5 gap-2 mt-5 text-center">
                    {[
                      ['Hunger', food.hunger, 'var(--coral)'],
                      ['Thirst', food.thirst, 'var(--sky)'],
                      ['Happy', food.happiness, 'var(--pink)'],
                      ['Health', food.health, 'var(--mint)'],
                      ['Energy', food.energy, 'var(--gold)'],
                    ].map(([label, val, color]) => (
                      <div key={label as string} className="pw-panel p-2">
                        <p className="text-[10px] pw-faint font-bold">{label}</p>
                        <p className="font-display font-semibold text-lg" style={{ color: (val as number) < 0 ? 'var(--danger)' : (color as string) }}>
                          {(val as number) > 0 ? '+' : ''}{val as number}
                        </p>
                      </div>
                    ))}
                  </div>
                  {fav && <p className="text-xs pw-muted mt-3">Favorite foods give a bigger happiness boost. {character.name} will love this!</p>}
                  <button className="pw-btn w-full mt-4 pw-btn-lg" disabled={!!busy || pet.sleeping} onClick={() => doAct('feed', { foodId: food.id }, 'feed')}>
                    {busy === 'feed' ? <Spinner size={17} /> : <Utensils size={17} />} Feed {food.name}
                  </button>
                  {pet.sleeping && <p className="text-xs pw-muted mt-2 text-center">{pet.name} is asleep. Wake them first to feed.</p>}
                  <p className="text-[11px] pw-faint mt-2 text-center">Feeding when already full can upset a tummy — offer food when hunger is below 90.</p>
                </>
              )}
            </div>
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-2">Quick drinks</h2>
              <p className="pw-muted text-sm mb-3">Water is free and always available. It restores thirst and a little happiness.</p>
              <button className="pw-btn pw-btn-secondary w-full" disabled={!!busy || pet.sleeping} onClick={() => doAct('water')}>
                {busy === 'water' ? <Spinner size={16} /> : <Droplets size={16} />} Give fresh water
              </button>
              <div className="flex items-center justify-between text-xs pw-muted mt-3">
                <span>Thirst right now</span>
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
    const quality = pet.sick ? 'Needs care' : stats.health >= 80 ? 'Thriving' : stats.health >= 55 ? 'Doing okay' : 'Keep an eye on it';
    const qualityColor = pet.sick ? 'var(--danger)' : stats.health >= 80 ? 'var(--mint)' : stats.health >= 55 ? 'var(--gold)' : 'var(--coral)';
    return (
      <div className="pw-page">
        {petHeader}
        <div className="grid lg:grid-cols-[1fr_1.25fr] gap-5 items-start">
          <div className="pw-card p-5 text-center">
            <div className="flex justify-center mb-2">
              <ProgressRing value={stats.health} size={150} stroke={12} color={qualityColor} label={`Health ${Math.round(stats.health)} of 100`}>
                <HeartPulse size={22} style={{ color: qualityColor }} />
                <span className="font-display font-semibold text-3xl">{Math.round(stats.health)}</span>
                <span className="text-[10px] pw-faint font-bold">HEALTH</span>
              </ProgressRing>
            </div>
            <h2 className="font-display font-semibold text-2xl mt-2" style={{ color: qualityColor }}>{quality}</h2>
            <p className="pw-muted text-sm mt-1">{pet.sick ? `${pet.name} has a mild illness. Nothing scary — some medicine and rest will fix it.` : `${pet.name} is not sick right now. Keep hygiene, food and rest steady to stay healthy.`}</p>
            <div className="grid grid-cols-2 gap-2.5 mt-5 text-left">
              <div className="pw-panel p-3">
                <p className="text-[10px] pw-faint font-bold">HYGIENE</p>
                <StatBar compact label="Cleanliness" value={stats.hygiene} color="var(--lav)" />
              </div>
              <div className="pw-panel p-3">
                <p className="text-[10px] pw-faint font-bold">ENERGY</p>
                <StatBar compact label="Rest" value={stats.energy} color="var(--gold)" />
              </div>
            </div>
            {warnings.length > 0 && (
              <div className="mt-4 text-left">
                <p className="pw-eyebrow mb-1.5">Gentle warnings</p>
                <div className="flex flex-wrap gap-1.5 justify-center">
                  {warnings.map((w: any) => (
                    <Pill key={w.key} tone={w.severity === 'critical' ? 'danger' : 'gold'} className="capitalize">{w.key} {w.severity === 'critical' ? 'very low' : 'low'}</Pill>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="pw-card p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-display font-semibold text-xl">Medicine cabinet</h2>
                <Link to="/shop/medicine" className="pw-btn pw-btn-secondary pw-btn-sm">Pharmacy <ArrowRight size={13} /></Link>
              </div>
              {inv.error && !inv.data ? (
                <ErrorBox message={inv.error} onRetry={inv.reload} />
              ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {['medicine', 'vitamins'].map((id) => {
                  const owned = items.find((i) => i.id === id);
                  const def = owned || null;
                  return (
                    <div key={id} className={`pw-panel p-3.5 flex flex-col gap-2 ${!def ? 'opacity-70' : ''}`}>
                      <div className="flex items-center gap-2.5">
                        <PixelIcon icon={id === 'medicine' ? 'medicine' : 'pills'} palette={id === 'medicine' ? ['#7FD8FF', '#4A9EE8', '#FFFFFF'] : ['#FFE066', '#FFB84D', '#FFF7E0']} size={34} title={id === 'medicine' ? 'Care Drops' : 'Sunny Vitamins'} />
                        <div>
                          <p className="font-bold text-sm">{id === 'medicine' ? 'Care Drops' : 'Sunny Vitamins'}</p>
                          <p className="text-[11px] pw-muted">{id === 'medicine' ? 'Cures a mild illness' : 'Small health boost'}</p>
                        </div>
                        <span className="pw-chip ml-auto">×{def?.quantity ?? 0}</span>
                      </div>
                      <button
                        className="pw-btn pw-btn-secondary pw-btn-sm w-full"
                        disabled={!def || !!busy || pet.sleeping}
                        onClick={() => doAct('medicine', { itemId: id }, 'medicine')}
                      >
                        {busy === 'medicine' ? <Spinner size={14} /> : <HeartPulse size={14} />} Give {id === 'medicine' ? 'Care Drops' : 'Vitamins'}
                      </button>
                    </div>
                  );
                })}
              </div>
              )}
              <p className="text-xs pw-muted mt-3">No medicine on hand? Rest, water and a clean room help a mild illness pass. Care Drops speed it up and never run out of stock in the pharmacy.</p>
            </div>

            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-3">Comfort & recovery</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { action: 'comfort', label: 'Comfort', icon: Heart },
                  { action: 'brush', label: 'Brush', icon: Sparkles },
                  { action: 'bathe', label: 'Bathe', icon: ShowerHead },
                  { action: 'clean-room', label: 'Clean room', icon: Sparkles },
                ].map((b) => (
                  <button key={b.action} className="pw-btn pw-btn-secondary flex-col !rounded-2xl py-3 text-xs" disabled={!!busy || pet.sleeping} onClick={() => doAct(b.action)}>
                    {busy === b.action ? <Spinner size={16} /> : <b.icon size={17} />} {b.label}
                  </button>
                ))}
              </div>
              <ul className="mt-4 space-y-2 text-sm pw-muted">
                <li className="flex gap-2"><Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> Health rises slowly when hunger, thirst, hygiene and energy stay in good shape.</li>
                <li className="flex gap-2"><Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> Sleep restores energy every minute, even while your browser is closed.</li>
                <li className="flex gap-2"><Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> Stats have safe floors. A sick pet never dies and always recovers with care.</li>
              </ul>
              <Link to="/shop/medicine" className="pw-btn mt-4">Buy medicine in the shop</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── SLEEP ───────────────────────────────────────────────────────
  const quality = stats.energy >= 75 ? { label: 'Well rested', color: 'var(--mint)' } : stats.energy >= 45 ? { label: 'Resting okay', color: 'var(--gold)' } : { label: 'Needs sleep', color: 'var(--coral)' };
  const wakeTime = pet.wakeUntil ? new Date(pet.wakeUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <div className="pw-page">
      {petHeader}
      <div className="grid lg:grid-cols-[1.35fr_1fr] gap-5 items-start">
        <div className="space-y-4">
          <HabitatRoom
            habitat={habitat}
            pet={{ characterId: pet.characterId, stage: pet.stage, branch: pet.branch, equipped, sleeping: pet.sleeping, animation: pet.sleeping ? 'sleep' : 'idle' }}
            petSize={200}
            night
            overlay={
              <div className="absolute top-3 left-3 z-10 flex gap-1.5">
                <span className="pw-chip !bg-[rgba(10,7,26,.6)] !text-white backdrop-blur"><Moon size={12} /> {localHour >= 21 || localHour < 6 ? 'Night time' : 'Cozy night mode'}</span>
                {pet.sleeping && <span className="pw-chip !bg-[rgba(10,7,26,.6)] !text-white backdrop-blur">Sleeping</span>}
              </div>
            }
          />
          <div className="flex flex-wrap gap-2">
            {pet.sleeping ? (
              <button className="pw-btn pw-btn-gold" disabled={!!busy} onClick={() => doAct('wake')}>
                {busy === 'wake' ? <Spinner size={16} /> : <Sunrise size={16} />} Wake {pet.name} up
              </button>
            ) : (
              <button className="pw-btn" disabled={!!busy} onClick={() => doAct('sleep')}>
                {busy === 'sleep' ? <Spinner size={16} /> : <Moon size={16} />} Tuck {pet.name} in
              </button>
            )}
            <button className="pw-btn pw-btn-secondary" disabled={!!busy || pet.sleeping} onClick={() => doAct('comfort')}>
              <Heart size={16} /> Sing a lullaby (comfort)
            </button>
          </div>
          <p className="text-xs pw-muted">If your companion is at a low-energy night time, they may tuck themselves in automatically. You can always wake them with a gentle tap.</p>
        </div>

        <div className="space-y-4">
          <div className="pw-card p-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display font-semibold text-xl">Sleep quality</h2>
              <span className="pw-chip" style={{ color: quality.color, borderColor: quality.color }}>{quality.label}</span>
            </div>
            <div className="flex items-center gap-4">
              <ProgressRing value={stats.energy} size={104} stroke={9} color="var(--gold)" label={`Energy ${Math.round(stats.energy)} of 100`}>
                <Zap size={16} className="text-[var(--gold)]" />
                <span className="font-display font-semibold text-2xl">{Math.round(stats.energy)}</span>
              </ProgressRing>
              <div className="flex-1 space-y-2 text-sm">
                <StatBar compact label="Energy" value={stats.energy} color="var(--gold)" />
                <StatBar compact label="Health" value={stats.health} color="var(--mint)" />
                <StatBar compact label="Happiness" value={stats.happiness} color="var(--pink)" />
              </div>
            </div>
            <p className="text-xs pw-muted mt-3">{pet.sleeping ? `${pet.name} is asleep right now${wakeTime ? ` and will wake up around ${wakeTime}` : ''}. Energy recovers minute by minute.` : `${pet.name} is awake. Tucking them in starts energy recovery; they wake up when rested or when you wake them.`}</p>
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><Moon size={18} className="text-[var(--lav)]" /> {character.name}’s sleep rhythm</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between pw-panel px-3 py-2">
                <span className="pw-muted">Usual sleep window</span>
                <span className="font-extrabold">{character.sleep.start}:00 – {character.sleep.end}:00</span>
              </div>
              <div className="flex justify-between pw-panel px-3 py-2">
                <span className="pw-muted">Chronotype</span>
                <span className="font-extrabold">{character.sleep.nocturnal ? 'Nocturnal — lively at night' : 'Day-active — rests at night'}</span>
              </div>
              <div className="flex justify-between pw-panel px-3 py-2">
                <span className="pw-muted">Your local time</span>
                <span className="font-extrabold">{String(localHour).padStart(2, '0')}:00</span>
              </div>
              <div className="flex justify-between pw-panel px-3 py-2">
                <span className="pw-muted">Current state</span>
                <span className="font-extrabold">{pet.sleeping ? 'Asleep' : 'Awake'}</span>
              </div>
            </div>
            <p className="text-xs pw-muted mt-3">Sleep uses your local time zone for schedules while the server keeps consistent timestamps, so travelling with your companion does not break the rhythm.</p>
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-2">Offline rest</h2>
            <p className="text-sm pw-muted">When you close the browser, your companion keeps resting. Elapsed time is calculated from saved timestamps on the next visit, with catch-up capped at 24 hours and safe floors for every need.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
