import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Brain,
  Check,
  ChevronDown,
  Chrome,
  Download,
  FileText,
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
import { HabitatRoom } from '../components/HabitatRoom';
import { LandingHeroScene } from '../components/LandingHeroScene';
import { Modal, Pill } from '../components/ui';

const FILM_MP4 = `${import.meta.env.BASE_URL}media/pawbit-film-120s.mp4`;
const FILM_POSTER = `${import.meta.env.BASE_URL}media/pawbit-film-120s-poster.jpg`;
const FILM_CREDITS = `${import.meta.env.BASE_URL}media/pawbit-film-120s-credits.md`;

const STAGE_KEYS: Record<Stage, string> = { egg: 'lp.stage.egg', baby: 'lp.stage.baby', child: 'lp.stage.child', teen: 'lp.stage.teen', adult: 'lp.stage.adult', legendary: 'lp.stage.legendary' };
const RARITY_TONE: Record<string, 'default' | 'pink' | 'mint' | 'gold' | 'lav'> = { common: 'default', rare: 'lav', epic: 'pink', legendary: 'gold' };

function CharacterCard({ c, onOpen }: { c: CharacterConfig; onOpen: (c: CharacterConfig) => void }) {
  const { t } = useApp();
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
        <div className="absolute top-2.5 right-2.5 flex gap-0.5" title={t('lp.difficultyTitle', { n: c.difficulty })} aria-label={t('lp.difficultyAria', { n: c.difficulty })}>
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
          {t('lp.inspect')} <ArrowRight size={12} />
        </span>
      </div>
    </button>
  );
}

function CharacterModal({ c, onClose, loggedIn }: { c: CharacterConfig | null; onClose: () => void; loggedIn: boolean }) {
  const { t } = useApp();
  if (!c) return null;
  const ctaTo = loggedIn ? `/adopt?pick=${c.id}` : '/register';
  const ctaLabel = loggedIn ? t('lp.adoptThis') : t('lp.createAdopt');
  const favGames = c.favoriteGames.map((id) => GAMES.find((g) => g.id === id)?.name).filter(Boolean);
  const favFoods = c.preferredFoods.map((id) => FOODS.find((f) => f.id === id)?.name).filter(Boolean);
  return (
    <Modal open={!!c} onClose={onClose} title={`${c.name} · ${c.title}`} wide>
      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6">
        <div className="rounded-3xl p-4 grid place-items-center min-h-[240px]" style={{ background: `radial-gradient(circle at 50% 55%, ${c.palette.accent}40, transparent 65%), rgba(255,255,255,.04)` }}>
          <PetCanvas characterId={c.id} stage="child" animation="happy" size={190} title={c.name} />
        </div>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <Pill tone={RARITY_TONE[c.rarity]} className="capitalize">{c.rarity}</Pill>
            <Pill>{c.species}</Pill>
            <Pill tone="pink">
              {'♥'.repeat(c.difficulty)}
              <span className="opacity-40">{'♥'.repeat(3 - c.difficulty)}</span> {t('lp.care')}
            </Pill>
            <Pill tone="mint">{c.sleep.nocturnal ? t('lp.nocturnal') : t('lp.sleeps', { start: c.sleep.start, end: c.sleep.end })}</Pill>
          </div>
          <p className="text-sm leading-relaxed">{c.bio}</p>
          <div>
            <p className="pw-eyebrow mb-1.5">{t('lp.personality')}</p>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <p className="pw-eyebrow mb-1">{t('lp.favActivities')}</p>
              <p className="pw-muted">{favGames.join(', ') || t('lp.allGames')}</p>
            </div>
            <div>
              <p className="pw-eyebrow mb-1">{t('lp.favFoods')}</p>
              <p className="pw-muted">{favFoods.join(', ') || t('lp.anythingTasty')}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="pw-eyebrow mb-1">{t('lp.careStyle')}</p>
              <p className="pw-muted">{c.careStyle}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="pw-eyebrow mb-1">{t('lp.branches')}</p>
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
              {t('lp.keepLooking')}
            </button>
          </div>
          <p className="text-[11px] pw-faint">{t('lp.allFree')}</p>
        </div>
      </div>
    </Modal>
  );
}

const FAQ_KEYS: [string, string][] = [
  ['lp.faq.q1', 'lp.faq.a1'],
  ['lp.faq.q2', 'lp.faq.a2'],
  ['lp.faq.q3', 'lp.faq.a3'],
  ['lp.faq.q4', 'lp.faq.a4'],
  ['lp.faq.q5', 'lp.faq.a5'],
  ['lp.faq.q6', 'lp.faq.a6'],
  ['lp.faq.q7', 'lp.faq.a7'],
  ['lp.faq.q8', 'lp.faq.a8'],
];

type SampleChar = 'mochi' | 'hoot' | 'byte';

const SAMPLES: Record<SampleChar, { role: 'user' | 'pet'; key: string }[]> = {
  mochi: [
    { role: 'user', key: 'lp.sample.m1' },
    { role: 'pet', key: 'lp.sample.m2' },
    { role: 'user', key: 'lp.sample.m3' },
    { role: 'pet', key: 'lp.sample.m4' },
  ],
  hoot: [
    { role: 'user', key: 'lp.sample.h1' },
    { role: 'pet', key: 'lp.sample.h2' },
    { role: 'user', key: 'lp.sample.h3' },
    { role: 'pet', key: 'lp.sample.h4' },
  ],
  byte: [
    { role: 'user', key: 'lp.sample.b1' },
    { role: 'pet', key: 'lp.sample.b2' },
    { role: 'user', key: 'lp.sample.b3' },
    { role: 'pet', key: 'lp.sample.b4' },
  ],
};

const CARE_FEATURES: { icon: typeof Heart; titleKey: string; textKey: string; vars?: Record<string, string | number> }[] = [
  { icon: Utensils, titleKey: 'lp.cf1.t', textKey: 'lp.cf1.d', vars: { count: FOODS.length } },
  { icon: Droplets, titleKey: 'lp.cf2.t', textKey: 'lp.cf2.d' },
  { icon: Moon, titleKey: 'lp.cf3.t', textKey: 'lp.cf3.d' },
  { icon: Gamepad2, titleKey: 'lp.cf4.t', textKey: 'lp.cf4.d' },
  { icon: Heart, titleKey: 'lp.cf5.t', textKey: 'lp.cf5.d' },
  { icon: Sparkles, titleKey: 'lp.cf6.t', textKey: 'lp.cf6.d' },
];
const MEMORY_KEYS = [
  { icon: Brain, titleKey: 'lp.mem1.t', textKey: 'lp.mem1.d' },
  { icon: MessageCircle, titleKey: 'lp.mem2.t', textKey: 'lp.mem2.d' },
  { icon: ShieldCheck, titleKey: 'lp.mem3.t', textKey: 'lp.mem3.d' },
  { icon: Mic, titleKey: 'lp.mem4.t', textKey: 'lp.mem4.d' },
];
const WORLD_KEYS = [
  { icon: HomeIcon, titleKey: 'lp.w1.t', textKey: 'lp.w1.d' },
  { icon: Palette, titleKey: 'lp.w2.t', textKey: 'lp.w2.d' },
  { icon: Gift, titleKey: 'lp.w3.t', textKey: 'lp.w3.d' },
  { icon: Star, titleKey: 'lp.w4.t', textKey: 'lp.w4.d' },
];
const SOCIAL_KEYS = [
  { icon: Users, titleKey: 'lp.s1.t', textKey: 'lp.s1.d' },
  { icon: HeartHandshake, titleKey: 'lp.s2.t', textKey: 'lp.s2.d' },
  { icon: Gift, titleKey: 'lp.s3.t', textKey: 'lp.s3.d' },
  { icon: ShieldCheck, titleKey: 'lp.s4.t', textKey: 'lp.s4.d' },
];
const EXTENSION_KEYS = [
  { icon: PawPrint, titleKey: 'lp.e1.t', textKey: 'lp.e1.d', tagKey: 'lp.e1.tag' },
  { icon: MessageCircle, titleKey: 'lp.e2.t', textKey: 'lp.e2.d', tagKey: 'lp.e2.tag' },
  { icon: Wand2, titleKey: 'lp.e3.t', textKey: 'lp.e3.d', tagKey: 'lp.e3.tag' },
];
const FREE_FEATURE_KEYS = ['lp.pf1', 'lp.pf2', 'lp.pf3', 'lp.pf4', 'lp.pf5', 'lp.pf6', 'lp.pf7', 'lp.pf8'];
const PREMIUM_FEATURE_KEYS = ['lp.pp1', 'lp.pp2', 'lp.pp3', 'lp.pp4', 'lp.pp5', 'lp.pp6', 'lp.pp7'];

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

          {/* Hero stage: a live, interactive little room */}
          <div className="relative min-w-0 pw-anim-rise" style={{ animationDelay: '0.12s' }}>
            <div
              className="absolute -inset-8 opacity-70 pointer-events-none"
              aria-hidden
              style={{ background: 'radial-gradient(circle at 50% 50%, rgba(139,108,255,.34), rgba(255,143,184,.12) 48%, transparent 72%)', filter: 'blur(10px)' }}
            />
            <div className="relative">
              <LandingHeroScene />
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
              {MEMORY_KEYS.map((f) => (
                <li key={f.titleKey} className="flex gap-3.5">
                  <span className="w-10 h-10 rounded-xl grid place-items-center shrink-0" style={{ background: 'var(--surface-3)', color: 'var(--lav)' }}>
                    <f.icon size={19} />
                  </span>
                  <span>
                    <span className="font-bold block">{t(f.titleKey)}</span>
                    <span className="pw-muted text-sm">{t(f.textKey)}</span>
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
                    {t(m.key)}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t flex items-center justify-between gap-2 text-[11px] pw-faint" style={{ borderColor: 'var(--border)' }}>
              <span>{t('lp.illustrative')}</span>
              <span className="pw-chip !text-[10px] shrink-0">{t('lp.notHuman')}</span>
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-12">
            {CARE_FEATURES.map((f) => (
              <div key={f.titleKey} className="pw-card pw-card-hover p-5">
                <span className="w-11 h-11 rounded-2xl grid place-items-center mb-3" style={{ background: 'linear-gradient(135deg, rgba(139,108,255,.28), rgba(255,143,184,.2))', color: 'var(--lav)' }}>
                  <f.icon size={21} />
                </span>
                <h3 className="font-display font-semibold text-lg">{t(f.titleKey)}</h3>
                <p className="pw-muted text-sm mt-1.5 leading-relaxed">{t(f.textKey, f.vars)}</p>
              </div>
            ))}
          </div>

          <div className="pw-card p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <p className="pw-eyebrow mb-1">{t('lp.evoPreview')}</p>
                <h3 className="font-display font-semibold text-2xl">{t('lp.evoTitle')}</h3>
              </div>
              <Link to={adoptHref} className="pw-btn pw-btn-sm">
                {t('lp.startOwn')} <ArrowRight size={14} />
              </Link>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {STAGES.map((stage, i) => (
                <div key={stage} className="pw-panel p-2 text-center relative">
                  <span className="absolute top-1.5 left-2 text-[10px] font-pixel pw-faint">{i + 1}</span>
                  <div className="grid place-items-center h-[104px]">
                    <PetCanvas characterId="lumi" stage={stage} size={92} particles={stage !== 'egg'} title={t('lp.lumiTitle', { stage: t(STAGE_KEYS[stage]) })} />
                  </div>
                  <p className="text-xs font-extrabold mt-1">{t(STAGE_KEYS[stage])}</p>
                </div>
              ))}
            </div>
            <p className="text-xs pw-muted mt-4">{t('lp.evoFootnote')}</p>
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-7">
              {WORLD_KEYS.map((f) => (
                <div key={f.titleKey} className="pw-panel p-4">
                  <f.icon size={19} className="text-[var(--pink)] mb-2" />
                  <p className="font-bold text-sm">{t(f.titleKey)}</p>
                  <p className="pw-muted text-xs mt-1 leading-relaxed">{t(f.textKey)}</p>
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
            <p className="text-[11px] pw-faint text-center">{t('lp.roomPreview')}</p>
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {SOCIAL_KEYS.map((f) => (
              <div key={f.titleKey} className="pw-card pw-card-hover p-5">
                <span className="w-11 h-11 rounded-2xl grid place-items-center mb-3" style={{ background: 'linear-gradient(135deg, rgba(111,231,200,.24), rgba(127,216,255,.18))', color: 'var(--mint)' }}>
                  <f.icon size={21} />
                </span>
                <h3 className="font-display font-semibold text-lg">{t(f.titleKey)}</h3>
                <p className="pw-muted text-sm mt-1.5 leading-relaxed">{t(f.textKey)}</p>
              </div>
            ))}
          </div>
          <p className="text-center text-xs pw-faint mt-5">{t('lp.socialFootnote')}</p>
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {EXTENSION_KEYS.map((f) => (
              <div key={f.titleKey} className="pw-card pw-card-hover p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <span className="w-11 h-11 rounded-2xl grid place-items-center" style={{ background: 'linear-gradient(135deg, rgba(139,108,255,.3), rgba(255,143,184,.2))', color: 'var(--lav)' }}>
                    <f.icon size={21} />
                  </span>
                  <span className="pw-chip pw-chip-mint !text-[10px]">{t(f.tagKey)}</span>
                </div>
                <h3 className="font-display font-semibold text-xl">{t(f.titleKey)}</h3>
                <p className="pw-muted text-sm mt-2 leading-relaxed">{t(f.textKey)}</p>
              </div>
            ))}
          </div>
          <div className="pw-card mt-6 p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center gap-4 justify-between">
            <div className="flex items-start gap-3">
              <Bell size={20} className="text-[var(--gold)] shrink-0 mt-1" />
              <div>
                <p className="font-bold">{t('lp.respectTitle')}</p>
                <p className="pw-muted text-sm mt-0.5">{t('lp.respectText')}</p>
              </div>
            </div>
            <Link to={me ? '/settings?tab=extension' : '/help#extension'} className="pw-btn pw-btn-secondary shrink-0">
              {t('lp.extGuide')} <ArrowRight size={15} />
            </Link>
          </div>
          <p className="text-center text-xs pw-faint mt-4">{t('lp.extFootnote')}</p>
        </div>
      </section>

      {/* ── Launch film ──────────────────────────────────────────── */}
      <section id="film" className="pw-section scroll-mt-20">
        <div className="pw-container">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <p className="pw-eyebrow mb-3">{t('section.film.eyebrow')}</p>
            <h2 className="text-3xl md:text-5xl font-semibold">{t('section.film.title')}</h2>
            <p className="pw-muted mt-4">{t('section.film.sub')}</p>
          </div>
          <div className="pw-card p-3 sm:p-4 max-w-5xl mx-auto">
            <video
              className="w-full h-auto rounded-2xl block bg-black"
              controls
              playsInline
              preload="metadata"
              poster={FILM_POSTER}
              width={3840}
              height={2160}
              aria-label={t('lp.film.videoAria')}
            >
              <source src={FILM_MP4} type="video/mp4" />
            </video>
            <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-4 pb-1">
              <p className="text-xs pw-muted">{t('lp.film.meta')}</p>
              <div className="flex flex-wrap gap-2">
                <a href={FILM_MP4} download="pawbit-film-120s.mp4" className="pw-btn pw-btn-sm">
                  <Download size={15} /> {t('lp.film.download')}
                </a>
                <a href={FILM_CREDITS} target="_blank" rel="noreferrer" className="pw-btn pw-btn-secondary pw-btn-sm">
                  <FileText size={15} /> {t('lp.film.credits')}
                </a>
              </div>
            </div>
          </div>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl mx-auto">
            <div className="pw-card p-6 sm:p-7 flex flex-col">
              <p className="pw-eyebrow mb-2">{t('lp.free')}</p>
              <div className="flex items-end gap-2">
                <span className="font-display font-semibold text-5xl">€0</span>
                <span className="pw-muted mb-1.5">{t('pricing.free.forever')}</span>
              </div>
              <ul className="mt-6 space-y-2.5 flex-1">
                {FREE_FEATURE_KEYS.map((k) => (
                  <li key={k} className="flex gap-2.5 text-sm">
                    <Check size={17} className="text-[var(--mint)] shrink-0 mt-0.5" /> {t(k)}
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
                <p className="pw-eyebrow !text-[var(--pink)]">{t('lp.premium')}</p>
                <span className="pw-chip pw-chip-gold !text-[10px]">{t('lp.bestValue')}</span>
              </div>
              <div className="flex items-end gap-2">
                <span className="font-display font-semibold text-5xl">€4.99</span>
                <span className="pw-muted mb-1.5">{t('pricing.premium.month')}</span>
              </div>
              <ul className="mt-6 space-y-2.5 flex-1">
                {PREMIUM_FEATURE_KEYS.map((k) => (
                  <li key={k} className="flex gap-2.5 text-sm">
                    <Check size={17} className="text-[var(--pink)] shrink-0 mt-0.5" /> {t(k)}
                  </li>
                ))}
              </ul>
              <Link to={me ? '/membership' : '/register'} className="pw-btn w-full mt-7">
                <Sparkles size={16} /> {t('pricing.premium.cta')}
              </Link>
              <p className="text-[11px] pw-faint mt-3 text-center">{t('lp.checkoutNote')}</p>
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
            {FAQ_KEYS.map(([q, a]) => (
              <details key={q} className="pw-card group px-5 py-4 open:pb-5">
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-bold text-[15px] sm:text-base">
                  {t(q)}
                  <ChevronDown size={18} className="shrink-0 pw-muted transition-transform group-open:rotate-180" />
                </summary>
                <p className="pw-muted text-sm leading-relaxed mt-3">{t(a)}</p>
              </details>
            ))}
          </div>
          <div className="pw-card mt-10 p-6 text-center" style={{ background: 'linear-gradient(120deg, rgba(139,108,255,.25), rgba(255,143,184,.18))' }}>
            <h3 className="font-display font-semibold text-2xl">{t('lp.readyTitle')}</h3>
            <p className="pw-muted mt-2 text-sm">{t('lp.readySub')}</p>
            <div className="flex flex-wrap justify-center gap-3 mt-5">
              <Link to={adoptHref} className="pw-btn pw-btn-lg">
                <Heart size={18} /> {t('hero.cta1')}
              </Link>
              <Link to="/help" className="pw-btn pw-btn-secondary pw-btn-lg">
                {t('lp.helpCenter')}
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
