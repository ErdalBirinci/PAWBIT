import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Droplets,
  Gamepad2,
  Heart,
  MessageCircle,
  Moon,
  Send,
  ShowerHead,
  Sparkles,
  Star,
  Utensils,
} from 'lucide-react';
import { FOODS, getCharacter, getWarnings, type PetAnimation, type UIGlyphName } from '@pawbit/engine';
import { api, errorMessage } from '../lib/api';
import { useApp } from '../lib/store';
import { usePet } from '../lib/usePet';
import { PetSubNav } from '../components/PetSubNav';
import { HabitatRoom } from '../components/HabitatRoom';
import { PetCanvas } from '../components/PetCanvas';
import { PixelIcon } from '../components/PixelIcon';
import { PixelGlyph } from '../components/PixelGlyph';
import { CareFx, careGainLabels, type CareBurst } from '../components/CareFx';
import { Confetti, ErrorBox, Modal, PageHeader, PageLoader, Pill, ProgressRing, Spinner, StatBar } from '../components/ui';
import { MOOD_LABEL, petMoodKey } from '../components/PetCard';

const ACTION_ANIM: Record<string, PetAnimation> = {
  feed: 'eat',
  water: 'happy',
  pet: 'love',
  hug: 'love',
  play: 'happy',
  train: 'happy',
  reward: 'happy',
  comfort: 'happy',
  brush: 'happy',
  bathe: 'happy',
  'clean-room': 'happy',
  medicine: 'happy',
  wake: 'happy',
};

const WARNING_TEXT: Record<string, string> = {
  hunger: 'is hungry',
  thirst: 'is thirsty',
  happiness: 'feels lonely',
  energy: 'is tired',
  hygiene: 'needs a bath',
  health: 'is not feeling well',
};

type OnboardTask = 'water' | 'feed' | 'play';

const ONBOARD_TASKS: { id: OnboardTask; title: string; short: string; hint: string; glyph: UIGlyphName }[] = [
  { id: 'water', title: 'Give water', short: 'A cool drink', hint: 'Press “Give water” — a cool drink makes your friend feel fresh.', glyph: 'water' },
  { id: 'feed', title: 'Feed a snack', short: 'Pick a food', hint: 'Press “Feed a snack” and choose something from your bag.', glyph: 'food' },
  { id: 'play', title: 'Play together', short: 'A little game', hint: 'Press “Play together” and watch your friend light up.', glyph: 'play' },
];

const onboardKey = (petId: string) => `pawbit.onboarding.${petId}`;

function loadOnboardDone(petId: string): OnboardTask[] {
  try {
    const raw = window.localStorage.getItem(onboardKey(petId));
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is OnboardTask => x === 'water' || x === 'feed' || x === 'play');
  } catch {
    return [];
  }
}

function saveOnboardDone(petId: string, done: OnboardTask[]): void {
  try {
    window.localStorage.setItem(onboardKey(petId), JSON.stringify(done));
  } catch {
    /* storage unavailable */
  }
}

export default function PetPlay() {
  const { petId = '' } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { reloadPets } = useOutletContext<{ reloadPets?: () => void }>() || {};
  const { refresh, toast } = useApp();
  const { data, error, loading, reload, act, refreshPet } = usePet(petId);

  const [anim, setAnimState] = useState<PetAnimation>('idle');
  const animTimer = useRef<number | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const bubbleTimer = useRef<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const celebrateTimer = useRef<number | null>(null);
  const [feedOpen, setFeedOpen] = useState(false);
  const [foods, setFoods] = useState<any[] | null>(null);
  const [feedErr, setFeedErr] = useState<string | null>(null);
  const [medOpen, setMedOpen] = useState(false);
  const [meds, setMeds] = useState<any[] | null>(null);
  const [medErr, setMedErr] = useState<string | null>(null);
  const [onboard, setOnboard] = useState(() => searchParams.get('welcome') === '1' && loadOnboardDone(petId).length < ONBOARD_TASKS.length);
  const [onboardDone, setOnboardDone] = useState<OnboardTask[]>(() => loadOnboardDone(petId));
  const [fx, setFx] = useState<CareBurst | null>(null);
  const fxTimer = useRef<number | null>(null);

  // Quick chat preview
  const [chatLog, setChatLog] = useState<{ role: 'user' | 'pet'; content: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatProvider, setChatProvider] = useState<string | null>(null);
  const [chatUsage, setChatUsage] = useState<{ used: number; limit: number } | null>(null);

  const pet = data?.pet;
  const stage = pet?.stage;
  const prevStage = useRef<string | null>(null);

  useEffect(() => {
    const done = loadOnboardDone(petId);
    setOnboardDone(done);
    setOnboard(searchParams.get('welcome') === '1' && done.length < ONBOARD_TASKS.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [petId]);

  const triggerFx = useCallback((action: string, labels: string[]) => {
    if (fxTimer.current) window.clearTimeout(fxTimer.current);
    setFx({ id: Date.now() + Math.floor(Math.random() * 1000), action, labels });
    fxTimer.current = window.setTimeout(() => setFx(null), 1600);
  }, []);

  const markOnboardStep = useCallback(
    (task: OnboardTask) => {
      setOnboardDone((prev) => {
        if (prev.includes(task)) return prev;
        const next = [...prev, task];
        saveOnboardDone(petId, next);
        return next;
      });
    },
    [petId],
  );

  const playAnim = useCallback((next: PetAnimation, ms = 2200) => {
    if (animTimer.current) window.clearTimeout(animTimer.current);
    setAnimState(next);
    if (next !== 'idle') {
      animTimer.current = window.setTimeout(() => setAnimState('idle'), ms);
    }
  }, []);

  const showBubble = useCallback((text: string) => {
    if (bubbleTimer.current) window.clearTimeout(bubbleTimer.current);
    setBubble(text);
    bubbleTimer.current = window.setTimeout(() => setBubble(null), 4200);
  }, []);

  const celebrateNow = useCallback(() => {
    setCelebrate(true);
    if (celebrateTimer.current) window.clearTimeout(celebrateTimer.current);
    celebrateTimer.current = window.setTimeout(() => setCelebrate(false), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (animTimer.current) window.clearTimeout(animTimer.current);
      if (bubbleTimer.current) window.clearTimeout(bubbleTimer.current);
      if (celebrateTimer.current) window.clearTimeout(celebrateTimer.current);
      if (fxTimer.current) window.clearTimeout(fxTimer.current);
    };
  }, []);

  // Egg: poll the server so hatching is noticed even in another tab.
  useEffect(() => {
    if (stage !== 'egg') return;
    const id = window.setInterval(() => {
      void refreshPet();
    }, 1500);
    return () => window.clearInterval(id);
  }, [stage, refreshPet]);

  // Celebrate hatching and evolutions.
  useEffect(() => {
    if (!pet) return;
    const before = prevStage.current;
    prevStage.current = stage;
    if (before === 'egg' && stage && stage !== 'egg') {
      celebrateNow();
      toast(`${pet.name} hatched! Say hello to your baby ${data?.character.species}.`, 'achievement', 'Welcome to the world');
      void refresh();
      reloadPets?.();
    }
  }, [stage, pet, data?.character.species, toast, refresh, reloadPets, celebrateNow]);

  // Load chat preview when available.
  useEffect(() => {
    if (!data || stage === 'egg') return;
    let alive = true;
    api<any>(`/pets/${petId}/chat`)
      .then((res) => {
        if (!alive) return;
        const last = (res.messages || []).slice(-4).map((m: any) => ({ role: m.role === 'user' ? 'user' : 'pet', content: m.content }));
        setChatLog((prev) => (prev.length ? prev : last));
        setChatUsage(res.usage || null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [petId, data?.pet?.stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const warnings = useMemo(() => {
    if (!pet || pet.stage === 'egg') return [];
    try {
      return getWarnings(pet);
    } catch {
      return [];
    }
  }, [pet]);

  if (loading && !data) return <PageLoader label="Waking your companion…" />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <ErrorBox message="Companion not found." onRetry={reload} />;

  const { habitat, equipped, quests, localHour } = data;
  const character = getCharacter(pet.characterId);
  const moodKey = petMoodKey(pet);
  const moodLabel = (MOOD_LABEL[moodKey] || { label: moodKey }).label;
  const stats = pet.stats;
  const night = pet.sleeping || localHour >= 21 || localHour < 6;
  const eggSecondsLeft = pet.stage === 'egg' && pet.hatchAt ? Math.max(0, Math.ceil((pet.hatchAt - Date.now()) / 1000)) : 0;

  async function runAction(action: string, extra: Record<string, unknown> = {}, label?: string) {
    if (busy) return;
    const beforeStats = data?.pet?.stats ? { ...data.pet.stats } : null;
    setBusy(action + (extra.foodId || extra.itemId || ''));
    try {
      const res = await act({ action, ...extra });
      if (res.ok) {
        playAnim(ACTION_ANIM[action] || 'happy');
        triggerFx(action, careGainLabels(action, res, beforeStats));
        if (action === 'water' || action === 'feed' || action === 'play') {
          if (!(action === 'feed' && res.reason === 'full')) markOnboardStep(action);
        }
        const msg = res.message || label || 'Done!';
        showBubble(msg);
        const bits: string[] = [];
        if (res.xpGained) bits.push(`+${res.xpGained} XP`);
        if (res.coinsGained) bits.push(`+${res.coinsGained} coins`);
        if (bits.length) toast(`${msg.replace(/^[^.]*\.\s*/, '')} ${bits.join(', ')}`.trim(), 'success');
        if (res.evolvedTo) {
          celebrateNow();
          toast(`${pet.name} evolved into the ${res.evolvedTo} stage!`, 'achievement', 'Evolution!');
          reloadPets?.();
        }
        for (const a of res.achievements || []) {
          toast(`${a.name} — +${a.coins || 0} coins, +${a.xp || 0} XP${a.gems ? `, +${a.gems} gems` : ''}`, 'achievement', 'Achievement unlocked');
        }
        if (action === 'feed' && extra.foodId) {
          setFoods((prev) => prev && prev.map((f) => (f.id === extra.foodId ? { ...f, quantity: f.quantity - 1 } : f)).filter((f) => f.quantity > 0));
        }
        if (action === 'medicine' && extra.itemId) {
          setMeds((prev) => prev && prev.map((m) => (m.id === extra.itemId ? { ...m, quantity: m.quantity - 1 } : m)).filter((m) => m.quantity > 0));
        }
        void refresh();
      } else {
        playAnim('idle');
        if (action === 'feed') setFoods(null);
        if (action === 'medicine') setMeds(null);
        toast(res.message || `${pet.name} cannot do that right now.`, 'info');
        if (res.reason === 'sleeping') showBubble(res.message || 'Zzz… sleeping.');
      }
      return res;
    } catch (err) {
      if (action === 'feed') setFoods(null);
      if (action === 'medicine') setMeds(null);
      toast(errorMessage(err), 'error');
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function loadFoods() {
    setFeedErr(null);
    try {
      const inv = await api<any>('/inventory');
      setFoods((inv.foods || []).filter((f: any) => f.quantity > 0));
    } catch (err) {
      setFeedErr(errorMessage(err));
    }
  }

  async function loadMeds() {
    setMedErr(null);
    try {
      const inv = await api<any>('/inventory');
      setMeds((inv.items || []).filter((i: any) => ['medicine', 'vitamins'].includes(i.id) && i.quantity > 0));
    } catch (err) {
      setMedErr(errorMessage(err));
    }
  }

  function openFeed() {
    setFeedOpen(true);
    if (foods === null) void loadFoods();
  }

  function openMedicine() {
    setMedOpen(true);
    if (meds === null) void loadMeds();
  }

  async function sendQuickChat() {
    const text = chatInput.trim();
    if (!text || chatBusy) return;
    setChatBusy(true);
    setChatInput('');
    setChatLog((prev) => [...prev.slice(-6), { role: 'user', content: text }]);
    try {
      const res = await api<any>(`/pets/${petId}/chat`, { body: { message: text } });
      setChatLog((prev) => [...prev.slice(-7), { role: 'pet', content: res.reply }]);
      setChatProvider(res.provider === 'external' ? 'AI connected' : res.provider === 'safety' ? 'Safety reply' : 'Local persona');
      if (res.usage) setChatUsage(res.usage);
      playAnim('happy');
      showBubble(res.reply.length > 90 ? res.reply.slice(0, 90) + '…' : res.reply);
      if (res.provider === 'external' || res.provider === 'local-persona') void refresh();
    } catch (err) {
      setChatLog((prev) => prev.slice(0, -1));
      setChatInput(text);
      toast(errorMessage(err), 'error');
    } finally {
      setChatBusy(false);
    }
  }

  function finishOnboarding() {
    setOnboard(false);
    navigate(`/play/${petId}`, { replace: true });
  }

  const careButtons: { action: string; label: string; icon: UIGlyphName; tone?: string; onClick?: () => void; active?: boolean }[] = pet.sleeping
    ? [
        { action: 'wake', label: 'Wake up', icon: 'sun', tone: 'gold' },
        { action: 'clean-room', label: 'Clean room', icon: 'sparkles' },
        { action: 'comfort', label: 'Comfort', icon: 'heart' },
      ]
    : [
        { action: 'feed', label: 'Feed', icon: 'food', tone: 'primary', onClick: openFeed },
        { action: 'water', label: 'Water', icon: 'water' },
        { action: 'pet', label: 'Pet', icon: 'paw' },
        { action: 'hug', label: 'Hug', icon: 'heart' },
        { action: 'play', label: 'Play together', icon: 'play' },
        { action: 'train', label: 'Train', icon: 'star' },
        { action: 'brush', label: 'Brush', icon: 'brush' },
        { action: 'bathe', label: 'Bathe', icon: 'bath' },
        { action: 'clean-room', label: 'Clean room', icon: 'sparkles' },
        { action: 'reward', label: 'Reward', icon: 'gift' },
        { action: 'comfort', label: 'Comfort', icon: 'heart' },
        { action: 'medicine', label: 'Medicine', icon: 'health', onClick: openMedicine },
        { action: 'sleep', label: 'Sleep', icon: 'moon' },
      ];

  const allOnboardDone = onboardDone.length >= ONBOARD_TASKS.length;
  const activeTask = ONBOARD_TASKS.find((t) => !onboardDone.includes(t.id));

  const ne = data.nextEvolution;
  const evoRows = ne
    ? [
        { label: 'Age', ok: data.ageHours >= ne.ageH, text: `${data.ageHours.toFixed(1)}h / ${ne.ageH}h` },
        { label: 'Level', ok: pet.level >= ne.level, text: `Lv ${pet.level} / ${ne.level}` },
        { label: 'Care score', ok: pet.careScore >= ne.care, text: `${Math.round(pet.careScore)} / ${ne.care}` },
        ...(ne.friendship !== undefined ? [{ label: 'Friendship', ok: stats.friendship >= ne.friendship, text: `${Math.round(stats.friendship)} / ${ne.friendship}` }] : []),
      ]
    : [];

  const petAnim: PetAnimation = pet.sleeping ? 'sleep' : anim;

  return (
    <div className="pw-page">
      {celebrate && <Confetti count={54} />}
      <PageHeader
        eyebrow={`Companion room · ${character.name} the ${character.species}`}
        title={pet.name}
        subtitle={`${character.title} · Level ${pet.level} · ${pet.stage === 'egg' ? 'Egg stage' : `${pet.stage[0].toUpperCase()}${pet.stage.slice(1)} stage`} · ${data.ageHours < 1 ? 'Just arrived' : `${data.ageHours.toFixed(1)}h together`}`}
        actions={
          <>
            <Pill tone="lav">Lv {pet.level}</Pill>
            <Pill tone={pet.sleeping ? 'lav' : pet.sick ? 'danger' : 'mint'}>{pet.sleeping ? 'Sleeping' : pet.sick ? 'Unwell' : moodLabel}</Pill>
            <Link to="/dashboard" className="pw-btn pw-btn-ghost pw-btn-sm"><ArrowLeft size={14} /> Dashboard</Link>
          </>
        }
      />
      <PetSubNav petId={petId} />

      <div className="grid lg:grid-cols-[1.55fr_1fr] gap-5 items-start">
        {/* ── Left column: room, care, quick chat ─────────────── */}
        <div className="space-y-4">
          {onboard && (
            <section className="pw-scene-panel p-3 sm:p-4 pw-anim-rise" aria-label="First moments checklist">
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-center sm:items-start">
                <div
                  className="relative w-[92px] h-[92px] rounded-xl grid place-items-center shrink-0 overflow-hidden"
                  style={{ background: `radial-gradient(circle at 50% 58%, ${character.palette.accent}55, transparent 68%), var(--surface-2)`, border: '2px solid var(--border-strong)' }}
                >
                  <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={equipped} sleeping={pet.sleeping} animation="happy" size={82} particles={false} title={pet.name} />
                </div>
                <div className="flex-1 min-w-0 w-full">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="pw-eyebrow mb-0.5">First moments</p>
                      <h2 className="font-display font-semibold text-lg sm:text-xl leading-tight">Three little moments with {pet.name}</h2>
                    </div>
                    <span className="pw-chip pw-chip-gold font-pixel">{onboardDone.length}/3</span>
                  </div>
                  {allOnboardDone ? (
                    <div className="mt-3 rounded-lg p-3" style={{ background: 'rgba(111, 231, 200, 0.12)', border: '2px solid rgba(111, 231, 200, 0.42)' }}>
                      <p className="font-display font-semibold text-lg flex items-center gap-2">
                        <PixelGlyph name="sparkles" size={18} /> {pet.name} is glowing!
                      </p>
                      <p className="text-sm pw-muted mt-1">You gave water, a snack and playtime. Every little moment builds your friendship.</p>
                      <button className="pw-btn pw-btn-sm mt-3" onClick={finishOnboarding}>
                        Let’s explore <PixelGlyph name="play" size={14} accent="#fff" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="grid sm:grid-cols-3 gap-2 mt-3">
                        {ONBOARD_TASKS.map((task) => {
                          const done = onboardDone.includes(task.id);
                          const available = pet.stage !== 'egg' && !pet.sleeping && !busy;
                          return (
                            <button
                              key={task.id}
                              type="button"
                              disabled={done || !available}
                              className="flex items-center gap-2.5 p-2.5 rounded-lg border-2 text-left transition-colors disabled:opacity-75 disabled:cursor-default hover:border-[var(--lav)]"
                              style={{
                                borderColor: done ? 'rgba(111, 231, 200, 0.5)' : 'var(--border-strong)',
                                background: done ? 'rgba(111, 231, 200, 0.1)' : 'var(--surface)',
                                boxShadow: done ? 'none' : '0 3px 0 var(--pixel-shadow)',
                              }}
                              onClick={() => {
                                if (task.id === 'water') void runAction('water', {}, 'Water');
                                else if (task.id === 'feed') openFeed();
                                else void runAction('play', {}, 'Play together');
                              }}
                            >
                              <span
                                className="w-8 h-8 rounded-md grid place-items-center shrink-0"
                                style={{ border: `2px solid ${done ? 'var(--mint)' : 'var(--border)'}`, background: 'var(--surface-2)', color: done ? 'var(--mint)' : 'var(--text)' }}
                              >
                                <PixelGlyph name={done ? 'check' : task.glyph} size={17} />
                              </span>
                              <span className="min-w-0">
                                <span className={`block text-xs font-extrabold ${done ? 'line-through opacity-70' : ''}`}>{task.title}</span>
                                <span className="block text-[11px] pw-muted leading-tight">{done ? 'Done!' : task.short}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                        <p className="text-xs pw-muted flex items-center gap-1.5">
                          <PixelGlyph name="sparkles" size={14} />
                          {pet.stage === 'egg'
                            ? 'Your egg hatches in about 20 seconds — these moments unlock right after.'
                            : pet.sleeping
                              ? `${pet.name} is asleep. Wake up first, then try the three moments.`
                              : activeTask?.hint}
                        </p>
                        <button className="pw-btn pw-btn-ghost pw-btn-sm shrink-0" onClick={finishOnboarding}>
                          Skip tour
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </section>
          )}

          <div className="relative">
            <HabitatRoom
              habitat={habitat}
              pet={{ characterId: pet.characterId, stage: pet.stage, branch: pet.branch, equipped, sleeping: pet.sleeping, animation: petAnim }}
              petSize={228}
              night={night}
              overlay={
                <>
                  <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5">
                    <span className="pw-chip !bg-[rgba(10,7,26,.55)] !text-white backdrop-blur">
                      {pet.sleeping ? <Moon size={12} /> : <Heart size={12} />} {pet.sleeping ? 'Sleeping' : moodLabel}
                    </span>
                    {pet.sick && <span className="pw-chip pw-chip-danger">Unwell</span>}
                    {night && !pet.sleeping && <span className="pw-chip !bg-[rgba(10,7,26,.55)] !text-white backdrop-blur"><Moon size={12} /> Night time</span>}
                  </div>
                  <div className="absolute top-3 right-3 z-10">
                    <span className="pw-chip !bg-[rgba(10,7,26,.55)] !text-white backdrop-blur">{character.ability.name}</span>
                  </div>
                  <CareFx burst={fx} />
                  {pet.stage === 'egg' && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center p-4" style={{ background: 'rgba(10,7,26,0.45)' }}>
                      <ProgressRing value={eggSecondsLeft <= 0 ? 100 : Math.max(0, Math.min(100, 100 - (eggSecondsLeft / 20) * 100))} size={86} color="var(--gold)" label="Egg hatching progress">
                        <span className="font-display font-semibold text-2xl text-white">{eggSecondsLeft <= 0 ? '!' : `${eggSecondsLeft}s`}</span>
                      </ProgressRing>
                      <p className="mt-3 font-bold text-white drop-shadow">Your egg is keeping warm…</p>
                      <p className="text-xs text-white/80 mt-1">It hatches automatically in about 20 seconds. Stay close!</p>
                    </div>
                  )}
                  {bubble && pet.stage !== 'egg' && (
                    <div className="absolute left-1/2 -translate-x-1/2 top-[7%] z-20 max-w-[82%] pw-anim-pop">
                      <div
                        className="relative rounded-xl px-4 py-2.5 text-sm font-extrabold text-center"
                        style={{ background: 'var(--surface-2)', border: '2px solid var(--pixel-edge)', boxShadow: '3px 3px 0 var(--pixel-edge)', color: 'var(--text)' }}
                      >
                        {bubble}
                        <span
                          className="absolute -bottom-[7px] left-1/2 -translate-x-1/2 w-3 h-3 rotate-45"
                          style={{ background: 'var(--surface-2)', borderRight: '2px solid var(--pixel-edge)', borderBottom: '2px solid var(--pixel-edge)' }}
                          aria-hidden
                        />
                      </div>
                    </div>
                  )}
                  </>
              }
            />
            {pet.stage !== 'egg' && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 hidden sm:block">
                <span className="pw-chip !bg-[rgba(10,7,26,.55)] !text-white backdrop-blur">
                  <Star size={12} className="text-[var(--gold)]" /> {pet.name} · {character.name}
                </span>
              </div>
            )}
          </div>

          {/* Care actions */}
          <div className="pw-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display font-semibold text-xl">Care for {pet.name}</h2>
              {pet.sleeping && <span className="pw-chip pw-chip-lav"><Moon size={12} /> Sleeping — wake them for most actions</span>}
            </div>
            {pet.stage === 'egg' ? (
              <p className="pw-muted text-sm">Your egg will hatch in about {eggSecondsLeft}s. Care actions unlock right after hatching.</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-5 gap-2">
                {careButtons.map((b) => {
                  const key = b.action + (b.action === 'feed' ? ':feed' : '');
                  const isBusy = busy === key || busy === b.action || (b.action === 'feed' && busy?.startsWith('feed'));
                  const activePulse = fx?.action === b.action;
                  return (
                    <button
                      key={b.action}
                      className={`relative flex flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 min-h-[58px] text-xs font-extrabold transition-all border-2 disabled:opacity-60 ${b.tone === 'primary' ? 'text-white' : b.tone === 'gold' ? 'pw-btn-gold' : 'pw-btn-secondary'} ${activePulse ? 'pw-anim-ring' : ''}`}
                      style={
                        b.tone === 'primary'
                          ? {
                              background: 'linear-gradient(180deg, color-mix(in srgb, var(--primary) 86%, #fff), var(--primary))',
                              borderColor: 'var(--pixel-edge)',
                              boxShadow: '0 4px 0 var(--pixel-edge)',
                            }
                          : { borderColor: 'var(--border-strong)', boxShadow: '0 3px 0 var(--pixel-shadow)' }
                      }
                      onClick={() => (b.onClick ? b.onClick() : void runAction(b.action, {}, b.label))}
                      disabled={!!busy}
                      aria-label={b.label}
                    >
                      {isBusy ? <Spinner size={19} /> : <PixelGlyph name={b.icon} size={21} accent={b.tone === 'primary' ? '#fff' : 'var(--pink)'} />}
                      <span className="leading-tight text-center">{b.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {pet.stage !== 'egg' && (
              <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t text-xs" style={{ borderColor: 'var(--border)' }}>
                <Link to="/arcade" className="pw-chip hover:border-[var(--lav)]"><Gamepad2 size={12} /> Play a mini-game</Link>
                <Link to={`/play/${petId}/health`} className="pw-chip hover:border-[var(--lav)]">Health center</Link>
                <Link to={`/play/${petId}/habitat`} className="pw-chip hover:border-[var(--lav)]">Decorate room</Link>
                <Link to={`/play/${petId}/evolution`} className="pw-chip hover:border-[var(--lav)]"><Sparkles size={12} /> Evolution</Link>
                <span className="pw-chip"><Utensils size={12} /> {FOODS.length} foods in the world</span>
              </div>
            )}
          </div>

          {/* Quick chat */}
          {pet.stage !== 'egg' && (
            <div className="pw-card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-display font-semibold text-xl flex items-center gap-2"><MessageCircle size={19} className="text-[var(--pink)]" /> Say hello to {pet.name}</h2>
                <Link to={`/play/${petId}/chat`} className="text-xs font-extrabold text-[var(--lav)] hover:underline inline-flex items-center gap-1">
                  Open full chat <ArrowRight size={12} />
                </Link>
              </div>
              <div className="space-y-2 mb-3 max-h-[190px] overflow-y-auto pr-1">
                {chatLog.length === 0 && <p className="text-sm pw-muted">Ask how {pet.name} is feeling, or tell them something about your day. {character.name} answers in their own voice.</p>}
                {chatLog.slice(-4).map((m, i) => (
                  <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className="max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed"
                      style={{ background: m.role === 'user' ? 'linear-gradient(120deg, var(--primary), var(--primary-2))' : 'var(--surface-2)', color: m.role === 'user' ? '#fff' : 'var(--text)', border: m.role === 'pet' ? '1px solid var(--border)' : 'none' }}
                    >
                      {m.content}
                    </div>
                  </div>
                ))}
                {chatBusy && <p className="text-xs pw-faint flex items-center gap-1.5"><Spinner size={12} /> {pet.name} is thinking…</p>}
              </div>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendQuickChat();
                }}
              >
                <label className="sr-only" htmlFor="quick-chat">Message {pet.name}</label>
                <input id="quick-chat" className="pw-input flex-1" value={chatInput} onChange={(e) => setChatInput(e.target.value)} maxLength={1000} placeholder={`Message ${pet.name}…`} disabled={chatBusy} />
                <button className="pw-btn !px-4" type="submit" disabled={chatBusy || !chatInput.trim()} aria-label="Send message">
                  {chatBusy ? <Spinner size={16} /> : <Send size={16} />}
                </button>
              </form>
              <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] pw-faint">
                {chatProvider && <span className="pw-chip !text-[10px]">{chatProvider}</span>}
                {chatUsage && <span>{chatUsage.used}/{chatUsage.limit} messages today</span>}
                <span>· {pet.name} is an AI character, not a human.</span>
              </div>
            </div>
          )}
        </div>

        {/* ── Right column: status, evolution, quests ─────────── */}
        <div className="space-y-4">
          <div className="pw-card p-4 sm:p-5">
            <h2 className="font-display font-semibold text-xl mb-3">Needs</h2>
            {pet.stage === 'egg' ? (
              <p className="text-sm pw-muted">Needs appear after hatching. The egg needs only time and a little patience.</p>
            ) : (
              <>
                <div className="space-y-3">
                  <StatBar label="Hunger" value={stats.hunger} color="var(--coral)" icon={<Utensils size={12} />} hint={stats.hunger < 35 ? 'Time for a snack.' : undefined} />
                  <StatBar label="Thirst" value={stats.thirst} color="var(--sky)" icon={<Droplets size={12} />} hint={stats.thirst < 35 ? 'Needs fresh water.' : undefined} />
                  <StatBar label="Happiness" value={stats.happiness} color="var(--pink)" icon={<Heart size={12} />} />
                  <StatBar label="Energy" value={stats.energy} color="var(--gold)" icon={<Sparkles size={12} />} />
                  <StatBar label="Health" value={stats.health} color="var(--mint)" icon={<Heart size={12} />} hint={pet.sick ? 'Unwell — Care Drops or rest will help.' : undefined} />
                  <StatBar label="Hygiene" value={stats.hygiene} color="var(--lav)" icon={<ShowerHead size={12} />} />
                </div>
                <hr className="pw-divider" />
                <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                  <StatBar compact label="Friendship" value={stats.friendship} color="var(--pink)" />
                  <StatBar compact label="Intelligence" value={stats.intelligence} color="var(--sky)" />
                  <StatBar compact label="Discipline" value={stats.discipline} color="var(--lav)" />
                  <div>
                    <p className="text-[10px] pw-faint font-bold mb-1">Care score</p>
                    <p className="font-display font-semibold text-lg leading-none">{Math.round(pet.careScore)}<span className="text-xs pw-faint">/100</span></p>
                  </div>
                </div>
                {pet.sleeping && (
                  <p className="mt-3 text-xs pw-muted flex items-center gap-1.5"><Moon size={13} /> {pet.name} is asleep{pet.wakeUntil ? ` — wakes automatically around ${new Date(pet.wakeUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}.</p>
                )}
              </>
            )}
          </div>

          {warnings.length > 0 && pet.stage !== 'egg' && (
            <div className="pw-card p-4" style={{ borderColor: 'rgba(255,209,102,.4)' }}>
              <p className="font-bold text-sm mb-1.5">Gentle reminders</p>
              <div className="flex flex-wrap gap-1.5">
                {warnings.map((w: any) => (
                  <Pill key={w.key} tone={w.severity === 'critical' ? 'danger' : 'gold'} className="!text-[11px]">
                    {pet.name} {WARNING_TEXT[w.key] || w.key}
                  </Pill>
                ))}
              </div>
              <p className="text-xs pw-muted mt-2">Needs have safe floors. Nothing bad happens if you take a break.</p>
            </div>
          )}

          {pet.stage !== 'egg' && ne && (
            <div className="pw-card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-display font-semibold text-xl capitalize">Next: {ne.to} stage</h2>
                <Link to={`/play/${petId}/evolution`} className="text-xs font-extrabold text-[var(--lav)] hover:underline">Details</Link>
              </div>
              <div className="space-y-2">
                {evoRows.map((r) => (
                  <div key={r.label} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2">
                      <span className={`w-5 h-5 rounded-md grid place-items-center ${r.ok ? 'bg-[rgba(111,231,200,.2)] text-[var(--mint)]' : 'bg-[var(--surface-3)] pw-faint'}`}>{r.ok ? <Check size={13} /> : null}</span>
                      <span className={r.ok ? 'pw-muted' : 'font-bold'}>{r.label}</span>
                    </span>
                    <span className={`text-xs font-extrabold tabular-nums ${r.ok ? 'text-[var(--mint)]' : ''}`}>{r.text}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs pw-muted mt-3">At the adult stage, your care and affinities pick one of {character.name}’s three adult branches.</p>
            </div>
          )}

          <div className="pw-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display font-semibold text-xl">Today’s quests</h2>
              <Link to="/quests" className="text-xs font-extrabold text-[var(--lav)] hover:underline">See all</Link>
            </div>
            <div className="space-y-2.5">
              {quests.slice(0, 4).map((q: any) => (
                <div key={q.id} className="flex items-center gap-2.5 text-xs">
                  <span className={`w-5 h-5 rounded-md grid place-items-center shrink-0 ${q.claimed ? 'bg-[rgba(111,231,200,.2)] text-[var(--mint)]' : q.complete ? 'bg-[rgba(255,209,102,.22)] text-[var(--gold)]' : 'bg-[var(--surface-3)] pw-faint'}`}>
                    {q.claimed || q.complete ? <Check size={12} /> : <PixelIcon icon="star" size={12} />}
                  </span>
                  <span className="flex-1 font-bold truncate">{q.name}</span>
                  <span className="pw-faint tabular-nums">{q.progress}/{q.target}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pw-card p-4 sm:p-5">
            <h2 className="font-display font-semibold text-xl mb-2 flex items-center gap-2"><Sparkles size={17} className="text-[var(--gold)]" /> {character.name}’s ability</h2>
            <p className="font-bold text-sm">{character.ability.name}</p>
            <p className="pw-muted text-sm mt-1">{character.ability.description}</p>
            <p className="text-xs pw-faint mt-3">Sleeps {character.sleep.start}:00–{character.sleep.end}:00 {character.sleep.nocturnal ? '(nocturnal)' : ''}</p>
          </div>
        </div>
      </div>

      {/* ── Feed modal ─────────────────────────────────────────── */}
      <Modal open={feedOpen} onClose={() => setFeedOpen(false)} title={`Feed ${pet.name}`} wide>
        {feedErr ? (
          <ErrorBox message={feedErr} onRetry={() => void loadFoods()} />
        ) : foods === null ? (
          <PageLoader label="Opening your food bag…" />
        ) : foods.length === 0 ? (
          <div className="text-center py-6">
            <p className="font-bold">Your food bag is empty.</p>
            <p className="pw-muted text-sm mt-1">Buy fruit, meals and treats in the food shop.</p>
            <Link to="/shop/food" className="pw-btn mt-4" onClick={() => setFeedOpen(false)}>Go to food shop</Link>
          </div>
        ) : (
          <>
            <p className="pw-muted text-sm mb-3">Choose food from your bag. {character.name} loves {character.preferredFoods.map((id) => FOODS.find((f) => f.id === id)?.name).filter(Boolean).slice(0, 2).join(' and ') || 'a variety of dishes'}.</p>
            <div className="grid sm:grid-cols-2 gap-2.5 max-h-[55vh] overflow-y-auto pr-1">
              {foods.map((f: any) => {
                const fav = character.preferredFoods.includes(f.id);
                return (
                  <button
                    key={f.id}
                    className="pw-panel p-3 flex items-center gap-3 text-left hover:border-[var(--lav)] transition-colors"
                    disabled={!!busy}
                    onClick={() => {
                      setFeedOpen(false);
                      void runAction('feed', { foodId: f.id }, `Ate ${f.name}`);
                    }}
                  >
                    <PixelIcon icon={f.icon} palette={f.palette} size={40} title={f.name} />
                    <span className="flex-1 min-w-0">
                      <span className="font-bold text-sm flex items-center gap-1.5">{f.name} {fav && <Pill tone="pink" className="!text-[10px] !px-1.5">Favorite</Pill>}</span>
                      <span className="text-[11px] pw-muted block mt-0.5">
                        +{f.hunger} hunger · +{f.happiness} happy{f.thirst ? ` · +${f.thirst} thirst` : ''}{f.health ? ` · ${f.health > 0 ? '+' : ''}${f.health} health` : ''}
                      </span>
                    </span>
                    <span className="pw-chip shrink-0">×{f.quantity}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </Modal>

      {/* ── Medicine modal ─────────────────────────────────────── */}
      <Modal open={medOpen} onClose={() => setMedOpen(false)} title={`Medicine for ${pet.name}`}>
        {medErr ? (
          <ErrorBox message={medErr} onRetry={() => void loadMeds()} />
        ) : meds === null ? (
          <PageLoader label="Checking your bag…" />
        ) : meds.length === 0 ? (
          <div className="text-center py-4">
            <p className="font-bold">No medicine in your bag.</p>
            <p className="pw-muted text-sm mt-1">Care Drops cure a mild illness. Sunny Vitamins give health a small boost. Rest and good care also help.</p>
            <Link to="/shop/medicine" className="pw-btn mt-4" onClick={() => setMedOpen(false)}>Visit the pharmacy</Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {meds.map((m: any) => (
              <button
                key={m.id}
                className="pw-panel p-3.5 flex items-center gap-3 text-left w-full hover:border-[var(--lav)]"
                disabled={!!busy}
                onClick={() => {
                  setMedOpen(false);
                  void runAction('medicine', { itemId: m.id }, m.id === 'vitamins' ? 'Took Sunny Vitamins' : 'Took Care Drops');
                }}
              >
                <PixelIcon icon={m.icon} palette={m.palette} size={38} title={m.name} />
                <span className="flex-1">
                  <span className="font-bold text-sm block">{m.name}</span>
                  <span className="text-xs pw-muted">{m.description}</span>
                </span>
                <span className="pw-chip">×{m.quantity}</span>
              </button>
            ))}
            {!pet.sick && <p className="text-xs pw-muted">Your companion does not seem sick right now. Vitamins still give a small health boost.</p>}
          </div>
        )}
      </Modal>

    </div>
  );
}
