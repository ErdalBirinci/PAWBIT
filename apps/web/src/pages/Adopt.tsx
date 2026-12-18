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

interface Option {
  character: CharacterConfig;
  unlock: { owned: boolean; canAdopt: boolean; reason?: string; coins: number; level: number };
}
interface OptionsData {
  options: Option[];
  petCount: number;
  slots: number;
}

const RARITY_TONE: Record<string, 'default' | 'pink' | 'mint' | 'gold' | 'lav'> = { common: 'default', rare: 'lav', epic: 'pink', legendary: 'gold' };

const ADOPT_STEPS = ['Choose', 'Name', 'Hatch'] as const;

function AdoptSteps({ step }: { step: 1 | 2 | 3 }) {
  return (
    <ol className="pw-adopt-steps mb-4 list-none p-0" aria-label="Adoption progress">
      {ADOPT_STEPS.map((label, i) => {
        const n = (i + 1) as 1 | 2 | 3;
        const done = n < step;
        const active = n === step;
        return (
          <li
            key={label}
            className={`pw-adopt-step ${active ? 'pw-adopt-step-active' : ''} ${done ? 'pw-adopt-step-done' : ''}`}
            aria-current={active ? 'step' : undefined}
          >
            {done ? <PixelGlyph name="check" size={12} accent="var(--mint)" /> : <span>{n}</span>}
            {label}
          </li>
        );
      })}
    </ol>
  );
}

export default function Adopt() {
  const { refresh, toast, track } = useApp();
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
      toast(opt.unlock.reason || 'You cannot adopt this companion right now.', 'info');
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
      setFormError('Give your companion a name.');
      return;
    }
    if (clean.length > 24) {
      setFormError('Names can have up to 24 characters.');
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
      toast(`${clean} joined your home!`, 'achievement', 'A new friend');
      for (const a of res.unlocked || []) {
        if (a?.id !== 'first-adoption') toast(`${a.name} — +${a.coins || 0} coins, +${a.xp || 0} XP${a.gems ? `, +${a.gems} gems` : ''}`, 'achievement', 'Achievement unlocked');
      }
    } catch (err) {
      setFormError(errorMessage(err));
      // Refresh options quietly so slot / ownership states stay accurate.
      void load(true);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <PageLoader label="Opening the adoption gallery…" />;
  if (error || !data) return <ErrorBox message={error || 'Could not load companions.'} onRetry={() => void load()} />;

  // ── Step 3: adoption ceremony ───────────────────────────────────
  if (step === 3 && adopted && selected) {
    return (
      <div className="pw-page max-w-5xl mx-auto">
        <Confetti count={60} />
        <AdoptSteps step={3} />
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-5 items-start">
          <AdoptScene
            character={selected.character}
            petName={adopted.pet.name}
            stage="egg"
            badge="Hatching soon"
            bubble={`Crack… ${adopted.pet.name}'s egg is wobbling!`}
          >
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { glyph: 'water' as const, label: 'Give water', text: 'Fresh and cool' },
                { glyph: 'food' as const, label: 'Feed a snack', text: 'From your bag' },
                { glyph: 'play' as const, label: 'Play together', text: 'A quick game' },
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
                <PixelGlyph name="sparkles" size={14} accent="var(--gold)" /> Adoption ceremony
              </p>
              <h1 className="font-display font-semibold text-3xl sm:text-4xl">
                Welcome home, <span className="pw-gradient-text">{adopted.pet.name}</span>!
              </h1>
              <p className="pw-muted mt-3 max-w-md mx-auto">
                {adopted.pet.name} the {selected.character.species} is settling into a cozy egg. It will hatch in about 20 seconds — stay close and say hello!
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 my-5">
                <Pill tone="lav"><Sparkles size={12} /> {selected.character.ability.name}</Pill>
                <Pill tone="pink"><Heart size={12} /> {selected.character.personality[0]}</Pill>
                <Pill tone="gold">Egg stage</Pill>
              </div>
              <div className="pw-panel p-3.5 text-left mb-5">
                <p className="pw-eyebrow mb-2">Your first moments together</p>
                <div className="space-y-2 text-sm">
                  {[
                    'Open the room and watch the egg hatch.',
                    'Complete three tiny care steps: water, snack and play.',
                    'Watch your new friend react and grow closer to you.',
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
                  <p className="pw-eyebrow mb-2">Unlocked</p>
                  <div className="space-y-2">
                    {adopted.unlocked.map((a: any) => (
                      <div key={a.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-bold flex items-center gap-2">
                          <Star size={14} className="text-[var(--gold)]" /> {a.name}
                        </span>
                        <span className="pw-chip pw-chip-gold">+{a.coins} coins · +{a.xp} XP{a.gems ? ` · +${a.gems} gems` : ''}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <button className="pw-btn pw-btn-lg w-full" onClick={() => navigate(`/play/${adopted.pet.id}?welcome=1`)}>
                <Home size={18} /> Open {adopted.pet.name}'s room <ArrowRight size={17} />
              </button>
              <p className="text-xs pw-faint mt-4">A short, three-step care guide starts when you open the room.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Step 2: name & confirm ──────────────────────────────────────
  if (step === 2 && selected) {
    const c = selected.character;
    return (
      <div className="pw-page max-w-5xl mx-auto">
        <button className="pw-btn pw-btn-ghost pw-btn-sm mb-3" onClick={() => setStep(1)}>
          <ChevronLeft size={16} /> Back to gallery
        </button>
        <AdoptSteps step={2} />
        <div className="grid md:grid-cols-[1.02fr_1fr] gap-5 items-start">
          <AdoptScene
            character={c}
            petName={name}
            stage="baby"
            bubble={name.trim() ? `Hello! I can't wait to be ${name.trim()}!` : `${c.name} is waiting for a name…`}
          >
            <div className="flex flex-wrap justify-center gap-1.5">
              <Pill tone={RARITY_TONE[c.rarity]} className="capitalize">{c.rarity}</Pill>
              <Pill tone="lav"><Sparkles size={11} /> {c.ability.name}</Pill>
              <Pill tone="pink">{'♥'.repeat(c.difficulty)} care</Pill>
            </div>
            <p className="pw-muted text-sm mt-3 text-center leading-relaxed">{c.bio}</p>
          </AdoptScene>

          <div className="pw-card p-6 sm:p-7">
            <p className="pw-eyebrow mb-2">Step 2 of 3</p>
            <h1 className="font-display font-semibold text-3xl">Name your new friend</h1>
            <p className="pw-muted text-sm mt-2">
              You are adopting {c.name} the {c.species} for free. {data.petCount > 0 ? `This will be companion number ${data.petCount + 1} in your home.` : 'This is your very first companion.'}
            </p>

            <div className="mt-5">
              <label className="pw-label" htmlFor="pet-name">
                Companion name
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
                <p className="text-xs pw-faint">1–24 characters. You can pick anything you like.</p>
                <p className="text-xs pw-faint">{name.trim().length}/24</p>
              </div>
              {formError && (
                <p className="text-sm text-[var(--danger)] font-bold mt-2" role="alert">
                  {formError}
                </p>
              )}
            </div>

            <div className="pw-panel p-4 mt-5 space-y-2.5 text-sm">
              <p className="font-bold">What happens next</p>
              {[
                `${name.trim() || 'Your companion'} arrives as an egg and hatches in about 20 seconds.`,
                'You get a short tour of care, games, chat and the room.',
                'Feed, give water, play and let your friend rest. Essential care is always free.',
              ].map((line) => (
                <p key={line} className="flex gap-2 pw-muted">
                  <Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> {line}
                </p>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 mt-6">
              <button className="pw-btn pw-btn-lg flex-1" onClick={confirmAdopt} disabled={busy || !name.trim()}>
                {busy ? <Spinner size={17} /> : <Heart size={17} />} {busy ? 'Preparing the nursery…' : `Adopt ${name.trim() || c.name}`}
              </button>
              <button className="pw-btn pw-btn-secondary pw-btn-lg" onClick={() => setStep(1)} disabled={busy}>
                Cancel
              </button>
            </div>
            <p className="text-[11px] pw-faint mt-3">Free · no payment details needed</p>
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
        eyebrow="Step 1 of 3 · Choose"
        title="Adopt a companion"
        subtitle={`All twelve companions are ready to meet you. ${data.petCount === 0 ? 'Your first companion is completely free.' : `You are using ${data.petCount} of ${data.slots} pet slots.`}`}
        actions={
          <>
            <span className="pw-chip">{data.petCount}/{data.slots} slots used</span>
            <span className="pw-chip pw-chip-gold">Adoption fee: 0 coins for starters</span>
          </>
        }
      />
      <AdoptSteps step={1} />

      {slotsFull && (
        <div className="pw-card p-4 mb-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 justify-between" style={{ borderColor: 'rgba(255,209,102,.4)' }}>
          <p className="text-sm">
            <span className="font-bold">Your home is full ({data.slots} of {data.slots} slots).</span>{' '}
            <span className="pw-muted">Free up space or unlock more slots to adopt another companion.</span>
          </p>
          <div className="flex gap-2 shrink-0">
            <Link to="/membership" className="pw-btn pw-btn-sm">Get Premium (6 slots)</Link>
            <Link to="/shop/special" className="pw-btn pw-btn-secondary pw-btn-sm">Buy a slot</Link>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {data.options.map((opt) => {
          const c = opt.character;
          const locked = !opt.unlock.canAdopt;
          return (
            <div
              key={c.id}
              className={`pw-card p-4 flex flex-col gap-3 transition-all ${locked ? 'opacity-80' : 'pw-card-hover'}`}
              style={{ borderColor: opt.unlock.owned ? 'rgba(111,231,200,.4)' : undefined }}
            >
              <div className="relative rounded-2xl h-[176px] grid place-items-center overflow-hidden" style={{ background: `radial-gradient(circle at 50% 62%, ${c.palette.accent}33, transparent 62%), linear-gradient(180deg, rgba(255,255,255,.05), transparent)` }}>
                <span className="absolute top-2.5 left-2.5 pw-chip !text-[10px] capitalize">{c.rarity}</span>
                {opt.unlock.owned ? (
                  <span className="absolute top-2.5 right-2.5 pw-chip pw-chip-mint !text-[10px]"><Check size={11} /> In your home</span>
                ) : null}
                <PetCanvas characterId={c.id} stage="child" animation="happy" size={136} title={c.name} />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-semibold text-lg leading-tight">{c.name}</h3>
                  <span className="text-[11px] pw-faint font-bold">{c.title}</span>
                </div>
                <p className="text-xs pw-muted mt-0.5">{c.species} · {c.personality.slice(0, 2).join(', ')}</p>
              </div>
              <p className="text-[13px] pw-muted leading-relaxed flex-1">{c.bio}</p>
              <div className="flex flex-wrap gap-1.5">
                <Pill tone="lav" className="!text-[11px]"><Sparkles size={11} /> {c.ability.name}</Pill>
                <Pill className="!text-[11px]"><Star size={11} /> {'♥'.repeat(c.difficulty)} care</Pill>
              </div>
              {locked ? (
                <div>
                  <button className="pw-btn pw-btn-secondary w-full" disabled>
                    <Lock size={15} /> {opt.unlock.owned ? 'Already adopted' : 'Locked'}
                  </button>
                  {opt.unlock.reason && <p className="text-[11px] pw-muted mt-1.5 text-center">{opt.unlock.reason}</p>}
                </div>
              ) : (
                <button className="pw-btn w-full" onClick={() => pick(opt)}>
                  {opt.unlock.coins > 0 ? `Adopt for ${opt.unlock.coins} coins` : 'Choose ' + c.name}
                  <ArrowRight size={15} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="pw-card mt-6 p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <p className="text-sm pw-muted">
          <Utensils size={14} className="inline mr-1.5" /> Every companion comes with starter food and their own room. Favorite mini-games, foods and evolution paths are listed on each card's details in the game.
        </p>
        {data.petCount > 0 && (
          <Link to="/dashboard" className="pw-btn pw-btn-ghost pw-btn-sm shrink-0">
            <ArrowLeft size={14} /> Back to dashboard
          </Link>
        )}
      </div>
    </div>
  );
}
