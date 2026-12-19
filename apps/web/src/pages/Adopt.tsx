import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, Heart, Home, Lock, Sparkles, Star, Utensils } from 'lucide-react';
import type { CharacterConfig } from '@pawbit/engine';
import { api, errorMessage } from '../lib/api';
import { useApp } from '../lib/store';
import { Confetti, ErrorBox, PageHeader, PageLoader, Pill, Spinner } from '../components/ui';
import { AdoptScene } from '../components/AdoptScene';
import { PixelGlyph } from '../components/PixelGlyph';
import { PetCanvas } from '../components/PetCanvas';
import { AddToChromeButton } from '../components/AddToChrome';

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

function titleLabel(species: string, t: T): string {
  const key = `adopt.title.${slugify(species)}`;
  const out = t(key);
  return out === key ? species : out;
}

function traitLabel(trait: string, t: T): string {
  const key = `adopt.trait.${slugify(trait)}`;
  const out = t(key);
  return out === key ? trait : out;
}

function rarityLabel(rarity: string, t: T): string {
  return t(`adopt.rarity.${rarity}`);
}

interface Option {
  character: CharacterConfig;
  unlock: { owned: boolean; canAdopt: boolean; reason?: string; coins: number; level: number };
}
interface OptionsData {
  options: Option[];
  petCount: number;
  slots: number;
}

const RARITY_TONE: Record<string, 'default' | 'pink' | 'mint' | 'gold' | 'lav'> = {
  common: 'default',
  rare: 'lav',
  epic: 'pink',
  legendary: 'gold',
};

const ADOPT_STEP_KEYS = ['adopt.step.choose', 'adopt.step.name', 'adopt.step.hatch'] as const;

function AdoptSteps({ step }: { step: 1 | 2 | 3 }) {
  const { t } = useApp();
  return (
    <ol className="pw-adopt-steps mb-4 list-none p-0" aria-label={t('adopt.progress')}>
      {ADOPT_STEP_KEYS.map((labelKey, i) => {
        const n = (i + 1) as 1 | 2 | 3;
        const done = n < step;
        const active = n === step;
        return (
          <li
            key={labelKey}
            className={`pw-adopt-step ${active ? 'pw-adopt-step-active' : ''} ${done ? 'pw-adopt-step-done' : ''}`}
            aria-current={active ? 'step' : undefined}
          >
            {done ? <PixelGlyph name="check" size={12} accent="var(--mint)" /> : <span>{n}</span>}
            {t(labelKey)}
          </li>
        );
      })}
    </ol>
  );
}

export default function Adopt() {
  const { refresh, toast, track, t } = useApp();
  const navigate = useNavigate();
  const ctx = useOutletContext<{ reloadPets?: () => void }>() || {};
  const [data, setData] = useState<OptionsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [adopted, setAdopted] = useState<{ pet: any; unlocked: any[] } | null>(null);
  const [params] = useSearchParams();
  const pickedRef = useRef(false);

  async function load(silent = false) {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await api<OptionsData>('/adoption/options');
      setData(res);
    } catch (err) {
      if (!silent) setError(errorMessage(err));
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const selected = data?.options.find((o) => o.character.id === selectedId) || null;

  function pick(opt: Option) {
    if (!opt.unlock.canAdopt) {
      toast(opt.unlock.reason || t('adopt.toast.cannot'), 'info');
      return;
    }
    setSelectedId(opt.character.id);
    setName((prev) => prev || opt.character.name);
    setFormError(null);
    setStep(2);
  }

  // Preselect a companion when arriving from a link such as /adopt?pick=fixo.
  useEffect(() => {
    if (!data || step !== 1 || pickedRef.current) return;
    const want = params.get('pick');
    if (!want) return;
    pickedRef.current = true;
    const opt = data.options.find((o) => o.character.id === want);
    if (opt) pick(opt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, step, params]);

  async function confirmAdopt() {
    if (!selected) return;
    const clean = name.trim();
    if (!clean) {
      setFormError(t('adopt.err.name'));
      return;
    }
    if (clean.length > 24) {
      setFormError(t('adopt.err.nameLong'));
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const res = await api<any>('/pets/adopt', { body: { characterId: selected.character.id, name: clean } });
      setAdopted({ pet: res.pet, unlocked: res.unlocked || [] });
      setStep(3);
      track('pet_adopted_ui', { characterId: selected.character.id });
      void refresh();
      ctx.reloadPets?.();
      toast(t('adopt.toast.joined', { name: clean }), 'achievement', t('adopt.toast.newFriend'));
      for (const a of res.unlocked || []) {
        if (a?.id !== 'first-adoption') {
          const reward = a.gems
            ? t('adopt.toast.rewardGems', { name: a.name, coins: a.coins || 0, xp: a.xp || 0, gems: a.gems })
            : t('adopt.toast.reward', { name: a.name, coins: a.coins || 0, xp: a.xp || 0 });
          toast(reward, 'achievement', t('adopt.toast.achievementUnlocked'));
        }
      }
    } catch (err) {
      setFormError(errorMessage(err));
      // Refresh options quietly so slot / ownership states stay accurate.
      void load(true);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <PageLoader label={t('adopt.loading')} />;
  if (error || !data) return <ErrorBox message={error || t('adopt.loadError')} onRetry={() => void load()} />;

  // ── Step 3: adoption ceremony ───────────────────────────────────
  if (step === 3 && adopted && selected) {
    return (
      <div className="pw-page max-w-5xl mx-auto">
        <Confetti count={60} />
        <AdoptSteps step={3} />
        <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-5 items-start">
          <AdoptScene
            character={selected.character}
            petName={adopted.pet.name}
            stage="egg"
            badge={t('adopt.badge.hatching')}
            bubble={t('adopt.bubble.egg', { name: adopted.pet.name })}
          >
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { glyph: 'water' as const, label: t('adopt.care.water'), text: t('adopt.care.waterText') },
                { glyph: 'food' as const, label: t('adopt.care.snack'), text: t('adopt.care.snackText') },
                { glyph: 'play' as const, label: t('adopt.care.play'), text: t('adopt.care.playText') },
              ].map((s, i) => (
                <div key={s.label} className="pw-panel p-2.5 flex flex-col items-center gap-1">
                  <span className="w-7 h-7 rounded-lg grid place-items-center" style={{ background: 'var(--surface-3)', border: '2px solid var(--border)' }}>
                    <PixelGlyph name={s.glyph} size={16} accent={i === 0 ? 'var(--sky)' : i === 1 ? 'var(--gold)' : 'var(--pink)'} />
                  </span>
                  <span className="text-[11px] font-extrabold leading-tight">{s.label}</span>
                  <span className="text-[10px] pw-faint">{s.text}</span>
                </div>
              ))}
            </div>
          </AdoptScene>

          <div className="pw-card p-6 sm:p-8 text-center relative overflow-hidden">
            <div className="absolute inset-0 opacity-50 pointer-events-none" style={{ background: `radial-gradient(circle at 50% 20%, ${selected.character.palette.accent}33, transparent 62%)` }} aria-hidden />
            <div className="relative">
              <p className="pw-eyebrow mb-2 flex items-center justify-center gap-1.5">
                <PixelGlyph name="sparkles" size={14} accent="var(--gold)" /> {t('adopt.ceremony.eyebrow')}
              </p>
              <h1 className="font-display font-semibold text-3xl sm:text-4xl">
                {t('adopt.ceremony.welcomePrefix')} <span className="pw-gradient-text">{adopted.pet.name}</span>
                {t('adopt.ceremony.welcomeSuffix')}
              </h1>
              <p className="pw-muted mt-3 max-w-md mx-auto">
                {t('adopt.ceremony.desc', {
                  name: adopted.pet.name,
                  species: speciesLabel(selected.character.species, t),
                })}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 my-5">
                <Pill tone="lav"><Sparkles size={12} /> {selected.character.ability.name}</Pill>
                <Pill tone="pink"><Heart size={12} /> {traitLabel(selected.character.personality[0], t)}</Pill>
                <Pill tone="gold">{t('adopt.ceremony.eggStage')}</Pill>
              </div>
              <div className="pw-panel p-3.5 text-left mb-5">
                <p className="pw-eyebrow mb-2">{t('adopt.ceremony.firstMoments')}</p>
                <div className="space-y-2 text-sm">
                  {[
                    t('adopt.ceremony.tip1'),
                    t('adopt.ceremony.tip2'),
                    t('adopt.ceremony.tip3'),
                  ].map((line, i) => (
                    <p key={line} className="flex gap-2 pw-muted">
                      <span className="w-5 h-5 shrink-0 grid place-items-center rounded-md text-[10px] font-pixel" style={{ background: 'var(--surface-3)', color: 'var(--lav)', border: '1px solid var(--border)' }}>{i + 1}</span>
                      {line}
                    </p>
                  ))}
                </div>
              </div>
              {(adopted.unlocked || []).length > 0 && (
                <div className="pw-panel p-3.5 text-left mb-5">
                  <p className="pw-eyebrow mb-2">{t('adopt.ceremony.unlocked')}</p>
                  <div className="space-y-2">
                    {adopted.unlocked.map((a: any) => (
                      <div key={a.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-bold flex items-center gap-2">
                          <Star size={14} className="text-[var(--gold)]" /> {a.name}
                        </span>
                        <span className="pw-chip pw-chip-gold">
                          {a.gems
                            ? t('adopt.reward.chipGems', { coins: a.coins || 0, xp: a.xp || 0, gems: a.gems })
                            : t('adopt.reward.chip', { coins: a.coins || 0, xp: a.xp || 0 })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <button className="pw-btn pw-btn-lg w-full" onClick={() => navigate(`/play/${adopted.pet.id}?welcome=1`)}>
                <Home size={18} /> {t('adopt.openRoom', { name: adopted.pet.name })} <ArrowRight size={17} />
              </button>
              <p className="text-xs pw-faint mt-4">{t('adopt.guideNote')}</p>
              <div className="pw-panel p-3.5 mt-4 text-left">
                <p className="text-xs pw-muted leading-relaxed mb-3">{t('chrome.afterAdopt', { name: adopted.pet.name })}</p>
                <AddToChromeButton className="w-full" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Step 2: name & confirm ──────────────────────────────────────
  if (step === 2 && selected) {
    const c = selected.character;
    const trimmedName = name.trim();
    const nextLines = [
      t('adopt.next.egg', { name: trimmedName || t('adopt.yourCompanion') }),
      t('adopt.next.tour'),
      t('adopt.next.care'),
    ];
    return (
      <div className="pw-page max-w-5xl mx-auto">
        <button className="pw-btn pw-btn-ghost pw-btn-sm mb-3" onClick={() => setStep(1)}>
          <ChevronLeft size={16} /> {t('adopt.backToGallery')}
        </button>
        <AdoptSteps step={2} />
        <div className="grid grid-cols-1 md:grid-cols-[1.02fr_1fr] gap-5 items-start">
          <AdoptScene
            character={c}
            petName={name}
            stage="baby"
            bubble={
              trimmedName
                ? t('adopt.bubble.helloNamed', { name: trimmedName })
                : t('adopt.bubble.waiting', { name: c.name })
            }
          >
            <div className="flex flex-wrap justify-center gap-1.5">
              <Pill tone={RARITY_TONE[c.rarity]} className="capitalize">{rarityLabel(c.rarity, t)}</Pill>
              <Pill tone="lav"><Sparkles size={11} /> {c.ability.name}</Pill>
              <Pill tone="pink">{t('adopt.careLevel', { hearts: '♥'.repeat(c.difficulty) })}</Pill>
            </div>
            <p className="pw-muted text-sm mt-3 text-center leading-relaxed">{c.bio}</p>
          </AdoptScene>

          <div className="pw-card p-6 sm:p-7">
            <p className="pw-eyebrow mb-2">{t('adopt.stepOf')}</p>
            <h1 className="font-display font-semibold text-3xl">{t('adopt.nameTitle')}</h1>
            <p className="pw-muted text-sm mt-2">
              {t('adopt.nameIntro', { name: c.name, species: speciesLabel(c.species, t) })}{' '}
              {data.petCount > 0
                ? t('adopt.nameIntroMore', { number: data.petCount + 1 })
                : t('adopt.nameIntroFirst')}
            </p>

            <div className="mt-5">
              <label className="pw-label" htmlFor="pet-name">
                {t('adopt.companionName')}
              </label>
              <input
                id="pet-name"
                className="pw-input !text-lg font-bold"
                value={name}
                maxLength={24}
                onChange={(e) => setName(e.target.value)}
                placeholder={c.name}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void confirmAdopt();
                }}
                autoFocus
              />
              <div className="flex justify-between mt-1.5">
                <p className="text-xs pw-faint">{t('adopt.nameHint')}</p>
                <p className="text-xs pw-faint">{trimmedName.length}/24</p>
              </div>
              {formError && (
                <p className="text-sm text-[var(--danger)] font-bold mt-2" role="alert">
                  {formError}
                </p>
              )}
            </div>

            <div className="pw-panel p-4 mt-5 space-y-2.5 text-sm">
              <p className="font-bold">{t('adopt.whatNext')}</p>
              {nextLines.map((line) => (
                <p key={line} className="flex gap-2 pw-muted">
                  <Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> {line}
                </p>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 mt-6">
              <button className="pw-btn pw-btn-lg flex-1" onClick={confirmAdopt} disabled={busy || !trimmedName}>
                {busy ? <Spinner size={17} /> : <Heart size={17} />}{' '}
                {busy ? t('adopt.preparing') : t('adopt.cta.adoptName', { name: trimmedName || c.name })}
              </button>
              <button className="pw-btn pw-btn-secondary pw-btn-lg" onClick={() => setStep(1)} disabled={busy}>
                {t('adopt.cancel')}
              </button>
            </div>
            <p className="text-[11px] pw-faint mt-3">{t('adopt.freeNote')}</p>
          </div>
        </div>
      </div>
    );
  }

  // ── Step 1: gallery ─────────────────────────────────────────────
  const slotsFull = data.petCount >= data.slots;
  return (
    <div className="pw-page">
      <PageHeader
        eyebrow={t('adopt.step1.eyebrow')}
        title={t('adopt.title')}
        subtitle={
          data.petCount === 0
            ? t('adopt.subtitleFree')
            : t('adopt.subtitleSlots', { count: data.petCount, slots: data.slots })
        }
        actions={
          <>
            <span className="pw-chip">{t('adopt.slotsUsed', { count: data.petCount, slots: data.slots })}</span>
            <span className="pw-chip pw-chip-gold">{t('adopt.fee')}</span>
          </>
        }
      />
      <AdoptSteps step={1} />

      {slotsFull && (
        <div className="pw-card p-4 mb-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 justify-between" style={{ borderColor: 'rgba(255,209,102,.4)' }}>
          <p className="text-sm">
            <span className="font-bold">{t('adopt.full.title', { slots: data.slots })}</span>{' '}
            <span className="pw-muted">{t('adopt.full.desc')}</span>
          </p>
          <div className="flex gap-2 shrink-0">
            <Link to="/membership" className="pw-btn pw-btn-sm">{t('adopt.full.premium')}</Link>
            <Link to="/shop/special" className="pw-btn pw-btn-secondary pw-btn-sm">{t('adopt.full.buySlot')}</Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {data.options.map((opt) => {
          const c = opt.character;
          const locked = !opt.unlock.canAdopt;
          return (
            <div
              key={c.id}
              className={`pw-card p-4 flex flex-col gap-3 transition-all ${locked ? '' : 'pw-card-hover'}`}
              style={{ borderColor: opt.unlock.owned ? 'rgba(111,231,200,.4)' : undefined }}
            >
              <div className="relative rounded-2xl h-[176px] grid place-items-center overflow-hidden" style={{ background: `radial-gradient(circle at 50% 62%, ${c.palette.accent}33, transparent 62%), linear-gradient(180deg, rgba(255,255,255,.05), transparent)` }}>
                <span className="absolute top-2.5 left-2.5 pw-chip !text-[10px] capitalize">{rarityLabel(c.rarity, t)}</span>
                {opt.unlock.owned ? (
                  <span className="absolute top-2.5 right-2.5 pw-chip pw-chip-mint !text-[10px]"><Check size={11} /> {t('adopt.inHome')}</span>
                ) : null}
                <PetCanvas characterId={c.id} stage="child" animation="happy" size={136} title={c.name} />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-semibold text-lg leading-tight">{c.name}</h3>
                  <span className="text-[11px] pw-faint font-bold">{titleLabel(c.species, t)}</span>
                </div>
                <p className="text-xs pw-muted mt-0.5">
                  {speciesLabel(c.species, t)} · {c.personality.slice(0, 2).map((p) => traitLabel(p, t)).join(', ')}
                </p>
              </div>
              <p className="text-[13px] pw-muted leading-relaxed flex-1">{c.bio}</p>
              <div className="flex flex-wrap gap-1.5">
                <Pill tone="lav" className="!text-[11px]"><Sparkles size={11} /> {c.ability.name}</Pill>
                <Pill className="!text-[11px]"><Star size={11} /> {t('adopt.careLevel', { hearts: '♥'.repeat(c.difficulty) })}</Pill>
              </div>
              {locked ? (
                <div>
                  <button className="pw-btn pw-btn-secondary w-full" disabled>
                    <Lock size={15} /> {opt.unlock.owned ? t('adopt.alreadyAdopted') : t('adopt.locked')}
                  </button>
                  {opt.unlock.reason && <p className="text-[11px] pw-muted mt-1.5 text-center">{opt.unlock.reason}</p>}
                </div>
              ) : (
                <button className="pw-btn w-full" onClick={() => pick(opt)}>
                  {opt.unlock.coins > 0
                    ? t('adopt.cta.adoptFor', { coins: opt.unlock.coins })
                    : t('adopt.cta.chooseName', { name: c.name })}
                  <ArrowRight size={15} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="pw-card mt-6 p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <p className="text-sm pw-muted">
          <Utensils size={14} className="inline mr-1.5" /> {t('adopt.footerNote')}
        </p>
        {data.petCount > 0 && (
          <Link to="/dashboard" className="pw-btn pw-btn-ghost pw-btn-sm shrink-0">
            <ArrowLeft size={14} /> {t('adopt.backDashboard')}
          </Link>
        )}
      </div>
    </div>
  );
}
