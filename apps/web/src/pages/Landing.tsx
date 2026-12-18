import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Brain,
  Check,
  ChevronDown,
  Chrome,
  Gamepad2,
  Gift,
  Heart,
  HeartHandshake,
  Home as HomeIcon,
  MessageCircle,
  Mic,
  Moon,
  Palette,
  PawPrint,
  ShieldCheck,
  Sparkles,
  Star,
  Utensils,
  Users,
  Wand2,
  Droplets,
} from 'lucide-react';
import { CHARACTERS, FOODS, GAMES, STAGES, getCharacter, type CharacterConfig, type Stage } from '@pawbit/engine';
import { useApp } from '../lib/store';
import { PublicFooter, PublicHeader } from '../components/PublicChrome';
import { PetCanvas } from '../components/PetCanvas';
import { PixelIcon } from '../components/PixelIcon';
import { HabitatRoom } from '../components/HabitatRoom';
import { Modal, Pill } from '../components/ui';

const STAGE_LABEL: Record<Stage, string> = { egg: 'Egg', baby: 'Baby', child: 'Child', teen: 'Teen', adult: 'Adult', legendary: 'Legendary' };
const RARITY_TONE: Record<string, 'default' | 'pink' | 'mint' | 'gold' | 'lav'> = { common: 'default', rare: 'lav', epic: 'pink', legendary: 'gold' };

function CharacterCard({ c, onOpen }: { c: CharacterConfig; onOpen: (c: CharacterConfig) => void }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      onClick={() => onOpen(c)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      className="pw-card pw-card-hover p-4 text-left flex flex-col gap-3 w-full group"
    >
      <div className="relative rounded-2xl h-[168px] grid place-items-center overflow-hidden" style={{ background: `radial-gradient(circle at 50% 62%, ${c.palette.accent}33, transparent 62%), linear-gradient(180deg, rgba(255,255,255,.05), transparent)` }}>
        <span className="absolute top-2.5 left-2.5 pw-chip !text-[10px] capitalize">{c.rarity}</span>
        <div className="absolute top-2.5 right-2.5 flex gap-0.5" title={`Care difficulty ${c.difficulty}/3`} aria-label={`Care difficulty ${c.difficulty} of 3`}>
          {[1, 2, 3].map((n) => (
            <Heart key={n} size={12} fill={n <= c.difficulty ? 'var(--pink)' : 'none'} color={n <= c.difficulty ? 'var(--pink)' : 'var(--faint)'} />
          ))}
        </div>
        <div className={hover ? 'pw-anim-bob' : ''}>
          <PetCanvas characterId={c.id} stage="child" animation={hover ? 'happy' : 'idle'} size={132} title={c.name} />
        </div>
      </div>
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-semibold text-lg leading-tight">{c.name}</h3>
          <span className="text-[11px] pw-faint font-bold">{c.title}</span>
        </div>
        <p className="text-xs pw-muted mt-0.5">
          {c.species} · {c.personality.slice(0, 2).join(', ')}
        </p>
      </div>
      <p className="text-[13px] pw-muted leading-relaxed line-clamp-2 flex-1">{c.bio}</p>
      <div className="flex items-center justify-between gap-2 pt-1">
        <Pill tone="lav" className="!text-[11px]">
          <Sparkles size={11} /> {c.ability.name}
        </Pill>
        <span className="text-[11px] font-extrabold text-[var(--lav)] inline-flex items-center gap-1 group-hover:gap-2 transition-all">
          Inspect <ArrowRight size={12} />
        </span>
      </div>
    </button>
  );
}

function CharacterModal({ c, onClose, loggedIn }: { c: CharacterConfig | null; onClose: () => void; loggedIn: boolean }) {
  if (!c) return null;
  const ctaTo = loggedIn ? `/adopt?pick=${c.id}` : '/register';
  const ctaLabel = loggedIn ? 'Adopt this companion' : 'Create account & adopt';
  const favGames = c.favoriteGames.map((id) => GAMES.find((g) => g.id === id)?.name).filter(Boolean);
  const favFoods = c.preferredFoods.map((id) => FOODS.find((f) => f.id === id)?.name).filter(Boolean);
  return (
    <Modal open={!!c} onClose={onClose} title={`${c.name} · ${c.title}`} wide>
      <div className="grid md:grid-cols-[240px_1fr] gap-6">
        <div className="rounded-3xl p-4 grid place-items-center min-h-[240px]" style={{ background: `radial-gradient(circle at 50% 55%, ${c.palette.accent}40, transparent 65%), rgba(255,255,255,.04)` }}>
          <PetCanvas characterId={c.id} stage="child" animation="happy" size={190} title={c.name} />
        </div>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <Pill tone={RARITY_TONE[c.rarity]} className="capitalize">{c.rarity}</Pill>
            <Pill>{c.species}</Pill>
            <Pill tone="pink">
              {'♥'.repeat(c.difficulty)}
              <span className="opacity-40">{'♥'.repeat(3 - c.difficulty)}</span> care
            </Pill>
            <Pill tone="mint">{c.sleep.nocturnal ? 'Nocturnal' : `Sleeps ${c.sleep.start}:00–${c.sleep.end}:00`}</Pill>
          </div>
          <p className="text-sm leading-relaxed">{c.bio}</p>
          <div>
            <p className="pw-eyebrow mb-1.5">Personality</p>
            <div className="flex flex-wrap gap-1.5">
              {c.personality.map((p) => (
                <span key={p} className="pw-chip">{p}</span>
              ))}
            </div>
          </div>
          <div className="pw-panel p-3.5">
            <p className="font-bold text-sm flex items-center gap-1.5">
              <Sparkles size={15} className="text-[var(--gold)]" /> {c.ability.name}
            </p>
            <p className="text-sm pw-muted mt-1">{c.ability.description}</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div>
              <p className="pw-eyebrow mb-1">Favorite activities</p>
              <p className="pw-muted">{favGames.join(', ') || 'All mini-games'}</p>
            </div>
            <div>
              <p className="pw-eyebrow mb-1">Favorite foods</p>
              <p className="pw-muted">{favFoods.join(', ') || 'Anything tasty'}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="pw-eyebrow mb-1">Care style</p>
              <p className="pw-muted">{c.careStyle}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="pw-eyebrow mb-1">Evolution branches</p>
              <div className="flex flex-wrap gap-2">
                {c.branches.map((b) => (
                  <span key={b.id} className="pw-chip" title={b.description}>
                    <span style={{ width: 8, height: 8, borderRadius: 999, background: b.accent, display: 'inline-block' }} /> {b.title}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link to={ctaTo} className="pw-btn">
              <Heart size={16} /> {ctaLabel}
            </Link>
            <button className="pw-btn pw-btn-secondary" onClick={onClose}>
              Keep looking
            </button>
          </div>
          <p className="text-[11px] pw-faint">All twelve companions are available for your first free adoption.</p>
        </div>
      </div>
    </Modal>
  );
}

const FAQS: { q: string; a: string }[] = [
  {
    q: 'How do I create an account and adopt a pet?',
    a: 'Create a free account with an email and password. You are then taken to the adoption gallery, where you can inspect all twelve companions, pick one, name them and start the hatching sequence. Your first companion is always free.',
  },
  {
    q: 'Which Chrome versions work with PAWBIT?',
    a: 'The web app works in any modern browser. The optional Chrome extension uses Manifest V3 with the Side Panel API and needs Chrome 116 or newer (or a Chromium browser with side panel support). The extension is loaded from the source package included with this project; it is not published on the Chrome Web Store by default.',
  },
  {
    q: 'Does my pet keep living when the browser is closed?',
    a: 'Yes. Needs are simulated from saved timestamps on the server, so hunger, energy, hygiene and growth continue while you are away. Offline catch-up is capped at 24 hours and stats have safe floors, so returning after a break never causes a disaster.',
  },
  {
    q: 'How do AI conversations work?',
    a: 'Every companion has its own persona, and each reply is shaped by its personality and current state. If the server has an AI provider key configured, replies come from that provider through a secure server-side call. Without a key, a clearly labelled local persona engine answers instead, so chat still works.',
  },
  {
    q: 'What data does PAWBIT collect?',
    a: 'Only what the game needs: your account email, your pets, your support conversations and aggregate product events. Optional analytics can be turned off in Settings. The Chrome extension never reads page content, browsing history or keystrokes, and does not collect any data on its own.',
  },
  {
    q: 'Is anything behind a paywall?',
    a: 'No essential care is ever locked. Feeding, water, hygiene, sleep and medicine stay free. Premium adds convenience and extras such as more pet slots, higher AI chat limits, voice interaction, exclusive outfits and deeper memory.',
  },
  {
    q: 'Can I keep more than one pet?',
    a: 'Yes. Free accounts have two pet slots and Premium raises that to six. You can also unlock two extra slots with an Extra Pet Slot in the shop. Switch between pets at any time from the sidebar.',
  },
  {
    q: 'What if I turn off AI or voice?',
    a: 'Both are optional and can be switched off in Settings. With AI off, chat is disabled and nothing is sent to any provider. Voice uses your browser’s built-in speech features when available and stays off until you enable it.',
  },
];

type SampleChar = 'mochi' | 'hoot' | 'byte';

const SAMPLES: Record<SampleChar, { role: 'user' | 'pet'; text: string }[]> = {
  mochi: [
    { role: 'user', text: 'How are you today?' },
    { role: 'pet', text: "I'm feeling wonderful now that you're here! Can we spend a little time together?" },
    { role: 'user', text: "I'm tired." },
    { role: 'pet', text: "Then let's relax together. You deserve a little rest too. I'll curl up right beside you." },
  ],
  hoot: [
    { role: 'user', text: 'What did you do today?' },
    { role: 'pet', text: 'I organised my feather notes and watched the stars from the window. Did you know owls can turn their heads about 270 degrees?' },
    { role: 'user', text: 'Teach me something.' },
    { role: 'pet', text: 'Gladly. Every night sky you see is a little older than the one before. What shall we learn next?' },
  ],
  byte: [
    { role: 'user', text: 'Are you awake?' },
    { role: 'pet', text: 'Systems nominal! Sleep mode is for humans with inefficient batteries. How can I help, captain?' },
    { role: 'user', text: 'I had a rough day.' },
    { role: 'pet', text: 'Running comfort protocol: one beep for sympathy, two for a joke, three for a hug. Consider all three delivered.' },
  ],
};

const CARE_FEATURES = [
  { icon: Utensils, title: 'Feed & hydrate', text: `${FOODS.length} foods across fruits, meals, snacks, magical treats and seasonal dishes. Every companion has favorites and dislikes.` },
  { icon: Droplets, title: 'Bathe, brush & tidy', text: 'Hygiene and a clean room keep health and happiness up. Ten care actions cover everyday routines.' },
  { icon: Moon, title: 'Sleep & day cycles', text: 'Each companion has its own sleep schedule. Nocturnal friends like Hoot come alive at night.' },
  { icon: Gamepad2, title: 'Ten mini-games', text: 'From Catch the Ball to Rhythm Dance. Every game is fully playable and rewards coins, XP and happiness.' },
  { icon: Heart, title: 'Health & recovery', text: 'Rest, good care and medicine help a sick companion recover. Health never drops below safe floors.' },
  { icon: Sparkles, title: 'Evolve six stages', text: 'Egg, baby, child, teen, adult and legendary. Care, friendship and affinities choose one of three adult branches.' },
];

export default function Landing() {
  const { t, me } = useApp();
  const [selected, setSelected] = useState<CharacterConfig | null>(null);
  const [sampleChar, setSampleChar] = useState<SampleChar>('mochi');
  const adoptHref = me ? '/adopt' : '/register';

  return (
    <div style={{ background: 'var(--bg)' }}>
      <PublicHeader />

      {/* ── Hero ─────────────────────────────────────────────────── */}
      <section className="pw-hero-bg relative overflow-hidden pt-[120px] pb-20 md:pt-[150px] md:pb-28">
        <div className="pw-starfield" aria-hidden />
        <div className="pw-container relative grid lg:grid-cols-[1.05fr_0.95fr] gap-12 items-center">
          <div className="pw-anim-rise">
            <p className="pw-chip pw-chip-lav mb-5 !text-xs">
              <Sparkles size={13} /> {t('hero.badge')}
            </p>
            <h1 className="font-display font-semibold text-[42px] sm:text-[56px] lg:text-[64px] leading-[1.02] tracking-tight">
              {t('hero.title1')} <span className="pw-gradient-text block">{t('hero.title2')}</span>
            </h1>
            <p className="pw-muted text-lg mt-5 max-w-xl leading-relaxed">{t('hero.sub')}</p>
            <div className="flex flex-wrap gap-3 mt-7">
              <Link to={adoptHref} className="pw-btn pw-btn-lg">
                <Heart size={18} /> {t('hero.cta1')}
              </Link>
              <button
                className="pw-btn pw-btn-secondary pw-btn-lg"
                onClick={() => document.getElementById('companions')?.scrollIntoView({ behavior: 'smooth' })}
              >
                {t('hero.cta2')} <ArrowRight size={17} />
              </button>
            </div>
            <div className="flex flex-wrap gap-x-7 gap-y-3 mt-9">
              {[
                ['12', t('hero.stat.companions')],
                ['10', t('hero.stat.games')],
                ['6', t('hero.stat.stages')],
                ['14+', t('hero.stat.care')],
              ].map(([n, label]) => (
                <div key={label}>
                  <p className="font-display font-semibold text-3xl pw-gradient-text">{n}</p>
                  <p className="text-xs pw-muted font-bold">{label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Hero stage */}
          <div className="relative min-h-[380px] sm:min-h-[440px] grid place-items-center">
            <div className="absolute w-[340px] h-[340px] sm:w-[420px] sm:h-[420px] rounded-full opacity-70" style={{ background: 'radial-gradient(circle, rgba(139,108,255,.45), rgba(255,143,184,.14) 55%, transparent 70%)', filter: 'blur(6px)' }} aria-hidden />
            <div className="absolute w-[300px] h-[300px] sm:w-[380px] sm:h-[380px] rounded-full border border-dashed opacity-30 pw-anim-spin-slow" style={{ borderColor: 'var(--lav)' }} aria-hidden />
            <div className="relative pw-anim-float">
              <div className="pw-card !rounded-[36px] p-6 sm:p-8 relative" style={{ boxShadow: 'var(--glow), var(--shadow)' }}>
                <div className="absolute -top-3 -left-3 w-6 h-6 rounded-lg" style={{ background: 'var(--gold)' }} aria-hidden />
                <div className="absolute -bottom-3 -right-3 w-6 h-6 rounded-lg" style={{ background: 'var(--pink)' }} aria-hidden />
                <PetCanvas characterId="fixo" stage="teen" animation="happy" size={230} title="Fixo the Curious Fox" />
                <div className="flex items-center justify-between gap-2 mt-2">
                  <div>
                    <p className="font-display font-semibold text-lg leading-tight">Fixo</p>
                    <p className="text-[11px] pw-muted">The Curious Fox · Teen</p>
                  </div>
                  <span className="pw-chip pw-chip-mint">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--mint)] inline-block" /> Happy
                  </span>
                </div>
              </div>
            </div>
            {/* Floating companions */}
            <div className="absolute left-0 top-4 sm:top-8 pw-anim-bob" style={{ animationDelay: '0.4s' }}>
              <div className="pw-card !rounded-2xl p-2.5">
                <PetCanvas characterId="mochi" stage="baby" size={76} title="Mochi" />
              </div>
            </div>
            <div className="absolute right-0 top-16 pw-anim-bob" style={{ animationDelay: '1.1s' }}>
              <div className="pw-card !rounded-2xl p-2.5">
                <PetCanvas characterId="lumi" stage="baby" size={76} title="Lumi" />
              </div>
            </div>
            <div className="absolute right-2 bottom-2 pw-anim-bob" style={{ animationDelay: '0.8s' }}>
              <div className="pw-card !rounded-2xl p-2.5 flex items-center gap-2">
                <PixelIcon icon="star" palette={['#FFE066', '#FFB84D', '#FFF7E0']} size={26} />
                <span className="text-xs font-extrabold pr-1">+25 XP</span>
              </div>
            </div>
            <div className="absolute left-2 bottom-8 pw-anim-bob" style={{ animationDelay: '1.6s' }}>
              <div className="pw-card !rounded-2xl p-2.5 flex items-center gap-2">
                <PixelIcon icon="heart" palette={['#FF8FB3', '#E8506A', '#FFC2D6']} size={26} />
                <span className="text-xs font-extrabold pr-1">Bond +3</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Companions ───────────────────────────────────────────── */}
      <section id="companions" className="pw-section scroll-mt-20">
        <div className="pw-container">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="pw-eyebrow mb-3">{t('section.companions.eyebrow')}</p>
            <h2 className="text-3xl md:text-5xl font-semibold">{t('section.companions.title')}</h2>
            <p className="pw-muted mt-4">{t('section.companions.sub')}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {CHARACTERS.map((c) => (
              <CharacterCard key={c.id} c={c} onOpen={setSelected} />
            ))}
          </div>
        </div>
      </section>

      {/* ── A friend that remembers ──────────────────────────────── */}
      <section id="remember" className="pw-section scroll-mt-20" style={{ background: 'var(--bg-2)' }}>
        <div className="pw-container grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <p className="pw-eyebrow mb-3">{t('section.remember.eyebrow')}</p>
            <h2 className="text-3xl md:text-5xl font-semibold">{t('section.remember.title')}</h2>
            <p className="pw-muted mt-4 text-lg">{t('section.remember.sub')}</p>
            <ul className="mt-7 space-y-3.5">
              {[
                { icon: Brain, title: 'Memory that grows', text: 'Shared facts, favorite things and special moments are saved as memories you can review or delete at any time.' },
                { icon: MessageCircle, title: 'Context-aware replies', text: 'Replies can reference real needs and recent activities — never invented adventures. Imaginary play is clearly framed as make-believe.' },
                { icon: ShieldCheck, title: 'Safe by design', text: 'AI runs only on the server. Keys never reach the browser or extension. Messages are moderated, and the AI can never change game state.' },
                { icon: Mic, title: 'Optional voice', text: 'Speak to your companion and hear replies with your browser’s speech features. Choose from several voice styles and volumes.' },
              ].map((f) => (
                <li key={f.title} className="flex gap-3.5">
                  <span className="w-10 h-10 rounded-xl grid place-items-center shrink-0" style={{ background: 'var(--surface-3)', color: 'var(--lav)' }}>
                    <f.icon size={19} />
                  </span>
                  <span>
                    <span className="font-bold block">{f.title}</span>
                    <span className="pw-muted text-sm">{f.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="pw-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <PetCanvas characterId={sampleChar} stage="child" size={64} title={sampleChar} />
                <div>
                  <p className="font-display font-semibold text-lg leading-tight">{getCharacter(sampleChar).name}</p>
                  <p className="text-[11px] pw-muted">{getCharacter(sampleChar).personality.slice(0, 3).join(' · ')}</p>
                </div>
              </div>
              <div className="flex gap-1">
                {(['mochi', 'hoot', 'byte'] as const).map((id) => (
                  <button
                    key={id}
                    onClick={() => setSampleChar(id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${sampleChar === id ? 'pw-tab-active' : 'pw-chip'}`}
                    aria-pressed={sampleChar === id}
                  >
                    {getCharacter(id).name}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2.5 min-h-[280px]">
              {SAMPLES[sampleChar].map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} pw-anim-rise`} style={{ animationDelay: `${i * 0.08}s` }}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role === 'user' ? 'rounded-br-md' : 'rounded-bl-md'}`}
                    style={{
                      background: m.role === 'user' ? 'linear-gradient(120deg, var(--primary), var(--primary-2))' : 'var(--surface-2)',
                      color: m.role === 'user' ? '#fff' : 'var(--text)',
                      border: m.role === 'pet' ? `1px solid ${getCharacter(sampleChar).palette.accent}55` : 'none',
                    }}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t flex items-center justify-between gap-2 text-[11px] pw-faint" style={{ borderColor: 'var(--border)' }}>
              <span>Illustrative example — real replies depend on your pet’s state and memories.</span>
              <span className="pw-chip !text-[10px] shrink-0">Not a human</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Care, play and grow ──────────────────────────────────── */}
      <section id="care" className="pw-section scroll-mt-20">
        <div className="pw-container">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="pw-eyebrow mb-3">{t('section.care.eyebrow')}</p>
            <h2 className="text-3xl md:text-5xl font-semibold">{t('section.care.title')}</h2>
            <p className="pw-muted mt-4">{t('section.care.sub')}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-12">
            {CARE_FEATURES.map((f) => (
              <div key={f.title} className="pw-card pw-card-hover p-5">
                <span className="w-11 h-11 rounded-2xl grid place-items-center mb-3" style={{ background: 'linear-gradient(135deg, rgba(139,108,255,.28), rgba(255,143,184,.2))', color: 'var(--lav)' }}>
                  <f.icon size={21} />
                </span>
                <h3 className="font-display font-semibold text-lg">{f.title}</h3>
                <p className="pw-muted text-sm mt-1.5 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>

          <div className="pw-card p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <p className="pw-eyebrow mb-1">Evolution preview</p>
                <h3 className="font-display font-semibold text-2xl">From a wobbling egg to a legend</h3>
              </div>
              <Link to={adoptHref} className="pw-btn pw-btn-sm">
                Start your own <ArrowRight size={14} />
              </Link>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {STAGES.map((stage, i) => (
                <div key={stage} className="pw-panel p-2 text-center relative">
                  <span className="absolute top-1.5 left-2 text-[10px] font-pixel pw-faint">{i + 1}</span>
                  <div className="grid place-items-center h-[104px]">
                    <PetCanvas characterId="lumi" stage={stage} size={92} particles={stage !== 'egg'} title={`Lumi at ${stage} stage`} />
                  </div>
                  <p className="text-xs font-extrabold mt-1">{STAGE_LABEL[stage]}</p>
                </div>
              ))}
            </div>
            <p className="text-xs pw-muted mt-4">Every companion has three adult branches. Care, friendship, play style and learning shape which form your friend grows into.</p>
          </div>
        </div>
      </section>

      {/* ── Their own little world ───────────────────────────────── */}
      <section id="world" className="pw-section scroll-mt-20" style={{ background: 'var(--bg-2)' }}>
        <div className="pw-container grid lg:grid-cols-[1fr_1.1fr] gap-12 items-center">
          <div className="min-w-0">
            <p className="pw-eyebrow mb-3">{t('section.world.eyebrow')}</p>
            <h2 className="text-3xl md:text-5xl font-semibold">{t('section.world.title')}</h2>
            <p className="pw-muted mt-4 text-lg">{t('section.world.sub')}</p>
            <div className="grid sm:grid-cols-2 gap-3 mt-7">
              {[
                { icon: HomeIcon, title: 'Rooms that feel lived in', text: 'Beds, rugs, toys, lamps, bookcases, windows and seasonal decorations your pet shares the room with.' },
                { icon: Palette, title: '9 wallpapers & 5 floors', text: 'From Starlight Wall to Ocean Breeze and Cloud Nine floor. Switch themes in a click.' },
                { icon: Gift, title: 'Wearable pixel outfits', text: 'Hats, glasses, scarves, hoodies and boots render right on the sprite with layered art.' },
                { icon: Star, title: 'Collect & display', text: 'Rare collectibles, seasonal pieces and exclusive Premium outfits to show off in your room.' },
              ].map((f) => (
                <div key={f.title} className="pw-panel p-4">
                  <f.icon size={19} className="text-[var(--pink)] mb-2" />
                  <p className="font-bold text-sm">{f.title}</p>
                  <p className="pw-muted text-xs mt-1 leading-relaxed">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="min-w-0 space-y-4">
            <HabitatRoom
              habitat={{ wallpaper: 'wall-starlight', flooring: 'floor-wood', placed: ['cozy-mat', 'lamp', 'bookcase', 'window', 'leafy-plant'] }}
              pet={{ characterId: 'mochi', stage: 'child' }}
              petSize={190}
              className="!rounded-[28px]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <HabitatRoom
                habitat={{ wallpaper: 'wall-ocean', flooring: 'floor-cloud', placed: ['cloud-bed', 'ice-rug', 'ice-sculpture', 'plush-bunny'] }}
                pet={{ characterId: 'pingu', stage: 'teen' }}
                petSize={110}
                showPet
              />
              <HabitatRoom
                habitat={{ wallpaper: 'wall-aurora', flooring: 'floor-starlight', placed: ['starlight-bed', 'moon-rug', 'computer', 'music-box'] }}
                pet={{ characterId: 'byte', stage: 'teen' }}
                petSize={110}
              />
            </div>
            <p className="text-[11px] pw-faint text-center">Room previews render with the same pixel engine as the live game.</p>
          </div>
        </div>
      </section>

      {/* ── Social ───────────────────────────────────────────────── */}
      <section id="social" className="pw-section scroll-mt-20">
        <div className="pw-container">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="pw-eyebrow mb-3">{t('section.social.eyebrow')}</p>
            <h2 className="text-3xl md:text-5xl font-semibold">{t('section.social.title')}</h2>
            <p className="pw-muted mt-4">{t('section.social.sub')}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Users, title: 'Friends & requests', text: 'Search by display name, send requests and accept or decline. Friend lists stay private.' },
              { icon: HeartHandshake, title: 'Habitat visits', text: 'Visit a friend’s pet in its own room. Both companions get a happiness boost and build social affinity.' },
              { icon: Gift, title: 'Gifts & postcards', text: 'Send food from your bag with a note, claim gifts in return and share postcards in a friends-only feed.' },
              { icon: ShieldCheck, title: 'Your privacy controls', text: 'Turn discoverability off to stay invisible in search. Reports reach moderators in the admin panel.' },
            ].map((f) => (
              <div key={f.title} className="pw-card pw-card-hover p-5">
                <span className="w-11 h-11 rounded-2xl grid place-items-center mb-3" style={{ background: 'linear-gradient(135deg, rgba(111,231,200,.24), rgba(127,216,255,.18))', color: 'var(--mint)' }}>
                  <f.icon size={21} />
                </span>
                <h3 className="font-display font-semibold text-lg">{f.title}</h3>
                <p className="pw-muted text-sm mt-1.5 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
          <p className="text-center text-xs pw-faint mt-5">Social play is asynchronous: visits, gifts and postcards sync through the PAWBIT server. Public chat is not included.</p>
        </div>
      </section>

      {/* ── Extension ────────────────────────────────────────────── */}
      <section id="extension" className="pw-section scroll-mt-20" style={{ background: 'var(--bg-2)' }}>
        <div className="pw-container">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="pw-eyebrow mb-3">{t('section.extension.eyebrow')} <Chrome size={12} className="inline" /></p>
            <h2 className="text-3xl md:text-5xl font-semibold">{t('section.extension.title')}</h2>
            <p className="pw-muted mt-4">{t('section.extension.sub')}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { icon: PawPrint, title: 'Toolbar popup', text: 'Mood, hunger, energy and happiness at a glance. Quick-feed from your bag, give water, pet, and jump into the side panel or full app.', tag: 'One click' },
              { icon: MessageCircle, title: 'Side panel game', text: 'The whole companion experience beside any tab: care actions, AI chat, inventory, daily quests and notifications.', tag: 'Never leaves Chrome' },
              { icon: Wand2, title: 'Floating companion', text: 'An optional pixel pet that walks on the sites you allow. Drag it, hide it on any site, or turn it off entirely — off by default on sensitive pages.', tag: 'Opt-in' },
            ].map((f) => (
              <div key={f.title} className="pw-card pw-card-hover p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <span className="w-11 h-11 rounded-2xl grid place-items-center" style={{ background: 'linear-gradient(135deg, rgba(139,108,255,.3), rgba(255,143,184,.2))', color: 'var(--lav)' }}>
                    <f.icon size={21} />
                  </span>
                  <span className="pw-chip pw-chip-mint !text-[10px]">{f.tag}</span>
                </div>
                <h3 className="font-display font-semibold text-xl">{f.title}</h3>
                <p className="pw-muted text-sm mt-2 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
          <div className="pw-card mt-6 p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center gap-4 justify-between">
            <div className="flex items-start gap-3">
              <Bell size={20} className="text-[var(--gold)] shrink-0 mt-1" />
              <div>
                <p className="font-bold">Respectful browser notifications</p>
                <p className="pw-muted text-sm mt-0.5">Gentle reminders when a pet needs something, plus evolution and achievement moments. Every category can be muted in extension settings, and background sync runs on a one-minute alarm — never a permanent process.</p>
              </div>
            </div>
            <Link to={me ? '/settings?tab=extension' : '/help#extension'} className="pw-btn pw-btn-secondary shrink-0">
              Extension guide <ArrowRight size={15} />
            </Link>
          </div>
          <p className="text-center text-xs pw-faint mt-4">The extension is included as source with a one-command build. It is not listed on the Chrome Web Store by default; see the setup guide to load it unpacked.</p>
        </div>
      </section>

      {/* ── Pricing ──────────────────────────────────────────────── */}
      <section id="pricing" className="pw-section scroll-mt-20">
        <div className="pw-container">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="pw-eyebrow mb-3">{t('section.pricing.eyebrow')}</p>
            <h2 className="text-3xl md:text-5xl font-semibold">{t('section.pricing.title')}</h2>
            <p className="pw-muted mt-4">{t('section.pricing.sub')}</p>
          </div>
          <div className="grid md:grid-cols-2 gap-5 max-w-4xl mx-auto">
            <div className="pw-card p-6 sm:p-7 flex flex-col">
              <p className="pw-eyebrow mb-2">Free</p>
              <div className="flex items-end gap-2">
                <span className="font-display font-semibold text-5xl">€0</span>
                <span className="pw-muted mb-1.5">{t('pricing.free.forever')}</span>
              </div>
              <ul className="mt-6 space-y-2.5 flex-1">
                {['2 pet slots — your first companion is free', 'All core care, health & recovery — never locked', 'All 10 mini-games and full arcade', 'Basic evolution & habitat customization', '20 AI chats per day with local persona fallback', '14 days of diary history', 'Daily quests & standard achievements', 'Social visits, gifts and postcards'].map((f) => (
                  <li key={f} className="flex gap-2.5 text-sm">
                    <Check size={17} className="text-[var(--mint)] shrink-0 mt-0.5" /> {f}
                  </li>
                ))}
              </ul>
              <Link to={adoptHref} className="pw-btn pw-btn-secondary w-full mt-7">
                {t('pricing.free.cta')}
              </Link>
            </div>
            <div className="pw-card p-6 sm:p-7 flex flex-col relative overflow-hidden" style={{ borderColor: 'rgba(255,143,184,.45)', boxShadow: 'var(--glow), var(--shadow)' }}>
              <div className="absolute inset-x-0 top-0 h-1" style={{ background: 'linear-gradient(90deg, var(--primary), var(--primary-2), var(--gold))' }} />
              <div className="flex items-center justify-between">
                <p className="pw-eyebrow !text-[var(--pink)]">Premium</p>
                <span className="pw-chip pw-chip-gold !text-[10px]">Best value</span>
              </div>
              <div className="flex items-end gap-2">
                <span className="font-display font-semibold text-5xl">€4.99</span>
                <span className="pw-muted mb-1.5">{t('pricing.premium.month')}</span>
              </div>
              <ul className="mt-6 space-y-2.5 flex-1">
                {['6 pet slots for a bigger family', '200 AI chats per day', 'Deep long-term memory (12 memories per reply)', 'Voice interaction with selectable styles', 'Exclusive outfits, habitats & seasonal rewards', 'Full diary history and advanced statistics', 'Everything in Free, always'].map((f) => (
                  <li key={f} className="flex gap-2.5 text-sm">
                    <Check size={17} className="text-[var(--pink)] shrink-0 mt-0.5" /> {f}
                  </li>
                ))}
              </ul>
              <Link to={me ? '/membership' : '/register'} className="pw-btn w-full mt-7">
                <Sparkles size={16} /> {t('pricing.premium.cta')}
              </Link>
              <p className="text-[11px] pw-faint mt-3 text-center">Checkout activates when the server has Stripe keys configured. Core care is never locked.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────── */}
      <section id="faq" className="pw-section scroll-mt-20" style={{ background: 'var(--bg-2)' }}>
        <div className="pw-container max-w-3xl">
          <div className="text-center mb-9">
            <p className="pw-eyebrow mb-3">{t('section.faq.eyebrow')}</p>
            <h2 className="text-3xl md:text-5xl font-semibold">{t('section.faq.title')}</h2>
          </div>
          <div className="space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="pw-card group px-5 py-4 open:pb-5">
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-bold text-[15px] sm:text-base">
                  {f.q}
                  <ChevronDown size={18} className="shrink-0 pw-muted transition-transform group-open:rotate-180" />
                </summary>
                <p className="pw-muted text-sm leading-relaxed mt-3">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="pw-card mt-10 p-6 text-center" style={{ background: 'linear-gradient(120deg, rgba(139,108,255,.25), rgba(255,143,184,.18))' }}>
            <h3 className="font-display font-semibold text-2xl">Ready to meet your little friend?</h3>
            <p className="pw-muted mt-2 text-sm">Free to start. All twelve companions available for your first adoption.</p>
            <div className="flex flex-wrap justify-center gap-3 mt-5">
              <Link to={adoptHref} className="pw-btn pw-btn-lg">
                <Heart size={18} /> {t('hero.cta1')}
              </Link>
              <Link to="/help" className="pw-btn pw-btn-secondary pw-btn-lg">
                Read the help center
              </Link>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />

      <CharacterModal c={selected} onClose={() => setSelected(null)} loggedIn={!!me} />
    </div>
  );
}
