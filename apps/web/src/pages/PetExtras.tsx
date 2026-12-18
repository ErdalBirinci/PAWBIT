import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenText,
  Brain,
  Check,
  Clock,
  Heart,
  Home,
  Lock,
  MessageCircle,
  Mic,
  MicOff,
  Plus,
  Save,
  Send,
  Shirt,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import { CHARACTERS, DEFAULT_EVOLUTION_RULES, STAGES, getCharacter, type Stage } from '@pawbit/engine';
import { api, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { usePet } from '../lib/usePet';
import { PetSubNav } from '../components/PetSubNav';
import { HabitatRoom, FLOORINGS, WALLPAPERS } from '../components/HabitatRoom';
import { PetCanvas } from '../components/PetCanvas';
import { PixelIcon } from '../components/PixelIcon';
import { ErrorBox, Modal, PageHeader, PageLoader, Pill, Spinner, StatBar, Toggle } from '../components/ui';
import { formatDate, formatRelative, type Locale } from '../lib/i18n';

type Mode = 'habitat' | 'chat' | 'voice' | 'diary' | 'evolution' | 'gallery';

export default function PetExtras({ mode }: { mode: Mode }) {
  if (mode === 'gallery') return <GalleryPage />;
  if (mode === 'chat') return <ChatExperience voiceMode={false} />;
  if (mode === 'voice') return <ChatExperience voiceMode />;
  return <PetFeature mode={mode} />;
}

// ════════════════════════════════════════════════════════════════════
//  Shared pet header for feature pages
// ════════════════════════════════════════════════════════════════════
function FeatureHeader({ petId, eyebrow, title, subtitle, actions }: { petId: string; eyebrow: string; title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} actions={actions} />
      <PetSubNav petId={petId} />
    </>
  );
}

function PetFeature({ mode }: { mode: 'habitat' | 'diary' | 'evolution' }) {
  const { petId = '' } = useParams();
  const { data, error, loading, reload } = usePet(petId);
  const { toast, locale } = useApp();
  const inv = useAsync<{ items: any[] }>(() => (mode === 'habitat' ? api('/inventory') : Promise.resolve({ items: [] })), [petId, mode]);
  const habitatInfo = useAsync<{ maxDecor: number }>(() => (mode === 'habitat' ? api(`/pets/${petId}/habitat`) : Promise.resolve({ maxDecor: 5 })), [petId, mode]);

  // Habitat draft state
  const [draft, setDraft] = useState<{ wallpaper: string; flooring: string; placed: string[] } | null>(null);
  const [equipDraft, setEquipDraft] = useState<string[] | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    setDraft(null);
    setEquipDraft(null);
  }, [petId]);

  useEffect(() => {
    if (data?.habitat && draft === null) setDraft({ ...data.habitat, placed: [...data.habitat.placed] });
    if (data && equipDraft === null) setEquipDraft([...data.equipped]);
  }, [data, draft, equipDraft]);

  // Diary + evolution data
  const diary = useAsync<any>(() => (mode === 'diary' ? api(`/pets/${petId}/diary?days=14`) : Promise.resolve(null)), [petId, mode]);
  const evo = useAsync<any>(() => (mode === 'evolution' ? api(`/pets/${petId}/evolution`) : Promise.resolve(null)), [petId, mode]);

  if (loading && !data) return <PageLoader label="Opening…" />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <ErrorBox message="Companion not found." onRetry={reload} />;

  const { pet, equipped, localHour } = data;
  const character = getCharacter(pet.characterId);
  const items = (inv.data?.items || []).filter((i) => i.quantity > 0);

  // ── HABITAT ─────────────────────────────────────────────────────
  if (mode === 'habitat') {
    const maxDecor = habitatInfo.data?.maxDecor ?? 5;
    const wallpapers = items.filter((i) => i.category === 'wallpaper');
    const floorings = items.filter((i) => i.category === 'flooring');
    const furniture = items.filter((i) => ['furniture', 'toy'].includes(i.category));
    const clothing = items.filter((i) => i.category === 'clothing');
    const cur = draft || data.habitat;
    const curEquipped = equipDraft || equipped;
    const slotOf = (it: any) => it.slot || 'decor';
    const placedSet = new Set(cur.placed);
    const decorCount = cur.placed.filter((id) => {
      const it = items.find((x) => x.id === id);
      return it && slotOf(it) === 'decor';
    }).length;

    function togglePlaced(it: any) {
      if (!draft) return;
      const slot = slotOf(it);
      let placed = [...draft.placed];
      if (placed.includes(it.id)) {
        placed = placed.filter((id) => id !== it.id);
      } else if (slot === 'decor') {
        if (decorCount >= maxDecor) {
          toast(`A room can hold ${maxDecor} decorations. Remove one first.`, 'info');
          return;
        }
        placed.push(it.id);
      } else {
        // One bed, rug or toy fits in a room.
        placed = placed.filter((id) => {
          const ex = items.find((x) => x.id === id);
          return !ex || slotOf(ex) !== slot;
        });
        placed.push(it.id);
      }
      setDraft({ ...draft, placed });
    }

    function toggleEquip(it: any) {
      if (!equipDraft) return;
      if (equipDraft.includes(it.id)) {
        setEquipDraft(equipDraft.filter((id) => id !== it.id));
      } else {
        const layer = it.layer || 'hat';
        const withoutLayer = equipDraft.filter((id) => {
          const ex = items.find((x) => x.id === id);
          return ex && (ex.layer || 'hat') !== layer;
        });
        setEquipDraft([...withoutLayer, it.id]);
      }
    }

    async function saveHabitat() {
      if (!draft) return;
      setSaving('habitat');
      try {
        const res = await api<any>(`/pets/${petId}/habitat`, { method: 'PUT', body: draft });
        setDraft({ ...res.habitat, placed: [...res.habitat.placed] });
        reload();
        toast('Room saved!', 'success');
      } catch (err) {
        toast(errorMessage(err), 'error');
      } finally {
        setSaving(null);
      }
    }

    async function saveOutfit() {
      if (!equipDraft) return;
      setSaving('outfit');
      try {
        const res = await api<any>(`/pets/${petId}/equipment`, { method: 'PUT', body: { equipped: equipDraft } });
        setEquipDraft([...res.equipped]);
        reload();
        toast(equipDraft.length ? 'Outfit updated!' : 'Outfit removed.', 'success');
      } catch (err) {
        toast(errorMessage(err), 'error');
      } finally {
        setSaving(null);
      }
    }

    const night = pet.sleeping || localHour >= 21 || localHour < 6;
    const dirty = !!draft && (draft.wallpaper !== data.habitat.wallpaper || draft.flooring !== data.habitat.flooring || draft.placed.join(',') !== data.habitat.placed.join(','));
    const outfitDirty = !!equipDraft && equipDraft.slice().sort().join(',') !== equipped.slice().sort().join(',');

    return (
      <div className="pw-page">
        <FeatureHeader
          petId={petId}
          eyebrow={`Habitat · ${character.name}`}
          title={`${pet.name}’s little world`}
          subtitle="Choose wallpaper and flooring, place furniture and toys, and dress your companion. Everything you own is listed below."
          actions={
            <>
              <Link to="/shop/furniture" className="pw-btn pw-btn-secondary pw-btn-sm">Furniture shop</Link>
              <Link to="/shop/clothing" className="pw-btn pw-btn-secondary pw-btn-sm">Clothing shop</Link>
            </>
          }
        />
        <div className="grid lg:grid-cols-[1.25fr_1fr] gap-5 items-start">
          <div className="space-y-4 lg:sticky lg:top-20">
            <HabitatRoom
              habitat={cur}
              pet={{ characterId: pet.characterId, stage: pet.stage, branch: pet.branch, equipped: curEquipped, sleeping: pet.sleeping, animation: pet.sleeping ? 'sleep' : 'idle' }}
              petSize={200}
              night={night}
              overlay={
                <div className="absolute top-3 left-3 z-10 flex gap-1.5">
                  <span className="pw-chip !bg-[rgba(10,7,26,.55)] !text-white backdrop-blur"><Home size={12} /> Live preview</span>
                  {dirty && <span className="pw-chip pw-chip-gold">Unsaved room changes</span>}
                </div>
              }
            />
            <div className="flex flex-wrap gap-2">
              <button className="pw-btn" onClick={saveHabitat} disabled={!dirty || saving === 'habitat'}>
                {saving === 'habitat' ? <Spinner size={16} /> : <Save size={16} />} Save room
              </button>
              <button className="pw-btn pw-btn-secondary" onClick={saveOutfit} disabled={!outfitDirty || saving === 'outfit'}>
                {saving === 'outfit' ? <Spinner size={16} /> : <Shirt size={16} />} Save outfit
              </button>
              {dirty && (
                <button className="pw-btn pw-btn-ghost" onClick={() => setDraft({ ...data.habitat, placed: [...data.habitat.placed] })} disabled={!!saving}>
                  Reset
                </button>
              )}
            </div>
            {dirty && (
              <p className="text-xs pw-muted">Preview shows changes before you save. The server checks ownership, slots and limits when you save.</p>
            )}
          </div>

          <div className="space-y-4">
            {inv.error && !inv.data && <ErrorBox message={inv.error} onRetry={inv.reload} />}
            {/* Wallpapers */}
            <div className="pw-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display font-semibold text-xl">Wallpaper</h2>
                <span className="text-[11px] pw-faint">You own {wallpapers.length} of {Object.keys(WALLPAPERS).length}</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {wallpapers.map((w) => (
                  <button
                    key={w.id}
                    className={`rounded-2xl overflow-hidden border-2 transition-all ${cur.wallpaper === w.id ? 'border-[var(--lav)] scale-[1.02]' : 'border-transparent hover:border-[var(--border-strong)]'}`}
                    onClick={() => draft && setDraft({ ...draft, wallpaper: w.id })}
                    aria-pressed={cur.wallpaper === w.id}
                    title={w.name}
                  >
                    <span className="block h-14 w-full" style={WALLPAPERS[w.id] || WALLPAPERS['wall-starlight']} />
                    <span className="block text-[10px] font-bold py-1.5 px-1 truncate" style={{ background: 'var(--surface)' }}>{w.name}</span>
                  </button>
                ))}
              </div>
              <Link to="/shop/furniture" className="text-xs font-extrabold text-[var(--lav)] hover:underline inline-flex items-center gap-1 mt-3">Get more wallpapers in the furniture shop <ArrowRight size={12} /></Link>
            </div>

            {/* Flooring */}
            <div className="pw-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display font-semibold text-xl">Flooring</h2>
                <span className="text-[11px] pw-faint">You own {floorings.length} of {Object.keys(FLOORINGS).length}</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {floorings.map((f) => (
                  <button
                    key={f.id}
                    className={`rounded-2xl overflow-hidden border-2 transition-all ${cur.flooring === f.id ? 'border-[var(--lav)] scale-[1.02]' : 'border-transparent hover:border-[var(--border-strong)]'}`}
                    onClick={() => draft && setDraft({ ...draft, flooring: f.id })}
                    aria-pressed={cur.flooring === f.id}
                    title={f.name}
                  >
                    <span className="block h-12 w-full" style={FLOORINGS[f.id] || FLOORINGS['floor-wood']} />
                    <span className="block text-[10px] font-bold py-1.5 px-1 truncate" style={{ background: 'var(--surface)' }}>{f.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Furniture */}
            <div className="pw-card p-5">
              <div className="flex items-center justify-between mb-1">
                <h2 className="font-display font-semibold text-xl">Furniture & toys</h2>
                <span className="pw-chip">{decorCount}/{maxDecor} decor</span>
              </div>
              <p className="text-xs pw-muted mb-3">Click to place or remove. Rooms fit one bed, one rug, one toy and up to {maxDecor} decorations.</p>
              {furniture.length === 0 ? (
                <p className="text-sm pw-muted pw-panel p-4 text-center">You do not own furniture yet. Your starter room already has a mat and a plant — visit the shop to add more.</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {furniture.map((it) => {
                    const on = placedSet.has(it.id);
                    const slot = slotOf(it);
                    return (
                      <button
                        key={it.id}
                        onClick={() => togglePlaced(it)}
                        className={`pw-panel p-3 flex items-center gap-3 text-left transition-all ${on ? '!border-[var(--lav)] bg-[var(--surface-3)]' : 'hover:border-[var(--border-strong)]'}`}
                        aria-pressed={on}
                      >
                        <PixelIcon icon={it.icon} palette={it.palette} size={40} title={it.name} />
                        <span className="flex-1 min-w-0">
                          <span className="font-bold text-sm block truncate">{it.name}</span>
                          <span className="text-[11px] pw-muted capitalize">{slot} · owned{it.quantity > 1 ? ` ×${it.quantity}` : ''}</span>
                        </span>
                        <span className={`w-6 h-6 rounded-lg grid place-items-center shrink-0 ${on ? 'bg-[var(--lav)] text-white' : 'bg-[var(--surface)] pw-faint'}`}>{on ? <Check size={14} /> : <Plus size={14} />}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Outfits */}
            <div className="pw-card p-5">
              <div className="flex items-center justify-between mb-1">
                <h2 className="font-display font-semibold text-xl flex items-center gap-2"><Shirt size={18} className="text-[var(--pink)]" /> Outfits</h2>
                <span className="pw-chip">{curEquipped.length} worn</span>
              </div>
              <p className="text-xs pw-muted mb-3">One item per layer: hat, glasses, neck, body, feet, back. Outfits draw directly on the pixel sprite — watch the preview.</p>
              {clothing.length === 0 ? (
                <div className="text-center pw-panel p-5">
                  <p className="text-sm pw-muted">You do not own any outfits yet. Hats, glasses, scarves and more are waiting in the clothing shop.</p>
                  <Link to="/shop/clothing" className="pw-btn pw-btn-sm mt-3">Visit clothing shop</Link>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {clothing.map((it) => {
                    const on = curEquipped.includes(it.id);
                    return (
                      <button
                        key={it.id}
                        onClick={() => toggleEquip(it)}
                        className={`pw-panel p-3 flex items-center gap-3 text-left transition-all ${on ? '!border-[var(--pink)] bg-[var(--surface-3)]' : 'hover:border-[var(--border-strong)]'}`}
                        aria-pressed={on}
                      >
                        <PixelIcon icon={it.icon} palette={it.palette} size={38} title={it.name} />
                        <span className="flex-1 min-w-0">
                          <span className="font-bold text-sm block truncate">{it.name}</span>
                          <span className="text-[11px] pw-muted capitalize">{it.layer || 'accessory'} · {it.rarity}</span>
                        </span>
                        <span className={`w-6 h-6 rounded-lg grid place-items-center shrink-0 ${on ? 'bg-[var(--pink)] text-white' : 'bg-[var(--surface)] pw-faint'}`}>{on ? <Check size={14} /> : <Plus size={14} />}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <button className="pw-btn pw-btn-secondary w-full mt-4" onClick={saveOutfit} disabled={!outfitDirty || saving === 'outfit'}>
                {saving === 'outfit' ? <Spinner size={16} /> : <Save size={16} />} Save outfit
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── DIARY ───────────────────────────────────────────────────────
  if (mode === 'diary') {
    const entries: any[] = diary.data?.entries || [];
    const maxDays = diary.data?.maxDays ?? 14;
    return (
      <div className="pw-page">
        <FeatureHeader
          petId={petId}
          eyebrow={`Daily Diary · ${character.name}`}
          title={`${pet.name}’s diary`}
          subtitle="Written from real events: meals, games, training, visits and milestones. No invented adventures."
          actions={<Pill tone="lav">History: {maxDays >= 3650 ? 'full' : `${maxDays} days`}</Pill>}
        />
        {diary.loading && !diary.data ? (
          <PageLoader label="Opening the diary…" />
        ) : diary.error ? (
          <ErrorBox message={diary.error} onRetry={diary.reload} />
        ) : entries.length === 0 ? (
          <div className="pw-card p-8 text-center">
            <BookOpenText size={30} className="mx-auto text-[var(--lav)] mb-3" />
            <p className="font-bold text-lg">The diary is still blank.</p>
            <p className="pw-muted text-sm mt-1">Feed, play and care for {pet.name} today and the first entry appears here.</p>
            <Link to={`/play/${petId}`} className="pw-btn mt-4">Open the room</Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-[1fr_300px] gap-5 items-start">
            <div className="space-y-4">
              {entries.map((e: any, idx: number) => {
                const d = new Date(`${e.dateKey}T12:00:00`);
                return (
                  <article key={e.dateKey} className="pw-card p-5 sm:p-6 relative overflow-hidden">
                    {idx === 0 && <span className="absolute top-0 left-0 h-1 w-full" style={{ background: 'linear-gradient(90deg, var(--primary), var(--primary-2), var(--gold))' }} />}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-9 h-9 rounded-xl grid place-items-center" style={{ background: 'var(--surface-3)', color: 'var(--lav)' }}>
                          <BookOpenText size={17} />
                        </span>
                        <div>
                          <p className="font-bold text-sm">{formatDate(d, locale, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
                          <p className="text-[11px] pw-faint">{e.eventCount > 0 ? `${e.eventCount} event${e.eventCount === 1 ? '' : 's'} recorded` : 'Quiet day so far'}</p>
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <Pill tone="pink" className="capitalize">{e.mood}</Pill>
                        {idx === 0 && <Pill tone="mint">Today</Pill>}
                      </div>
                    </div>
                    <h3 className="font-display font-semibold text-2xl mt-2">{e.title}</h3>
                    <p className="pw-muted leading-relaxed mt-2 whitespace-pre-line text-[15px]">{e.body}</p>
                    {(e.highlights || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-4">
                        {e.highlights.map((h: string, i: number) => (
                          <span key={i} className="pw-chip"><Sparkles size={11} className="text-[var(--gold)]" /> {h}</span>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            <aside className="space-y-4 lg:sticky lg:top-20">
              <div className="pw-card p-5">
                <div className="flex items-center gap-3 mb-2">
                  <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={equipped} sleeping={pet.sleeping} size={64} particles={false} title={pet.name} />
                  <div>
                    <p className="font-bold">{pet.name}’s journal</p>
                    <p className="text-xs pw-muted">Kept by {character.name}</p>
                  </div>
                </div>
                <p className="text-sm pw-muted">Each evening the diary collects what really happened that day and writes it in {character.name}’s voice. Memories and milestones are added too.</p>
              </div>
              {maxDays < 3650 && (
                <div className="pw-card p-5" style={{ borderColor: 'rgba(255,143,184,.4)' }}>
                  <p className="font-bold text-sm flex items-center gap-1.5"><Sparkles size={15} className="text-[var(--pink)]" /> Keep every page</p>
                  <p className="text-xs pw-muted mt-1">Free accounts keep {maxDays} days of diary history. Premium keeps the full story with advanced statistics.</p>
                  <Link to="/membership" className="pw-btn pw-btn-sm mt-3 w-full">See Premium</Link>
                </div>
              )}
              <div className="pw-card p-5">
                <p className="pw-eyebrow mb-2">More with {pet.name}</p>
                <div className="grid grid-cols-2 gap-2">
                  <Link to={`/play/${petId}/evolution`} className="pw-panel p-3 text-center hover:border-[var(--lav)]"><Sparkles size={16} className="mx-auto mb-1 text-[var(--lav)]" /><span className="text-xs font-bold">Evolution</span></Link>
                  <Link to={`/play/${petId}/chat`} className="pw-panel p-3 text-center hover:border-[var(--lav)]"><MessageCircle size={16} className="mx-auto mb-1 text-[var(--pink)]" /><span className="text-xs font-bold">AI Chat</span></Link>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    );
  }

  // ── EVOLUTION ───────────────────────────────────────────────────
  const ev = evo.data;
  const rules = DEFAULT_EVOLUTION_RULES;
  const reqFor: Record<string, { age?: number; level?: number; care?: number; friendship?: number; note?: string }> = {
    egg: { note: 'Hatches about 20 seconds after adoption' },
    baby: { note: 'Starting stage' },
    child: { age: rules.childAgeH, level: rules.childLevel, care: rules.minCare.child },
    teen: { age: rules.teenAgeH, level: rules.teenLevel, care: rules.minCare.teen },
    adult: { age: rules.adultAgeH, level: rules.adultLevel, care: rules.minCare.adult },
    legendary: { age: rules.legendaryAgeH, level: rules.legendaryLevel, care: rules.minCare.legendary, friendship: rules.legendaryFriendship },
  };
  const curIndex = STAGES.indexOf(pet.stage);
  const history: any[] = (ev?.history || data.evolution || []).slice().sort((a: any, b: any) => (a.at || 0) - (b.at || 0));

  return (
    <div className="pw-page">
      <FeatureHeader
        petId={petId}
        eyebrow={`Evolution · ${character.name}`}
        title={`${pet.name}’s evolution path`}
        subtitle="Growth depends on age, level, care quality and friendship. Your care and affinities choose one of three adult branches."
        actions={
          <Pill tone="lav" className="capitalize">
            {pet.stage}
            {pet.branch ? ` · ${character.branches.find((b) => b.id === pet.branch)?.title || pet.branch}` : ''}
          </Pill>
        }
      />
      {evo.loading && !ev ? (
        <PageLoader label="Reading the evolution record…" />
      ) : evo.error ? (
        <ErrorBox message={evo.error} onRetry={evo.reload} />
      ) : (
        <div className="space-y-5">
          <div className="pw-card p-5 sm:p-6 grid md:grid-cols-[220px_1fr] gap-6 items-center">
            <div className="rounded-3xl p-4 grid place-items-center" style={{ background: `radial-gradient(circle at 50% 55%, ${character.palette.accent}38, transparent 65%), var(--surface)` }}>
              <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={equipped} animation="happy" size={190} title={pet.name} />
            </div>
            <div>
              <h2 className="font-display font-semibold text-3xl">
                {pet.name} is <span className="pw-gradient-text capitalize">{pet.stage}</span>
              </h2>
              <p className="pw-muted mt-2">
                {pet.stage === 'legendary'
                  ? 'A legendary companion! You have raised a true friend through every stage.'
                  : ev?.next
                    ? `Next stage: ${ev.next.to}. Keep caring to reach it.`
                    : 'This companion has reached the final stage.'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
                {[
                  ['Age', `${(ev?.ageHours ?? data.ageHours).toFixed(1)}h`],
                  ['Level', `${pet.level}`],
                  ['Care score', `${Math.round(ev?.careScore ?? pet.careScore)}`],
                  ['Friendship', `${Math.round(ev?.friendship ?? pet.stats.friendship)}`],
                ].map(([l, v]) => (
                  <div key={l} className="pw-panel p-3">
                    <p className="text-[10px] pw-faint font-bold">{l}</p>
                    <p className="font-display font-semibold text-xl mt-0.5">{v}</p>
                  </div>
                ))}
              </div>
              {ev?.next && (
                <div className="flex flex-wrap gap-1.5 mt-4">
                  {ev.next.ageH > 0 && <Pill tone={(ev.ageHours ?? 0) >= ev.next.ageH ? 'mint' : 'default'}><Clock size={11} /> {ev.next.ageH}h age</Pill>}
                  {ev.next.level > 1 && <Pill tone={pet.level >= ev.next.level ? 'mint' : 'default'}>Lv {ev.next.level}</Pill>}
                  {ev.next.care > 0 && <Pill tone={(ev.careScore ?? 0) >= ev.next.care ? 'mint' : 'default'}>Care score {ev.next.care}</Pill>}
                  {ev.next.friendship !== undefined && <Pill tone={pet.stats.friendship >= ev.next.friendship ? 'mint' : 'default'}><Heart size={11} /> Friendship {ev.next.friendship}</Pill>}
                </div>
              )}
            </div>
          </div>

          <div className="pw-card p-5 sm:p-6">
            <h2 className="font-display font-semibold text-2xl mb-1">Stage roadmap</h2>
            <p className="pw-muted text-sm mb-4">Stages are shared by all companions; the art, perks and branches are unique to {character.name}.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {STAGES.map((s, i) => {
                const reached = i <= curIndex;
                const current = i === curIndex;
                const r = reqFor[s];
                return (
                  <div key={s} className={`pw-panel p-3 text-center relative ${current ? '!border-[var(--gold)]' : ''} ${reached ? '' : 'opacity-80'}`}>
                    {current && <span className="absolute -top-2 left-1/2 -translate-x-1/2 pw-chip pw-chip-gold !py-0.5 !text-[10px]">Current</span>}
                    <div className="grid place-items-center h-[96px]">
                      <PetCanvas characterId={pet.characterId} stage={s as Stage} branchId={reached ? pet.branch : null} size={86} particles={i >= 3 && reached} reducedMotion={!reached} title={`${s} stage`} />
                    </div>
                    <p className="font-display font-semibold capitalize mt-1">{s}</p>
                    <p className="text-[10px] pw-faint mt-0.5 min-h-[26px]">
                      {r.note || [r.age ? `${r.age}h` : null, r.level ? `Lv ${r.level}` : null, r.care ? `care ${r.care}` : null, r.friendship ? `friend ${r.friendship}` : null].filter(Boolean).join(' · ')}
                    </p>
                    <span className={`inline-flex mt-1.5 w-5 h-5 rounded-md items-center justify-center ${reached ? 'bg-[rgba(111,231,200,.2)] text-[var(--mint)]' : 'bg-[var(--surface)] pw-faint'}`}>
                      {reached ? <Check size={13} /> : <Lock size={11} />}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pw-card p-5 sm:p-6">
            <h2 className="font-display font-semibold text-2xl mb-1">{character.name}’s evolution branches</h2>
            <p className="pw-muted text-sm mb-4">At the teen → adult step, the highest affinity decides which form {pet.name} grows into. Keep caring the way you enjoy most.</p>
            <div className="grid md:grid-cols-3 gap-3">
              {character.branches.map((b) => {
                const active = pet.branch === b.id;
                return (
                  <div key={b.id} className="pw-panel p-4 relative overflow-hidden" style={{ borderColor: active ? b.accent : undefined }}>
                    {active && <span className="absolute top-2 right-2 pw-chip pw-chip-gold !text-[10px]">Chosen branch</span>}
                    <span className="w-9 h-9 rounded-xl grid place-items-center mb-2" style={{ background: `${b.accent}33`, color: b.accent }}>
                      <Wand2 size={18} />
                    </span>
                    <h3 className="font-display font-semibold text-lg">{b.title}</h3>
                    <p className="pw-muted text-sm mt-1">{b.description}</p>
                    <div className="mt-3">
                      <StatBar compact label={`${b.bias.replace(/^./, (c) => c.toUpperCase())} affinity`} value={pet.affinity?.[b.bias] ?? 0} color={b.accent} />
                    </div>
                    <div className="grid place-items-center mt-3 opacity-90">
                      <PetCanvas characterId={pet.characterId} stage={pet.stage === 'legendary' ? 'legendary' : 'adult'} branchId={b.id} size={92} particles={false} reducedMotion title={b.title} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pw-card p-5 sm:p-6">
            <h2 className="font-display font-semibold text-2xl mb-3">Evolution history</h2>
            {history.length === 0 ? (
              <p className="pw-muted text-sm">No evolutions recorded yet. {pet.stage === 'egg' ? `${pet.name} will hatch soon!` : 'Keep growing!'}</p>
            ) : (
              <ol className="relative border-l pl-5 space-y-4 ml-2" style={{ borderColor: 'var(--border)' }}>
                {history.map((h: any, i: number) => {
                  const from = h.fromStage ?? h.from_stage;
                  const to = h.toStage ?? h.to_stage;
                  return (
                    <li key={i} className="relative">
                      <span className="absolute -left-[27px] top-1.5 w-3 h-3 rounded-full" style={{ background: 'var(--gold)', boxShadow: '0 0 0 3px var(--bg)' }} />
                      <p className="font-bold text-sm capitalize">
                        {from === 'egg' && to === 'baby' ? 'Hatched from the egg' : `${from} → ${to}`}
                        {h.branch ? ` · ${h.branch} branch` : ''}
                      </p>
                      <p className="text-xs pw-faint">{h.at ? formatRelative(h.at, locale) : ''}</p>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <div className="pw-card p-5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-sm pw-muted">Curious how other companions grow? Visit the evolution gallery or the full collection.</p>
            <div className="flex gap-2 shrink-0">
              <Link to="/evolution" className="pw-btn pw-btn-secondary pw-btn-sm">Evolution gallery</Link>
              <Link to="/pets" className="pw-btn pw-btn-sm">Companion collection</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
//  AI CHAT + VOICE
// ════════════════════════════════════════════════════════════════════

const PROVIDER_LABEL: Record<string, string> = {
  external: 'AI provider',
  'local-persona': 'Local persona engine',
  'local-fallback': 'Local fallback (provider unavailable)',
  safety: 'Safety reply',
};

const VOICE_STYLES = [
  { id: 'playful', label: 'Playful', pitch: 1.35 },
  { id: 'bright', label: 'Bright', pitch: 1.55 },
  { id: 'calm', label: 'Calm', pitch: 0.9 },
  { id: 'deep', label: 'Deep', pitch: 0.65 },
];

const SUGGESTIONS = ['How are you feeling right now?', 'What did you do today?', 'Tell me a tiny make-believe story', 'I had a long day today.'];

function ChatExperience({ voiceMode }: { voiceMode: boolean }) {
  const { petId = '' } = useParams();
  const { me, refresh, toast, locale } = useApp();
  const { data, error, loading, reload } = usePet(petId);

  const [messages, setMessages] = useState<any[]>([]);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [memories, setMemories] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastMeta, setLastMeta] = useState<{ provider?: string; memoriesUsed?: string[]; newMemories?: string[]; fallback?: boolean } | null>(null);
  const [newMemory, setNewMemory] = useState('');
  const [memoryBusy, setMemoryBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [vset, setVset] = useState<Record<string, any>>({});
  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const pet = data?.pet;

  useEffect(() => {
    if (me?.settings) setVset(me.settings);
  }, [me?.settings]);

  const loadChat = useCallback(async () => {
    setLoadError(null);
    setLoaded(false);
    try {
      const [chatRes, memRes] = await Promise.all([api<any>(`/pets/${petId}/chat`), api<any>(`/pets/${petId}/memories`)]);
      setMessages(chatRes.messages || []);
      setUsage(chatRes.usage || null);
      setAiEnabled(chatRes.aiEnabled !== false);
      setAiConfigured(!!chatRes.aiConfigured);
      setMemories(memRes.memories || []);
      setLoaded(true);
    } catch (err) {
      setLoadError(errorMessage(err));
      setLoaded(true);
    }
  }, [petId]);

  useEffect(() => {
    setMessages([]);
    setMemories([]);
    setLoaded(false);
    setLastMeta(null);
    void loadChat();
  }, [loadChat]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, busy]);

  const voices = useMemo(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    return window.speechSynthesis.getVoices();
  }, [speaking]);

  const speak = useCallback(
    (text: string) => {
      if (!('speechSynthesis' in window)) return;
      try {
        const style = VOICE_STYLES.find((s) => s.id === vset.voice_style) || VOICE_STYLES[0];
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.pitch = style.pitch;
        u.rate = Number(vset.voice_rate) || 1;
        u.volume = vset.voice_volume === undefined ? 1 : Number(vset.voice_volume);
        const langMap: Record<Locale, string> = { en: 'en-US', fi: 'fi-FI', tr: 'tr-TR', de: 'de-DE', fr: 'fr-FR', es: 'es-ES' };
        u.lang = langMap[locale] || 'en-US';
        const match = voices.find((v) => v.lang === u.lang) || voices.find((v) => v.lang.startsWith(locale));
        if (match) u.voice = match;
        u.onstart = () => setSpeaking(true);
        u.onend = () => setSpeaking(false);
        u.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(u);
      } catch {
        setSpeaking(false);
      }
    },
    [vset.voice_style, vset.voice_rate, vset.voice_volume, voices, locale],
  );

  useEffect(() => {
    return () => {
      try {
        window.speechSynthesis?.cancel();
        recognitionRef.current?.stop?.();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const voiceAllowed = !!me?.entitlements?.voice;
  const voiceOn = !!vset.voice_enabled;
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const SR = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
  const recognitionSupported = !!SR;

  async function patchVoice(partial: Record<string, any>) {
    setVset((prev) => ({ ...prev, ...partial }));
    try {
      await api('/auth/account/settings', { method: 'PATCH', body: partial });
      await refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
      void refresh();
    }
  }

  async function send(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || busy) return;
    if (!pet || pet.stage === 'egg') {
      toast(`${pet?.name || 'Your companion'} is still an egg. Chat unlocks after hatching!`, 'info');
      return;
    }
    setInput('');
    setBusy(true);
    setMessages((prev) => [...prev, { id: `local-${Date.now()}`, role: 'user', content: text, createdAt: Date.now() }]);
    try {
      const res = await api<any>(`/pets/${petId}/chat`, { body: { message: text } });
      setMessages((prev) => [...prev, { id: res.messageId || `r-${Date.now()}`, role: 'assistant', content: res.reply, provider: res.provider, createdAt: Date.now() }]);
      setLastMeta({ provider: res.provider, memoriesUsed: res.memoriesUsed || [], newMemories: res.newMemories || [], fallback: res.provider === 'local-persona' && res.aiConfigured === true });
      if (res.usage) setUsage(res.usage);
      for (const m of res.newMemories || []) toast(`Remembered: “${m}”`, 'info', 'New memory saved');
      if ((res.newMemories || []).length > 0) {
        api<any>(`/pets/${petId}/memories`).then((m) => setMemories(m.memories || [])).catch(() => undefined);
      }
      if (voiceMode && voiceOn && voiceAllowed && autoSpeak) speak(res.reply);
      void refresh();
    } catch (err) {
      setMessages((prev) => prev.slice(0, -1));
      setInput(text);
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  function toggleListening() {
    if (!recognitionSupported) {
      toast('Speech recognition is not available in this browser. You can still type messages.', 'info');
      return;
    }
    if (listening) {
      try {
        recognitionRef.current?.stop?.();
      } catch {
        /* ignore */
      }
      setListening(false);
      return;
    }
    try {
      const rec = new SR();
      rec.lang = ({ en: 'en-US', fi: 'fi-FI', tr: 'tr-TR', de: 'de-DE', fr: 'fr-FR', es: 'es-ES' } as Record<string, string>)[locale] || 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      let finalText = '';
      rec.onresult = (ev: any) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const r = ev.results[i];
          if (r.isFinal) finalText += r[0].transcript;
          else interim += r[0].transcript;
        }
        setInput((finalText + interim).trimStart());
      };
      rec.onerror = (ev: any) => {
        setListening(false);
        if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') toast('Microphone permission was blocked. Allow it in your browser settings to speak.', 'error');
        else if (ev?.error === 'no-speech') toast('I did not hear anything. Tap the microphone and try again.', 'info');
        else toast('Speech recognition stopped. You can type instead.', 'info');
      };
      rec.onend = () => {
        setListening(false);
        const text = finalText.trim();
        if (text && voiceMode && autoSpeak) void send(text);
      };
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      toast('Could not start the microphone. Check browser permissions.', 'error');
    }
  }

  async function deleteMemory(id: string) {
    try {
      await api(`/pets/${petId}/memories/${id}`, { method: 'DELETE' });
      setMemories((prev) => prev.filter((m) => m.id !== id));
      toast('Memory deleted.', 'success');
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function addMemory(e: React.FormEvent) {
    e.preventDefault();
    const content = newMemory.trim();
    if (content.length < 2 || memoryBusy) return;
    setMemoryBusy(true);
    try {
      const res = await api<any>(`/pets/${petId}/memories`, { body: { content } });
      setMemories((prev) => [res.memory, ...prev]);
      setNewMemory('');
      toast('Memory saved.', 'success');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setMemoryBusy(false);
    }
  }

  async function clearChat() {
    setConfirmClear(false);
    try {
      await api(`/pets/${petId}/chat`, { method: 'DELETE' });
      setMessages([]);
      setLastMeta(null);
      toast('Conversation cleared.', 'success');
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function clearMemories() {
    try {
      await api(`/pets/${petId}/memories`, { method: 'DELETE' });
      setMemories([]);
      toast('All memories deleted.', 'success');
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  if (loading && !data) return <PageLoader label="Opening the conversation…" />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data || !pet) return <ErrorBox message="Companion not found." onRetry={reload} />;

  const character = getCharacter(pet.characterId);
  const isEgg = pet.stage === 'egg';
  const petAnim = listening ? 'idle' : busy ? 'eat' : speaking ? 'happy' : 'idle';

  return (
    <div className="pw-page">
      <FeatureHeader
        petId={petId}
        eyebrow={`${voiceMode ? 'Voice Chat' : 'AI Chat'} · ${character.name}`}
        title={voiceMode ? `Talk with ${pet.name}` : `Chat with ${pet.name}`}
        subtitle={`${character.name} answers in their own voice, shaped by personality, live needs and saved memories. Messages are moderated and never change game state.`}
        actions={
          usage ? <Pill tone={usage.used >= usage.limit ? 'danger' : 'lav'}>{usage.used}/{usage.limit} messages today</Pill> : undefined
        }
      />

      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-5 items-start">
        {/* Chat / voice panel */}
        <div className="pw-card p-4 sm:p-5 flex flex-col" style={{ minHeight: 560 }}>
          {isEgg ? (
            <div className="flex-1 grid place-items-center text-center py-10">
              <div>
                <PetCanvas characterId={pet.characterId} stage="egg" size={150} title="Egg" />
                <h2 className="font-display font-semibold text-2xl mt-3">{pet.name} is still an egg</h2>
                <p className="pw-muted text-sm mt-2 max-w-sm mx-auto">Chat becomes available after hatching. Eggs hatch about 20 seconds after adoption.</p>
                <Link to={`/play/${petId}`} className="pw-btn mt-4">Back to the room</Link>
              </div>
            </div>
          ) : (
            <>
              {!aiEnabled && (
                <div className="pw-panel p-3.5 mb-3 flex items-center justify-between gap-3" style={{ borderColor: 'rgba(255,209,102,.45)' }}>
                  <p className="text-sm"><span className="font-bold">AI chat is turned off</span> in your settings. Turn it on to talk with {pet.name}.</p>
                  <Link to="/settings?tab=ai" className="pw-btn pw-btn-sm">AI settings</Link>
                </div>
              )}
              {voiceMode && !voiceAllowed && (
                <div className="pw-card p-4 mb-3" style={{ borderColor: 'rgba(255,143,184,.45)', background: 'linear-gradient(120deg, rgba(139,108,255,.22), rgba(255,143,184,.16))' }}>
                  <p className="font-bold text-sm flex items-center gap-1.5"><Sparkles size={15} className="text-[var(--pink)]" /> Voice interaction is a Premium feature</p>
                  <p className="pw-muted text-xs mt-1">Your account is on the Free plan. You can still read this page and try text chat — Premium unlocks voice styles, speech input and spoken replies.</p>
                  <Link to="/membership" className="pw-btn pw-btn-sm mt-2.5">See Premium <ArrowRight size={13} /></Link>
                </div>
              )}

              {voiceMode && (
                <div className="pw-panel p-4 mb-3 flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative shrink-0">
                    <div className={`rounded-full p-1 ${listening ? 'pw-anim-ring' : ''}`} style={{ background: listening ? 'rgba(255,143,184,.25)' : 'transparent' }}>
                      <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={data.equipped} animation={petAnim} size={106} title={pet.name} />
                    </div>
                  </div>
                  <div className="flex-1 text-center sm:text-left">
                    <p className="font-display font-semibold text-xl">{listening ? 'Listening…' : busy ? `${pet.name} is thinking…` : speaking ? `${pet.name} is speaking…` : `Tap the microphone and say hello`}</p>
                    <p className="pw-muted text-xs mt-1">
                      {!recognitionSupported ? 'Speech recognition is not available in this browser. Type below instead.' : !speechSupported ? 'Speech playback is not available in this browser.' : voiceAllowed ? 'Speech uses your browser’s built-in recognition and voices. Nothing is sent to third parties by PAWBIT.' : 'Voice controls are locked on the Free plan.'}
                    </p>
                    <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-3">
                      <button
                        className={`pw-btn ${listening ? 'pw-btn-danger' : ''}`}
                        onClick={toggleListening}
                        disabled={!voiceAllowed || busy || !aiEnabled || !recognitionSupported}
                        aria-pressed={listening}
                      >
                        {listening ? <MicOff size={16} /> : <Mic size={16} />} {listening ? 'Stop listening' : 'Speak'}
                      </button>
                      {speaking && (
                        <button className="pw-btn pw-btn-secondary" onClick={() => { window.speechSynthesis.cancel(); setSpeaking(false); }}>
                          <Square size={14} /> Stop voice
                        </button>
                      )}
                      <button className="pw-btn pw-btn-secondary" onClick={() => speak(`Hello! I am ${pet.name}. I am happy to talk with you.`)} disabled={!voiceAllowed || !voiceOn || !speechSupported}>
                        <Volume2 size={15} /> Test voice
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <p className="text-[11px] pw-faint mb-2 leading-relaxed">
                You are chatting with an AI character, not a human. Replies are generated by software, may be inaccurate and never change your pet&apos;s stats. <a href="/terms#ai" className="underline">AI and Terms</a> · <a href="/privacy#ai" className="underline">Privacy</a>
              </p>
              {!aiConfigured && (
                <p className="text-[11px] pw-faint mb-2 flex items-center gap-1.5">
                  <Sparkles size={12} /> No external AI provider is configured on this server, so replies come from the built-in local persona engine.
                </p>
              )}

              <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 pr-1 mb-3" style={{ maxHeight: 380 }} aria-live="polite">
                {!loaded && <PageLoader label="Loading conversation…" />}
                {loadError && <ErrorBox message={loadError} onRetry={loadChat} />}
                {loaded && !loadError && messages.length === 0 && (
                  <div className="text-center py-6">
                    <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={data.equipped} size={110} title={pet.name} />
                    <p className="font-display font-semibold text-xl mt-2">Say hello to {pet.name}</p>
                    <p className="pw-muted text-sm mt-1">{character.dialogue?.greeting || `${character.name} is happy to see you.`}</p>
                  </div>
                )}
                {messages.map((m: any) => (
                  <div key={m.id} className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {m.role !== 'user' && (
                      <div className="shrink-0 mt-0.5">
                        <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} size={34} particles={false} title={pet.name} />
                      </div>
                    )}
                    <div className="max-w-[80%]">
                      <div
                        className="rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words"
                        style={{
                          background: m.role === 'user' ? 'linear-gradient(120deg, var(--primary), var(--primary-2))' : 'var(--surface-2)',
                          color: m.role === 'user' ? '#fff' : 'var(--text)',
                          border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                        }}
                      >
                        {m.content}
                      </div>
                      {m.role !== 'user' && (
                        <p className="text-[10px] pw-faint mt-1 flex flex-wrap items-center gap-1.5">
                          <span>{m.createdAt ? formatRelative(m.createdAt, locale) : ''}</span>
                          <span>·</span>
                          <span>{PROVIDER_LABEL[m.provider] || 'PAWBIT companion'}</span>
                          {voiceAllowed && voiceOn && speechSupported && (
                            <button className="underline hover:text-[var(--text)]" onClick={() => speak(m.content)} aria-label="Read this message aloud">
                              <Volume2 size={11} className="inline" /> Read aloud
                            </button>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
                {busy && (
                  <div className="flex gap-2.5 items-center pw-muted text-xs">
                    <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} size={30} particles={false} animation="eat" title={pet.name} />
                    <span className="flex items-center gap-1.5"><Spinner size={12} /> {pet.name} is thinking…</span>
                  </div>
                )}
              </div>

              {lastMeta && (lastMeta.memoriesUsed?.length || lastMeta.fallback) && (
                <p className="text-[11px] pw-faint mb-2">
                  {lastMeta.fallback && <span className="text-[var(--warn)] font-bold">The AI provider did not respond, so the local persona engine answered. </span>}
                  {!!lastMeta.memoriesUsed?.length && `Used ${lastMeta.memoriesUsed.length} saved memor${lastMeta.memoriesUsed.length === 1 ? 'y' : 'ies'} in this reply.`}
                </p>
              )}

              {messages.length === 0 && loaded && (
                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} className="pw-chip hover:border-[var(--lav)]" onClick={() => (voiceMode && voiceAllowed && autoSpeak ? void send(s) : setInput(s))} disabled={busy || !aiEnabled}>
                      {s}
                    </button>
                  ))}
                </div>
              )}

              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <label className="sr-only" htmlFor="chat-input">Message {pet.name}</label>
                <input id="chat-input" className="pw-input flex-1" value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} placeholder={aiEnabled ? `Message ${pet.name}…` : 'AI chat is turned off'} disabled={busy || !aiEnabled} />
                <button className="pw-btn !px-5" type="submit" disabled={busy || !input.trim() || !aiEnabled}>
                  {busy ? <Spinner size={16} /> : <Send size={16} />} <span className="hidden sm:inline">Send</span>
                </button>
              </form>
              <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                <p className="text-[10px] pw-faint">{pet.name} is an AI character, not a human. Chat is entertainment and never changes pet stats. {usage ? `${Math.max(0, usage.limit - usage.used)} messages left today.` : ''}</p>
                {messages.length > 0 && (
                  <button className="text-[11px] font-bold pw-muted hover:text-[var(--danger)] inline-flex items-center gap-1" onClick={() => setConfirmClear(true)}>
                    <Trash2 size={12} /> Clear chat
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Side: voice settings + memories */}
        <div className="space-y-4">
          {voiceMode && (
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-1 flex items-center gap-2"><Volume2 size={18} className="text-[var(--lav)]" /> Voice settings</h2>
              <p className="text-xs pw-muted mb-2">Saved to your account and shared with the Chrome extension.</p>
              <Toggle checked={voiceOn} disabled={!voiceAllowed} onChange={(v) => patchVoice({ voice_enabled: v })} label="Enable voice replies" description="Speak companion replies aloud when voice is on." />
              <div className="mt-3">
                <label className="pw-label" htmlFor="voice-style">Voice style</label>
                <select id="voice-style" className="pw-select" value={vset.voice_style || 'playful'} onChange={(e) => patchVoice({ voice_style: e.target.value })} disabled={!voiceAllowed || !voiceOn}>
                  {VOICE_STYLES.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label className="pw-label" htmlFor="voice-rate">Speed: {Number(vset.voice_rate ?? 1).toFixed(2)}×</label>
                  <input id="voice-rate" type="range" min={0.5} max={1.8} step={0.05} value={Number(vset.voice_rate ?? 1)} disabled={!voiceAllowed || !voiceOn} onChange={(e) => setVset((p) => ({ ...p, voice_rate: Number(e.target.value) }))} onMouseUp={(e) => patchVoice({ voice_rate: Number((e.target as HTMLInputElement).value) })} onTouchEnd={(e) => patchVoice({ voice_rate: Number((e.target as HTMLInputElement).value) })} onKeyUp={(e) => patchVoice({ voice_rate: Number((e.target as HTMLInputElement).value) })} className="w-full accent-[var(--primary)]" />
                </div>
                <div>
                  <label className="pw-label" htmlFor="voice-volume">Volume: {Math.round(Number(vset.voice_volume ?? 1) * 100)}%</label>
                  <input id="voice-volume" type="range" min={0} max={1} step={0.05} value={Number(vset.voice_volume ?? 1)} disabled={!voiceAllowed || !voiceOn} onChange={(e) => setVset((p) => ({ ...p, voice_volume: Number(e.target.value) }))} onMouseUp={(e) => patchVoice({ voice_volume: Number((e.target as HTMLInputElement).value) })} onTouchEnd={(e) => patchVoice({ voice_volume: Number((e.target as HTMLInputElement).value) })} onKeyUp={(e) => patchVoice({ voice_volume: Number((e.target as HTMLInputElement).value) })} className="w-full accent-[var(--primary)]" />
                </div>
              </div>
              <hr className="pw-divider" />
              <Toggle checked={autoSpeak} onChange={setAutoSpeak} label="Auto-speak replies" description="Read new replies and spoken messages automatically." />
              <Toggle
                checked={aiEnabled}
                onChange={async (v) => {
                  try {
                    await api('/auth/account/settings', { method: 'PATCH', body: { ai_enabled: v } });
                    setAiEnabled(v);
                    await refresh();
                    toast(v ? 'AI chat turned on.' : 'AI chat turned off.', 'success');
                  } catch (err) {
                    toast(errorMessage(err), 'error');
                  }
                }}
                label="AI chat enabled"
                description="Turn off to hide chat and send nothing to any AI provider."
              />
              <div className="pw-panel p-3 mt-2 text-[11px] pw-muted leading-relaxed">
                <p className="font-bold text-[var(--text)] mb-1">Browser support</p>
                <p className="flex items-center gap-1.5">{recognitionSupported ? <Check size={12} className="text-[var(--mint)]" /> : <Lock size={12} className="text-[var(--coral)]" />} Speech-to-text {recognitionSupported ? 'available' : 'not available in this browser'}</p>
                <p className="flex items-center gap-1.5">{speechSupported ? <Check size={12} className="text-[var(--mint)]" /> : <Lock size={12} className="text-[var(--coral)]" />} Spoken replies {speechSupported ? 'available' : 'not available in this browser'}</p>
              </div>
            </div>
          )}

          <div className="pw-card p-5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <h2 className="font-display font-semibold text-xl flex items-center gap-2"><Brain size={18} className="text-[var(--pink)]" /> Memories</h2>
              <span className="pw-chip">{memories.length}</span>
            </div>
            <p className="text-xs pw-muted mb-3">What {pet.name} remembers about you. Review, add or delete anything. Memories are used to make replies personal.</p>
            <form className="flex gap-2 mb-3" onSubmit={addMemory}>
              <label className="sr-only" htmlFor="new-memory">Add a memory</label>
              <input id="new-memory" className="pw-input flex-1 !py-2 text-sm" value={newMemory} onChange={(e) => setNewMemory(e.target.value)} maxLength={160} placeholder="e.g. My favorite color is teal" />
              <button className="pw-btn pw-btn-sm !px-3" type="submit" disabled={memoryBusy || newMemory.trim().length < 2} aria-label="Add memory">
                <Plus size={15} />
              </button>
            </form>
            {memories.length === 0 ? (
              <p className="text-sm pw-muted pw-panel p-4 text-center">No memories yet. Tell {pet.name} your name or something you love, like “My name is Sam and I love hiking.”</p>
            ) : (
              <ul className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {memories.map((m: any) => (
                  <li key={m.id} className="pw-panel p-3 flex items-start gap-2.5">
                    <Sparkles size={14} className="text-[var(--gold)] shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm leading-snug break-words">{m.content}</p>
                      <p className="text-[10px] pw-faint mt-1 capitalize">{m.type} · importance {m.importance} · {m.createdAt ? formatRelative(m.createdAt, locale) : ''}</p>
                    </div>
                    <button className="pw-faint hover:text-[var(--danger)] p-1" onClick={() => deleteMemory(m.id)} aria-label={`Delete memory: ${m.content}`}>
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {memories.length > 0 && (
              <button className="pw-btn pw-btn-ghost pw-btn-sm mt-2 w-full !text-[var(--danger)]" onClick={clearMemories}>
                <Trash2 size={13} /> Delete all memories
              </button>
            )}
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-lg mb-2">How this chat stays safe</h2>
            <ul className="space-y-2 text-xs pw-muted">
              <li className="flex gap-2"><Check size={13} className="text-[var(--mint)] shrink-0 mt-0.5" /> Messages are checked by moderation before any reply is generated.</li>
              <li className="flex gap-2"><Check size={13} className="text-[var(--mint)] shrink-0 mt-0.5" /> AI replies can never change pet stats, coins or items.</li>
              <li className="flex gap-2"><Check size={13} className="text-[var(--mint)] shrink-0 mt-0.5" /> {character.name} will not invent real gameplay events. Imagined play is framed as make-believe.</li>
              <li className="flex gap-2"><Check size={13} className="text-[var(--mint)] shrink-0 mt-0.5" /> The mascot is a character, not a human, and will not ask you for money or secrets.</li>
            </ul>
          </div>
        </div>
      </div>

      <Modal open={confirmClear} onClose={() => setConfirmClear(false)} title="Clear this conversation?" footer={
        <>
          <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => setConfirmClear(false)}>Keep chat</button>
          <button className="pw-btn pw-btn-danger pw-btn-sm" onClick={clearChat}><Trash2 size={14} /> Clear chat</button>
        </>
      }>
        <p className="text-sm pw-muted">This deletes the message history with {pet.name} for your account. Saved memories stay unless you delete them too. This cannot be undone.</p>
      </Modal>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
//  EVOLUTION GALLERY
// ════════════════════════════════════════════════════════════════════
function GalleryPage() {
  const gallery = useAsync<any>(() => api('/evolution/gallery'), []);
  if (gallery.loading && !gallery.data) return <PageLoader label="Opening the evolution gallery…" />;
  if (gallery.error && !gallery.data) return <ErrorBox message={gallery.error} onRetry={gallery.reload} />;
  const pets: any[] = gallery.data?.pets || [];

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow="Evolution Gallery"
        title="Every companion’s journey"
        subtitle="See where each of your companions is on the path from egg to legendary, and explore all twelve companions’ evolution branches."
        actions={<Link to="/pets" className="pw-btn pw-btn-sm">Companion collection <ArrowRight size={14} /></Link>}
      />

      <section className="mb-10">
        <h2 className="font-display font-semibold text-2xl mb-4 flex items-center gap-2"><Sparkles size={19} className="text-[var(--gold)]" /> Your companions</h2>
        {pets.length === 0 ? (
          <div className="pw-card p-8 text-center">
            <p className="font-bold text-lg">No companions to show yet.</p>
            <p className="pw-muted text-sm mt-1">Adopt a free companion to start a growth story.</p>
            <Link to="/adopt" className="pw-btn mt-4"><Heart size={15} /> Adopt a companion</Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {pets.map((g: any) => {
              const c = getCharacter(g.characterId);
              const idx = STAGES.indexOf(g.stage);
              return (
                <Link key={g.petId} to={`/play/${g.petId}/evolution`} className="pw-card pw-card-hover p-5 block">
                  <div className="flex items-center gap-3">
                    <div className="w-[84px] h-[84px] rounded-2xl grid place-items-center shrink-0" style={{ background: `radial-gradient(circle at 50% 58%, ${c.palette.accent}35, transparent 65%)` }}>
                      <PetCanvas characterId={g.characterId} stage={g.stage} branchId={g.branch} size={78} title={g.name} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display font-semibold text-xl truncate">{g.name}</h3>
                      <p className="text-xs pw-muted">{c.name} the {c.species} · Lv {g.level}</p>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        <Pill tone={g.stage === 'legendary' ? 'gold' : 'lav'} className="capitalize">{g.stage}</Pill>
                        {g.branch && <Pill tone="pink">{c.branches.find((b) => b.id === g.branch)?.title || g.branch}</Pill>}
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-between text-[10px] pw-faint mt-4 mb-1">
                    <span>Egg</span><span>Baby</span><span>Child</span><span>Teen</span><span>Adult</span><span>Legendary</span>
                  </div>
                  <div className="pw-bar">
                    <div className="pw-bar-fill" style={{ width: `${((idx + 1) / STAGES.length) * 100}%`, ['--bar-color' as any]: 'var(--gold)' }} />
                  </div>
                  <p className="text-xs pw-muted mt-3 flex items-center gap-1.5"><BookOpenText size={13} /> {g.history?.length || 0} recorded evolution{g.history?.length === 1 ? '' : 's'} · view path <ArrowRight size={12} /></p>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="mb-10">
        <h2 className="font-display font-semibold text-2xl mb-1">Evolution encyclopedia</h2>
        <p className="pw-muted text-sm mb-4">Each companion has three adult branches. The branch is chosen by the strongest affinity when a teen becomes an adult.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CHARACTERS.map((c) => (
            <div key={c.id} className="pw-card p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-[64px] h-[64px] rounded-2xl grid place-items-center shrink-0" style={{ background: `radial-gradient(circle at 50% 58%, ${c.palette.accent}35, transparent 65%)` }}>
                  <PetCanvas characterId={c.id} stage="adult" size={62} title={c.name} />
                </div>
                <div>
                  <h3 className="font-display font-semibold text-lg leading-tight">{c.name}</h3>
                  <p className="text-[11px] pw-faint">{c.species} · {c.title}</p>
                  <p className="text-[11px] pw-muted mt-0.5"><Sparkles size={10} className="inline" /> {c.ability.name}</p>
                </div>
              </div>
              <div className="space-y-2">
                {c.branches.map((b) => (
                  <div key={b.id} className="flex items-start gap-2.5 text-xs">
                    <span className="w-2.5 h-2.5 rounded-full mt-1 shrink-0" style={{ background: b.accent }} />
                    <span>
                      <span className="font-bold">{b.title}</span> <span className="pw-faint">({b.bias} affinity)</span>
                      <span className="pw-muted block leading-snug mt-0.5">{b.description}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <p className="text-xs pw-faint text-center">Stage requirements: child at {DEFAULT_EVOLUTION_RULES.childAgeH}h / Lv {DEFAULT_EVOLUTION_RULES.childLevel} / care {DEFAULT_EVOLUTION_RULES.minCare.child} · teen at {DEFAULT_EVOLUTION_RULES.teenAgeH}h / Lv {DEFAULT_EVOLUTION_RULES.teenLevel} / care {DEFAULT_EVOLUTION_RULES.minCare.teen} · adult at {DEFAULT_EVOLUTION_RULES.adultAgeH}h / Lv {DEFAULT_EVOLUTION_RULES.adultLevel} / care {DEFAULT_EVOLUTION_RULES.minCare.adult} · legendary at {DEFAULT_EVOLUTION_RULES.legendaryAgeH}h / Lv {DEFAULT_EVOLUTION_RULES.legendaryLevel} / care {DEFAULT_EVOLUTION_RULES.minCare.legendary} / friendship {DEFAULT_EVOLUTION_RULES.legendaryFriendship}.</p>
    </div>
  );
}
