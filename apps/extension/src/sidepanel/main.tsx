import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Bell,
  Bath,
  Brush,
  Check,
  Droplets,
  Dumbbell,
  ExternalLink,
  Gamepad2,
  Heart,
  HeartHandshake,
  ListChecks,
  MessageCircle,
  Moon,
  Package,
  Pill,
  RefreshCw,
  Send,
  Settings,
  Smile,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Utensils,
} from 'lucide-react';
import { levelProgress, type PetAnimation, type PetState } from '@pawbit/engine';
import { AuthForm } from '../lib/AuthForm';
import {
  ApiError,
  apiChatClear,
  apiChatSend,
  apiChatThread,
  apiClaimQuest,
  apiMarkAllNotificationsRead,
  apiMarkNotificationRead,
  errorText,
} from '../lib/api';
import { characterName, estimatePet, petAnimation, stageLabel, warningSentence, warningsFor } from '../lib/estimate';
import { sendToBackground } from '../lib/messages';
import { PixelIcon } from '../lib/PixelIcon';
import { PetCanvas } from '../lib/PetCanvas';
import { itemInfo, roomCss } from '../lib/room';
import { normalizeBase, rawSet, savePrefs, type ExtSnapshot } from '../lib/storage';
import type { ActionResponse, ChatMessage, FoodEntry, InventoryData, PetDetail } from '../lib/types';
import { CoinChip, FloatingGains, Logo, Spinner, StatBar, ToastHost, formatCountdown, timeAgo, useNow, useToasts } from '../lib/ui';
import { useExtensionState } from '../lib/useExtensionState';
import './sidepanel.css';

type TabId = 'home' | 'chat' | 'bag' | 'quests' | 'alerts' | 'settings';
type Flash = { anim: PetAnimation; gains: { id: number; text: string }[]; until: number };

const TABS: { id: TabId; label: string; icon: ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <Heart size={13} /> },
  { id: 'chat', label: 'Chat', icon: <MessageCircle size={13} /> },
  { id: 'bag', label: 'Bag', icon: <Package size={13} /> },
  { id: 'quests', label: 'Quests', icon: <ListChecks size={13} /> },
  { id: 'alerts', label: 'Alerts', icon: <Bell size={13} /> },
  { id: 'settings', label: 'Settings', icon: <Settings size={13} /> },
];

function Panel() {
  const snap = useExtensionState();
  const { toasts, push, dismiss } = useToasts();
  const [tab, setTab] = useState<TabId>('home');
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<Flash | null>(null);
  const flashId = useRef(1);
  const now = useNow(1000);
  const me = snap?.me || null;
  const detail = snap?.activePet || null;
  const est = useMemo(() => (detail ? estimatePet(detail.pet, me?.profile?.timezone) : null), [detail, me?.profile?.timezone, Math.floor(now / 15000)]);
  const baseAnim = petAnimation(est);
  const anim: PetAnimation = flash ? flash.anim : baseAnim;

  // Open the tab requested by the popup ("Alerts", "Chat"...) and clear the request.
  useEffect(() => {
    if (snap?.panelTab) {
      setTab(snap.panelTab as TabId);
      void rawSet({ panelTab: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap?.panelTab]);

  // Pull fresh data when the panel opens, then every 60 seconds while it stays open.
  useEffect(() => {
    if (!snap?.token) return;
    void sendToBackground({ type: 'SYNC' });
    const t = window.setInterval(() => void sendToBackground({ type: 'SYNC' }), 60_000);
    return () => window.clearInterval(t);
  }, [snap?.token]);

  useEffect(() => {
    if (!flash) return;
    const ms = Math.max(100, flash.until - Date.now());
    const t = window.setTimeout(() => setFlash(null), ms);
    return () => window.clearTimeout(t);
  }, [flash]);

  const care = useCallback(
    async (action: string, extra: { foodId?: string; itemId?: string } = {}) => {
      if (busy) return;
      setBusy(true);
      const res = await sendToBackground<ActionResponse>({ type: 'CARE_ACTION', action, ...extra });
      setBusy(false);
      if (!res.ok || !res.data) {
        push(res.error || 'Could not reach the server. Try again.', 'error');
        return;
      }
      const data = res.data;
      if (!data.ok) {
        push(data.message || 'Not right now.', 'info');
        return;
      }
      const animMap: Record<string, PetAnimation> = {
        feed: 'eat',
        water: 'happy',
        bathe: 'happy',
        brush: 'happy',
        'clean-room': 'happy',
        medicine: 'happy',
        pet: 'love',
        hug: 'love',
        comfort: 'love',
        reward: 'happy',
        play: 'play',
        train: 'happy',
        hatch: 'happy',
        wake: 'idle',
      };
      const gains: { id: number; text: string }[] = [];
      if (data.xpGained) gains.push({ id: flashId.current++, text: `+${data.xpGained} XP` });
      if (data.coinsGained) gains.push({ id: flashId.current++, text: `+${data.coinsGained} coins` });
      setFlash({ anim: action === 'sleep' ? 'sleep' : animMap[action] || 'happy', gains, until: Date.now() + 2300 });
      push(data.message, 'success');
      for (const a of data.achievements || []) push(`${a.name} unlocked (+${a.coins} coins)`, 'achievement', 'Achievement');
      if (data.evolvedTo) push(`${data.pet.name} evolved into ${stageLabel(data.evolvedTo)}!`, 'achievement', 'Evolution');
      if (data.hatched) push('Welcome to the world, little one!', 'achievement', 'Hatched');
    },
    [busy, push],
  );

  // When the egg timer finishes, ask for a fresh snapshot so the hatched pet appears.
  const eggHatchAt = est?.stage === 'egg' ? est.hatchAt : null;
  const hatchSynced = useRef(false);
  useEffect(() => {
    if (eggHatchAt && now >= eggHatchAt && !hatchSynced.current) {
      hatchSynced.current = true;
      void sendToBackground({ type: 'SYNC', force: true });
    }
    if (est?.stage !== 'egg') hatchSynced.current = false;
  }, [eggHatchAt, now, est?.stage]);

  if (!snap) {
    return (
      <div className="panel-root">
        <header className="panel-header">
          <div className="panel-header-top">
            <Logo />
          </div>
        </header>
        <div className="panel-content">
          <div className="card row" style={{ justifyContent: 'center', padding: 24 }}>
            <Spinner /> <span className="muted small">Loading PAWBIT…</span>
          </div>
        </div>
      </div>
    );
  }

  const unread = (snap.notifications?.notifications || []).filter((n) => !n.readAt).length;

  if (!snap.token || !me) {
    return (
      <div className="panel-root">
        <header className="panel-header">
          <div className="panel-header-top">
            <Logo />
            <span className="chip chip-lav">Side Panel</span>
          </div>
        </header>
        <div className="auth-shell">
          <div>
            <h1 style={{ fontSize: 21 }}>Your browser's little friend</h1>
            <p className="small muted" style={{ marginTop: 4 }}>
              Sign in with your PAWBIT account to care for your companion, chat, manage your bag and claim daily quests right here.
            </p>
          </div>
          <div className="card">
            <AuthForm apiBase={snap.prefs.apiBase} />
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/register' })}>
            <ExternalLink size={13} /> Open the PAWBIT website
          </button>
        </div>
        <ToastHost toasts={toasts} dismiss={dismiss} />
      </div>
    );
  }

  const switchPet = async (petId: string) => {
    if (petId === snap.activePetId) return;
    const res = await sendToBackground({ type: 'SET_ACTIVE_PET', petId });
    if (!res.ok) push(res.error || 'Could not switch companion.', 'error');
  };

  return (
    <div className="panel-root">
      <header className="panel-header">
        <div className="panel-header-top">
          <div className="row" style={{ gap: 6, minWidth: 0 }}>
            <Logo compact />
            {snap.pets.length > 1 ? (
              <select className="panel-pet-select" aria-label="Active companion" value={snap.activePetId || ''} onChange={(e) => void switchPet(e.target.value)}>
                {snap.pets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : detail ? (
              <span className="small bold" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {detail.pet.name}
              </span>
            ) : null}
          </div>
          <div className="row" style={{ gap: 5 }}>
            <CoinChip coins={me.wallet.coins} gems={me.wallet.gems} />
            <button className="icon-btn" title="Sync now" aria-label="Sync now" onClick={() => void sendToBackground({ type: 'SYNC', force: true }).then((r) => (r.ok ? push('Synced with the server.', 'success') : push(r.error || 'Sync failed', 'error')))}>
              <RefreshCw size={13} />
            </button>
            <button className="icon-btn" title="Open the PAWBIT website" aria-label="Open the PAWBIT website" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: detail ? `/play/${detail.pet.id}` : '/dashboard' })}>
              <ExternalLink size={13} />
            </button>
            <button className="icon-btn" title="Extension settings" aria-label="Extension settings" onClick={() => void chrome.runtime.openOptionsPage()}>
              <Settings size={13} />
            </button>
          </div>
        </div>
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tab ${tab === t.id ? 'tab-active' : ''}`} onClick={() => setTab(t.id)}>
              {t.icon}
              {t.label}
              {t.id === 'alerts' && unread > 0 && (
                <span className="chip chip-pink" style={{ padding: '0 5px', fontSize: 10 }}>
                  {unread}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      <main className="panel-content">
        {snap.lastSyncError && !snap.lastSyncError.startsWith('Your session') && (
          <div className="alert" role="alert">
            <span className="grow">Offline — showing your last synced state. {snap.lastSyncError}</span>
            <button className="btn btn-ghost btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
              Retry
            </button>
          </div>
        )}

        {tab === 'settings' ? (
          <SettingsTab snap={snap} push={push} />
        ) : snap.pets.length === 0 ? (
          <div className="card col center" style={{ alignItems: 'center', padding: '26px 16px' }}>
            <Sparkles size={26} color="var(--gold)" />
            <h3 style={{ fontSize: 18 }}>No companion yet</h3>
            <p className="small muted">Your first companion is free. Choose one of twelve original friends on the PAWBIT website, then come back here to care for them.</p>
            <button className="btn" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/adopt' })}>
              Adopt your first pet
            </button>
          </div>
        ) : !detail || !est ? (
          <div className="card col" style={{ alignItems: 'center', padding: 22 }}>
            <Spinner />
            <span className="small muted">Waking your companion…</span>
            <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
              Retry sync
            </button>
          </div>
        ) : tab === 'home' ? (
          <HomeTab
            snap={snap}
            detail={detail}
            est={est}
            anim={anim}
            flash={flash}
            busy={busy}
            now={now}
            care={care}
            push={push}
            onOpenTab={setTab}
          />
        ) : tab === 'chat' ? (
          <ChatTab snap={snap} detail={detail} est={est} push={push} />
        ) : tab === 'bag' ? (
          <BagTab snap={snap} detail={detail} est={est} busy={busy} care={care} />
        ) : tab === 'quests' ? (
          <QuestsTab snap={snap} push={push} />
        ) : (
          <AlertsTab snap={snap} push={push} />
        )}
      </main>

      <ToastHost toasts={toasts} dismiss={dismiss} />
    </div>
  );
}

// ── Home tab ──────────────────────────────────────────────────────────────

function HomeTab({
  snap,
  detail,
  est,
  anim,
  flash,
  busy,
  now,
  care,
  push,
  onOpenTab,
}: {
  snap: ExtSnapshot;
  detail: PetDetail;
  est: PetState & { mood?: string };
  anim: PetAnimation;
  flash: Flash | null;
  busy: boolean;
  now: number;
  care: (action: string, extra?: { foodId?: string; itemId?: string }) => Promise<void>;
  push: (message: string, kind?: 'info' | 'success' | 'error' | 'achievement', title?: string) => void;
  onOpenTab: (tab: TabId) => void;
}) {
  const [feedOpen, setFeedOpen] = useState(false);
  const p = detail.pet;
  const room = roomCss(detail.habitat?.wallpaper, detail.habitat?.flooring);
  const warnings = warningsFor(est);
  const inv = snap.inventory;
  const medicineQty = (inv?.items || []).find((i) => i.id === 'medicine')?.quantity || 0;
  const vitaminsQty = (inv?.items || []).find((i) => i.id === 'vitamins')?.quantity || 0;
  const medId = medicineQty > 0 ? 'medicine' : vitaminsQty > 0 ? 'vitamins' : 'medicine';
  const xp = levelProgress(est.experience);
  const placed = (detail.habitat?.placed || []).map((id) => ({ id, info: itemInfo(id) })).filter((x) => !!x.info);
  const bed = placed.find((x) => x.info!.category === 'furniture' && ['cozy-mat', 'cloud-bed', 'royal-bed', 'starlight-bed'].includes(x.id));
  const toy = placed.find((x) => x.info!.category === 'toy');
  const decor = placed.filter((x) => x !== bed && x !== toy && x.info!.category === 'furniture').slice(0, 2);

  const actionBtn = (action: string, label: string, icon: ReactNode, pressed?: boolean, extra: { itemId?: string } = {}) => (
    <button key={action + label} className="care-btn" aria-pressed={pressed} disabled={busy} onClick={() => void care(action, extra)}>
      {icon}
      {label}
    </button>
  );

  return (
    <>
      <div className="room">
        <div className="room-wall" style={{ background: room.wall }} />
        <div className="room-floor" style={{ background: room.floor }} />
        {bed?.info && (
          <div className="room-item" style={{ left: '3%', bottom: '16%' }}>
            <PixelIcon icon={bed.info.icon} palette={bed.info.palette} size={62} />
          </div>
        )}
        {toy?.info && (
          <div className="room-item" style={{ right: '4%', bottom: '10%' }}>
            <PixelIcon icon={toy.info.icon} palette={toy.info.palette} size={44} />
          </div>
        )}
        {decor.map((d, i) => (
          <div key={d.id} className="room-item" style={i === 0 ? { right: '6%', top: '14%' } : { left: '5%', top: '16%' }}>
            <PixelIcon icon={d.info!.icon} palette={d.info!.palette} size={40} />
          </div>
        ))}
        <div className="room-vignette" />
        <div className="room-top">
          <span className="chip chip-lav">{stageLabel(est.stage)}</span>
          <span className="chip" style={{ background: 'rgba(10,7,26,.5)', color: '#fff' }}>
            Lv {est.level}
          </span>
          {est.sleeping && (
            <span className="chip" style={{ background: 'rgba(10,7,26,.5)', color: '#C9D8FF' }}>
              Sleeping
            </span>
          )}
          {est.sick && <span className="chip chip-danger">Sick</span>}
        </div>
        <div className="room-pet" key={`${est.stage}-${est.characterId}`}>
          <PetCanvas
            characterId={est.characterId}
            stage={est.stage}
            branchId={est.branch}
            equipped={p.equipped || detail.equipped || []}
            animation={anim}
            sleeping={est.sleeping}
            size={178}
            title={`${est.name}, your ${characterName(est.characterId)} companion`}
          />
        </div>
        {flash && flash.gains.length > 0 && <FloatingGains items={flash.gains} />}
        <div className="room-plate">
          <div>
            <div className="room-name">{est.name}</div>
            <div className="room-sub">
              {characterName(est.characterId)} · {stageLabel(est.stage)} · Lv {est.level}
            </div>
          </div>
        </div>
      </div>

      {est.stage === 'egg' ? (
        <div className="card egg-panel">
          <h3 style={{ fontSize: 17 }}>{est.name}'s egg</h3>
          <p className="small muted">Your new friend is getting ready to meet you. The egg hatches on its own after a few seconds — or nudge it when the timer is done.</p>
          {(() => {
            const left = (est.hatchAt || 0) - now;
            const ready = left <= 0;
            return (
              <>
                <span className="chip chip-gold" style={{ fontSize: 13, padding: '4px 12px' }}>
                  {ready ? 'Ready to hatch!' : `Hatching in ${formatCountdown(left)}`}
                </span>
                <button className={`btn ${ready ? '' : 'btn-secondary'}`} disabled={!ready || busy} onClick={() => void care('hatch')}>
                  {busy ? <Spinner /> : <Sparkles size={14} />} Hatch now
                </button>
              </>
            );
          })()}
        </div>
      ) : (
        <>
          <div className="card pet-panel">
            <div className="row-between">
              <span className="small bold" style={{ color: 'var(--lav)' }}>
                {moodLine(est)}
              </span>
              <span className="tiny muted" title="Experience toward the next level">
                {xp.into}/{xp.need} XP
              </span>
            </div>
            <div className="bar bar-sm" role="progressbar" aria-label="Experience" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(xp.ratio * 100)}>
              <div className="bar-fill" style={{ width: `${Math.round(xp.ratio * 100)}%`, ['--bar-color' as any]: 'var(--lav)' }} />
            </div>
            <div className="stat-grid-2">
              <StatBar label="Hunger" value={est.stats.hunger} color="#FFB84D" compact />
              <StatBar label="Thirst" value={est.stats.thirst} color="#7FD8FF" compact />
              <StatBar label="Happiness" value={est.stats.happiness} color="#FF8FB8" compact />
              <StatBar label="Energy" value={est.stats.energy} color="#FFE066" compact />
              <StatBar label="Hygiene" value={est.stats.hygiene} color="#6FE7C8" compact />
              <StatBar label="Health" value={est.stats.health} color="#FF7A6B" compact />
              <StatBar label="Friendship" value={est.stats.friendship} color="#C9B8FF" compact />
              <StatBar label="Intelligence" value={est.stats.intelligence} max={200} color="#7FD8FF" compact />
            </div>
            {warnings.length > 0 && (
              <div className="row wrap" style={{ gap: 4 }}>
                {warnings.map((w) => (
                  <span key={w.key} className={`chip ${w.severity === 'critical' ? 'chip-danger' : 'chip-gold'}`}>
                    {warningSentence(est.name, w.key)}
                  </span>
                ))}
              </div>
            )}
          </div>

          {feedOpen && (
            <FoodPicker
              foods={inv?.foods || []}
              characterId={est.characterId}
              onPick={(food) => {
                setFeedOpen(false);
                void care('feed', { foodId: food.id });
              }}
              onClose={() => setFeedOpen(false)}
              onShop={() => void sendToBackground({ type: 'OPEN_WEB', path: '/shop' })}
            />
          )}

          <div>
            <div className="section-title">Care</div>
            <div className="actions-grid" style={{ marginTop: 6 }}>
              <button className="care-btn" aria-pressed={feedOpen} disabled={busy} onClick={() => setFeedOpen((v) => !v)}>
                <Utensils size={16} color="#FFB84D" /> Feed
              </button>
              {actionBtn('water', 'Water', <Droplets size={16} color="#7FD8FF" />)}
              {actionBtn('pet', 'Pet', <Heart size={16} color="#FF8FB8" />)}
              {actionBtn('hug', 'Hug', <HeartHandshake size={16} color="#FF8FB8" />)}
              {actionBtn('play', 'Play', <Gamepad2 size={16} color="#FFE066" />)}
              {actionBtn('train', 'Train', <Dumbbell size={16} color="#C9B8FF" />)}
              {actionBtn('bathe', 'Bathe', <Bath size={16} color="#7FD8FF" />)}
              {actionBtn('brush', 'Brush', <Brush size={16} color="#C9B8FF" />)}
              {actionBtn('clean-room', 'Tidy room', <Sparkles size={16} color="#6FE7C8" />)}
              {actionBtn(est.sleeping ? 'wake' : 'sleep', est.sleeping ? 'Wake up' : 'Sleep', est.sleeping ? <Sun size={16} color="#FFE066" /> : <Moon size={16} color="#C9B8FF" />)}
              {actionBtn('reward', 'Reward', <Star size={16} color="#FFE066" />)}
              {actionBtn('comfort', 'Comfort', <Smile size={16} color="#6FE7C8" />)}
              {(est.sick || medicineQty > 0 || vitaminsQty > 0) &&
                actionBtn('medicine', est.sick ? 'Medicine' : medId === 'medicine' ? 'Care Drops' : 'Vitamins', <Pill size={16} color="#FF7A6B" />, undefined, { itemId: medId })}
            </div>
            <p className="tiny faint" style={{ marginTop: 6 }}>
              Care actions update your real pet on the server. Energy is restored by sleep; hygiene, hunger and thirst change over time.
            </p>
          </div>

          <div className="row" style={{ gap: 6 }}>
            <button className="btn btn-secondary btn-sm grow" onClick={() => onOpenTab('chat')}>
              <MessageCircle size={13} /> Talk to {est.name}
            </button>
            <button className="btn btn-secondary btn-sm grow" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: `/play/${p.id}/diary` })}>
              <ExternalLink size={13} /> Diary
            </button>
          </div>
          {snap.lastSyncAt && (
            <p className="tiny faint center" onClick={() => push('Synced from the PAWBIT server.', 'info')}>
              Server-synced {timeAgo(snap.lastSyncAt, now)} · stats tick locally between syncs
            </p>
          )}
        </>
      )}
    </>
  );
}

function moodLine(pet: PetState & { mood?: string }): string {
  if (pet.sleeping) return `${pet.name} is fast asleep. Sweet dreams!`;
  if (pet.sick) return `${pet.name} is not feeling well. Some medicine and rest will help.`;
  const map: Record<string, string> = {
    ecstatic: 'is over the moon to see you!',
    happy: 'is happy to see you!',
    content: 'is feeling content.',
    neutral: 'is doing okay.',
    sad: 'is feeling a little down.',
    hungry: 'is getting hungry.',
    thirsty: 'could use some water.',
    dirty: 'could use a bath.',
    sleepy: 'is getting sleepy.',
    tired: 'is tired.',
  };
  return `${pet.name} ${map[pet.mood || 'neutral'] || 'is doing okay.'}`;
}

function FoodPicker({ foods, characterId, onPick, onClose, onShop }: { foods: FoodEntry[]; characterId: string; onPick: (f: FoodEntry) => void; onClose: () => void; onShop: () => void }) {
  const owned = foods.filter((f) => f.quantity > 0);
  const [q, setQ] = useState('');
  const metaRef = useRef<Record<string, { favorite: boolean }>>({});
  void metaRef;
  const list = owned.filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="food-picker" role="group" aria-label="Choose food">
      <div className="row-between" style={{ padding: '0 2px' }}>
        <span className="small bold">Feed a snack</span>
        <button className="btn btn-ghost btn-sm" style={{ padding: '0 5px' }} onClick={onClose} aria-label="Close food picker">
          ×
        </button>
      </div>
      {owned.length > 4 && <input className="input" style={{ padding: '5px 9px' }} placeholder="Search your food…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search food" />}
      {owned.length === 0 ? (
        <div className="col" style={{ alignItems: 'center', padding: '8px 4px' }}>
          <span className="small muted">Your food bag is empty.</span>
          <button className="btn btn-sm" onClick={onShop}>
            Visit the food shop
          </button>
        </div>
      ) : list.length === 0 ? (
        <span className="small muted" style={{ padding: 6 }}>
          No food matches “{q}”.
        </span>
      ) : (
        list.map((f) => (
          <div key={f.id} className="row" style={{ gap: 8, padding: '3px 2px' }}>
            <PixelIcon icon={f.icon} palette={f.palette} size={28} />
            <div className="grow">
              <div className="small bold">
                {f.name} <span className="faint">×{f.quantity}</span>
              </div>
              <div className="tiny muted">
                +{Math.round(f.hunger)} hunger · +{Math.round(f.happiness)} joy · +{Math.round(f.thirst)} thirst
              </div>
            </div>
            <button className="btn btn-sm" onClick={() => onPick(f)}>
              Feed
            </button>
          </div>
        ))
      )}
    </div>
  );
}

// ── Chat tab ──────────────────────────────────────────────────────────────

function ChatTab({ snap, detail, est, push }: { snap: ExtSnapshot; detail: PetDetail; est: PetState; push: (m: string, k?: 'info' | 'success' | 'error' | 'achievement', t?: string) => void }) {
  const petId = est.id;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const thread = await apiChatThread(petId);
      setMessages(thread.messages || []);
      setUsage(thread.usage || null);
      setAiEnabled(thread.aiEnabled !== false);
      setAiConfigured(!!thread.aiConfigured);
    } catch (err) {
      setLoadError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [petId]);

  useEffect(() => {
    void load();
    // Reset when switching pets.
    setMessages([]);
    setInput('');
  }, [load]);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    if (text.length > 1000) {
      push('Messages can have up to 1000 characters.', 'error');
      return;
    }
    setInput('');
    setSending(true);
    const temp: ChatMessage = { id: `tmp-${Date.now()}`, role: 'user', content: text, provider: null, createdAt: Date.now() };
    setMessages((m) => [...m, temp]);
    try {
      const res = await apiChatSend(petId, text);
      setMessages((m) => [
        ...m.filter((x) => x.id !== temp.id),
        { ...temp, id: `u-${res.messageId}` },
        { id: res.messageId, role: 'assistant', content: res.reply, provider: res.provider, createdAt: Date.now() },
      ]);
      if (res.usage) setUsage(res.usage);
      setAiConfigured(!!res.aiConfigured);
      if (res.newMemories && res.newMemories.length > 0) {
        push(`Remembered: ${res.newMemories[0]}`, 'info', `${est.name} will remember that`);
      }
    } catch (err) {
      setMessages((m) => m.filter((x) => x.id !== temp.id));
      setInput(text);
      if (err instanceof ApiError && (err.code === 'chat_limit' || err.code === 'egg' || err.code === 'ai_disabled' || err.code === 'rate_limited' || err.code === 'moderation')) {
        push(err.message, 'error');
        if (err.code === 'chat_limit' && err.data?.usage) setUsage(err.data.usage);
        if (err.code === 'ai_disabled') setAiEnabled(false);
      } else {
        push(errorText(err), 'error');
      }
    } finally {
      setSending(false);
    }
  };

  const clear = async () => {
    if (!window.confirm(`Clear the conversation with ${est.name}? This cannot be undone.`)) return;
    try {
      await apiChatClear(petId);
      setMessages([]);
      push('Conversation cleared.', 'success');
    } catch (err) {
      push(errorText(err), 'error');
    }
  };

  const isEgg = est.stage === 'egg';
  const localOnly = !aiConfigured;
  const usedProvider = [...messages].reverse().find((m) => m.role === 'assistant')?.provider || null;

  return (
    <>
      <div className="card col" style={{ gap: 8 }}>
        <div className="row-between">
          <div className="row" style={{ gap: 8, minWidth: 0 }}>
            <PetCanvas characterId={est.characterId} stage={est.stage} branchId={est.branch} equipped={detail.pet.equipped || []} sleeping={est.sleeping} size={38} particles={false} title={est.name} />
            <div style={{ minWidth: 0 }}>
              <div className="bold" style={{ fontSize: 14 }}>
                {est.name}
              </div>
              <div className="tiny muted">Talks with the server's personality engine · {characterName(est.characterId)}</div>
            </div>
          </div>
          <button className="icon-btn" title="Clear conversation" aria-label="Clear conversation" onClick={() => void clear()} disabled={messages.length === 0}>
            <Trash2 size={13} />
          </button>
        </div>
        <div className="row wrap" style={{ gap: 5 }}>
          <span className={`chip ${localOnly ? '' : 'chip-mint'}`} title={localOnly ? 'No external AI provider is configured on the server. Replies come from the built-in, character-specific personality engine.' : 'Replies come from the configured AI provider through your PAWBIT server.'}>
            {localOnly ? 'Local personality engine' : 'AI connected'}
          </span>
          {usage && (
            <span className="chip chip-lav">
              {usage.used} / {usage.limit} today
            </span>
          )}
          {usedProvider === 'safety' && <span className="chip chip-gold">Safety reply</span>}
          {snap.me?.entitlements?.aiDailyLimit ? <span className="chip">{snap.me.tier === 'premium' ? 'Premium' : 'Free'} plan</span> : null}
        </div>
      </div>

      <div className="chat-box" ref={scroller} aria-live="polite">
        {loading ? (
          <div className="row" style={{ justifyContent: 'center', padding: 18 }}>
            <Spinner /> <span className="small muted">Loading conversation…</span>
          </div>
        ) : loadError ? (
          <div className="alert">
            <span className="grow">{loadError}</span>
            <button className="btn btn-ghost btn-sm" onClick={() => void load()}>
              Retry
            </button>
          </div>
        ) : isEgg ? (
          <div className="card center small muted">Chat opens after {est.name} hatches. Check the Home tab!</div>
        ) : !aiEnabled ? (
          <div className="card center small muted">AI chat is turned off in your account settings. Turn it on in the PAWBIT website settings to talk with {est.name}.</div>
        ) : messages.length === 0 ? (
          <div className="card center col" style={{ alignItems: 'center', padding: '18px 12px' }}>
            <PetCanvas characterId={est.characterId} stage={est.stage} branchId={est.branch} equipped={detail.pet.equipped || []} size={72} />
            <p className="small muted">
              Say hello to {est.name}! Ask how they feel, tell them about your day, or share something you would like them to remember.
            </p>
            <div className="row wrap" style={{ justifyContent: 'center', gap: 5 }}>
              {['How are you today?', 'What did you do today?', 'I am a little tired.'].map((q) => (
                <button key={q} className="btn btn-secondary btn-sm" onClick={() => setInput(q)}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`bubble-wrap ${m.role}`}>
              <div className="bubble-row">
                {m.role === 'assistant' && <PetCanvas characterId={est.characterId} stage={est.stage} branchId={est.branch} equipped={detail.pet.equipped || []} size={26} particles={false} title={est.name} />}
                <div className={`bubble ${m.role === 'user' ? 'bubble-user' : 'bubble-pet'}`}>{m.content}</div>
              </div>
              {m.role === 'assistant' && m.provider && m.provider !== 'external' && (
                <div className="bubble-meta">{m.provider === 'safety' ? 'Safety support reply' : m.provider === 'local-fallback' ? 'Local personality engine (AI unavailable)' : 'Local personality engine'}</div>
              )}
            </div>
          ))
        )}
        {sending && (
          <div className="bubble-wrap assistant">
            <div className="bubble bubble-pet">
              <span className="typing" aria-label={`${est.name} is typing`}>
                <span />
                <span />
                <span />
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="chat-input-row">
        <textarea
          className="input chat-input"
          rows={1}
          placeholder={isEgg ? 'Chat opens after hatching…' : `Write to ${est.name}…`}
          value={input}
          maxLength={1000}
          disabled={isEgg || !aiEnabled || sending}
          aria-label="Message"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <button className="btn" onClick={() => void send()} disabled={!input.trim() || sending || isEgg || !aiEnabled} aria-label="Send message">
          {sending ? <Spinner /> : <Send size={14} />}
        </button>
      </div>
      <p className="tiny faint center">Chat never changes your pet's stats. Replies are playful and fictional; {est.name} is not a real person.</p>
    </>
  );
}

// ── Bag tab ───────────────────────────────────────────────────────────────

function BagTab({
  snap,
  detail,
  est,
  busy,
  care,
}: {
  snap: ExtSnapshot;
  detail: PetDetail;
  est: PetState;
  busy: boolean;
  care: (action: string, extra?: { foodId?: string; itemId?: string }) => Promise<void>;
}) {
  const inv: InventoryData | null = snap.inventory;
  const [section, setSection] = useState<'foods' | 'items'>('foods');
  if (!inv) {
    return (
      <div className="card col" style={{ alignItems: 'center', padding: 20 }}>
        <Spinner /> <span className="small muted">Loading your bag…</span>
        <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
          Retry sync
        </button>
      </div>
    );
  }
  const foods = (inv.foods || []).filter((f) => f.quantity > 0);
  const items = (inv.items || []).filter((i) => i.quantity > 0);
  return (
    <>
      <div className="row-between">
        <div className="row" style={{ gap: 5 }}>
          <button className={`btn btn-sm ${section === 'foods' ? '' : 'btn-secondary'}`} aria-pressed={section === 'foods'} onClick={() => setSection('foods')}>
            Foods ({foods.length})
          </button>
          <button className={`btn btn-sm ${section === 'items' ? '' : 'btn-secondary'}`} aria-pressed={section === 'items'} onClick={() => setSection('items')}>
            Items ({items.length})
          </button>
        </div>
        <CoinChip coins={inv.wallet?.coins ?? snap.me?.wallet.coins ?? 0} gems={inv.wallet?.gems ?? snap.me?.wallet.gems ?? 0} />
      </div>

      {section === 'foods' ? (
        foods.length === 0 ? (
          <div className="card col center" style={{ alignItems: 'center', padding: 18 }}>
            <p className="small muted">Your food bag is empty.</p>
            <button className="btn btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/shop' })}>
              Visit the food shop
            </button>
          </div>
        ) : (
          <div>
            {foods.map((f) => (
              <div key={f.id} className="list-row">
                <PixelIcon icon={f.icon} palette={f.palette} size={32} />
                <div className="grow">
                  <div className="small bold">
                    {f.name} <span className="faint">×{f.quantity}</span>
                  </div>
                  <div className="tiny muted">
                    +{Math.round(f.hunger)} hunger · +{Math.round(f.thirst)} thirst · +{Math.round(f.happiness)} joy · {f.category}
                  </div>
                </div>
                <button className="btn btn-sm" disabled={busy || est.stage === 'egg'} onClick={() => void care('feed', { foodId: f.id })}>
                  Feed
                </button>
              </div>
            ))}
            <button className="btn btn-secondary btn-sm btn-block" style={{ marginTop: 8 }} onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/shop' })}>
              <ExternalLink size={12} /> Buy more food
            </button>
          </div>
        )
      ) : items.length === 0 ? (
        <div className="card col center" style={{ alignItems: 'center', padding: 18 }}>
          <p className="small muted">No items yet. Furniture, outfits and medicine appear here after you buy them.</p>
          <button className="btn btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/shop' })}>
            Visit the shop
          </button>
        </div>
      ) : (
        <div>
          {items.map((it) => {
            const med = it.id === 'medicine' || it.id === 'vitamins';
            const info = itemInfo(it.id);
            return (
              <div key={it.id} className="list-row">
                <PixelIcon icon={it.icon || info?.icon || 'box'} palette={it.palette || info?.palette} size={32} />
                <div className="grow">
                  <div className="small bold">
                    {it.name} <span className="faint">×{it.quantity}</span>
                  </div>
                  <div className="tiny muted">{it.description}</div>
                </div>
                {med ? (
                  <button className="btn btn-sm" disabled={busy || est.stage === 'egg'} onClick={() => void care('medicine', { itemId: it.id })}>
                    Give
                  </button>
                ) : (
                  <span className="chip">{it.category}</span>
                )}
              </div>
            );
          })}
          <button className="btn btn-secondary btn-sm btn-block" style={{ marginTop: 8 }} onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: `/play/${detail.pet.id}/habitat` })}>
            <ExternalLink size={12} /> Open room editor on the website
          </button>
        </div>
      )}
      <p className="tiny faint center">Feed and medicine buttons use your real inventory on the server.</p>
    </>
  );
}

// ── Quests tab ────────────────────────────────────────────────────────────

function QuestsTab({ snap, push }: { snap: ExtSnapshot; push: (m: string, k?: 'info' | 'success' | 'error' | 'achievement', t?: string) => void }) {
  const data = snap.quests;
  const [claiming, setClaiming] = useState<string | null>(null);

  const claim = async (id: string, name: string) => {
    if (claiming) return;
    setClaiming(id);
    try {
      await apiClaimQuest(id);
      push(`${name} complete — reward claimed!`, 'success');
      await sendToBackground({ type: 'SYNC', force: true });
    } catch (err) {
      push(errorText(err), 'error');
      void sendToBackground({ type: 'SYNC', force: true });
    } finally {
      setClaiming(null);
    }
  };

  if (!data) {
    return (
      <div className="card col" style={{ alignItems: 'center', padding: 20 }}>
        <Spinner /> <span className="small muted">Loading daily quests…</span>
        <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
          Retry sync
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="row-between">
        <span className="small bold">Daily quests</span>
        <span className="tiny faint">{data.dateKey ? `Resets after ${data.dateKey}` : 'Resets daily'}</span>
      </div>
      {(data.quests || []).map((q) => {
        const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
        return (
          <div key={q.id} className="card col" style={{ padding: 11, gap: 7 }}>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <div className="grow">
                <div className="small bold">{q.name}</div>
                <div className="tiny muted">{q.description}</div>
              </div>
              {q.claimed ? (
                <span className="chip chip-mint">
                  <Check size={11} /> Claimed
                </span>
              ) : q.complete ? (
                <button className="btn btn-sm btn-mint" disabled={claiming !== null} onClick={() => void claim(q.id, q.name)}>
                  {claiming === q.id ? <Spinner /> : null} Claim
                </button>
              ) : (
                <span className="chip">
                  {q.progress}/{q.target}
                </span>
              )}
            </div>
            <div className="bar bar-sm" role="progressbar" aria-label={q.name} aria-valuemin={0} aria-valuemax={q.target} aria-valuenow={q.progress}>
              <div className="bar-fill" style={{ width: `${pct}%`, ['--bar-color' as any]: q.complete ? 'var(--mint)' : 'var(--primary)' }} />
            </div>
            <div className="row" style={{ gap: 5 }}>
              <span className="chip chip-gold">+{q.coins} coins</span>
              <span className="chip chip-lav">+{q.xp} XP</span>
            </div>
          </div>
        );
      })}
      {(data.eventQuests || []).length > 0 && (
        <>
          <div className="section-title">Seasonal events</div>
          {(data.eventQuests || []).map((eq, i) => (
            <div key={`${eq.eventId}-${i}`} className="card" style={{ padding: 11 }}>
              <div className="row-between">
                <span className="small bold">{eq.name}</span>
                <span className="chip chip-pink">{eq.eventName}</span>
              </div>
              <p className="tiny muted" style={{ marginTop: 3 }}>
                {eq.description} (+{eq.coins} coins, +{eq.xp} XP)
              </p>
            </div>
          ))}
        </>
      )}
      <button className="btn btn-secondary btn-sm btn-block" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/quests' })}>
        <ExternalLink size={12} /> View achievements on the website
      </button>
    </>
  );
}

// ── Alerts tab ────────────────────────────────────────────────────────────

const KIND_ICON: Record<string, string> = {
  system: 'System',
  friend: 'Friends',
  gift: 'Gift',
  social: 'Social',
  billing: 'Membership',
  achievement: 'Achievement',
  event: 'Event',
  care: 'Care',
};

function AlertsTab({ snap, push }: { snap: ExtSnapshot; push: (m: string, k?: 'info' | 'success' | 'error' | 'achievement', t?: string) => void }) {
  const data = snap.notifications;
  const [busyId, setBusyId] = useState<number | 'all' | null>(null);
  const now = useNow(30000);

  const markAll = async () => {
    if (busyId) return;
    setBusyId('all');
    try {
      await apiMarkAllNotificationsRead();
      push('All notifications marked as read.', 'success');
      await sendToBackground({ type: 'SYNC', force: true });
    } catch (err) {
      push(errorText(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const markOne = async (id: number) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await apiMarkNotificationRead(id);
      await sendToBackground({ type: 'SYNC', force: true });
    } catch (err) {
      push(errorText(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (!data) {
    return (
      <div className="card col" style={{ alignItems: 'center', padding: 20 }}>
        <Spinner /> <span className="small muted">Loading notifications…</span>
        <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
          Retry sync
        </button>
      </div>
    );
  }

  const list = data.notifications || [];
  const unread = list.filter((n) => !n.readAt).length;

  return (
    <>
      <div className="row-between">
        <span className="small bold">
          Notifications {unread > 0 ? <span className="chip chip-pink">{unread} new</span> : null}
        </span>
        <button className="btn btn-secondary btn-sm" disabled={unread === 0 || busyId !== null} onClick={() => void markAll()}>
          {busyId === 'all' ? <Spinner /> : <Check size={12} />} Mark all read
        </button>
      </div>
      {list.length === 0 ? (
        <div className="card center small muted" style={{ padding: 20 }}>
          Nothing here yet. Adoption news, milestones and friendly updates will appear here.
        </div>
      ) : (
        <div className="col" style={{ gap: 6 }}>
          {list.map((n) => (
            <button key={n.id} className={`alert-card ${n.readAt ? '' : 'unread'}`} onClick={() => (n.readAt ? undefined : void markOne(n.id))} title={n.readAt ? undefined : 'Click to mark as read'}>
              {!n.readAt && <span className="unread-dot" aria-label="Unread" />}
              <div className="grow">
                <div className="row-between" style={{ gap: 6 }}>
                  <span className="small bold">{n.title}</span>
                  <span className="tiny faint" style={{ whiteSpace: 'nowrap' }}>
                    {timeAgo(n.createdAt, now)}
                  </span>
                </div>
                <div className="tiny muted" style={{ marginTop: 2 }}>
                  {n.body}
                </div>
                <div className="row" style={{ marginTop: 4 }}>
                  <span className="chip">{KIND_ICON[n.kind] || n.kind}</span>
                  {busyId === n.id && <Spinner />}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

// ── Settings tab ──────────────────────────────────────────────────────────

function SettingsTab({ snap, push }: { snap: ExtSnapshot; push: (m: string, k?: 'info' | 'success' | 'error' | 'achievement', t?: string) => void }) {
  const [apiBase, setApiBase] = useState(snap.prefs.apiBase);
  const [appBase, setAppBase] = useState(snap.prefs.appBase);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setApiBase(snap.prefs.apiBase);
    setAppBase(snap.prefs.appBase);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap.prefs.apiBase, snap.prefs.appBase]);

  const save = async () => {
    const api = normalizeBase(apiBase);
    const app = normalizeBase(appBase);
    if (!api) {
      push('Server URL must start with http:// or https://', 'error');
      return;
    }
    if (!app) {
      push('Website URL must start with http:// or https://', 'error');
      return;
    }
    setSaving(true);
    try {
      const origin = new URL(api).origin;
      const builtIn = origin === 'http://localhost:8787' || origin === 'http://127.0.0.1:8787';
      const apiChanged = api !== snap.prefs.apiBase;
      if (apiChanged && !builtIn) {
        try {
          const granted = await chrome.permissions.request({ origins: [`${origin}/*`] });
          if (!granted) {
            push('Browser access to that server URL was not granted. Nothing was saved.', 'error');
            return;
          }
        } catch {
          /* permission not declared for this origin; the server may still allow CORS */
        }
      }
      await savePrefs({ apiBase: api, appBase: app });
      push('Settings saved.', 'success');
      if (apiChanged) await sendToBackground({ type: 'SYNC', force: true });
    } finally {
      setSaving(false);
    }
  };

  const signOut = async () => {
    if (!window.confirm('Sign out of PAWBIT in this browser?')) return;
    setSigningOut(true);
    const res = await sendToBackground({ type: 'LOGOUT' });
    setSigningOut(false);
    push(res.ok ? 'Signed out. See you soon!' : res.error || 'Could not sign out.', res.ok ? 'success' : 'error');
  };

  return (
    <div className="settings-grid">
      <div className="card col">
        <div className="section-title">Connection</div>
        <div>
          <label className="label" htmlFor="sp-api">
            PAWBIT server URL
          </label>
          <input id="sp-api" className="input" type="url" value={apiBase} onChange={(e) => setApiBase(e.target.value)} spellCheck={false} placeholder="http://localhost:8787" />
          <p className="tiny faint" style={{ marginTop: 3 }}>
            The extension talks only to this URL. No AI or payment keys live in the extension.
          </p>
        </div>
        <div>
          <label className="label" htmlFor="sp-app">
            PAWBIT website URL
          </label>
          <input id="sp-app" className="input" type="url" value={appBase} onChange={(e) => setAppBase(e.target.value)} spellCheck={false} placeholder="http://localhost:5173" />
        </div>
        <button className="btn btn-sm" disabled={saving} onClick={() => void save()}>
          {saving ? <Spinner /> : null} Save connection
        </button>
      </div>

      <div className="card col">
        <div className="section-title">Companion & notifications</div>
        <p className="small muted">Choose whether a floating companion can appear on websites, which sites are excluded, and which browser notifications you receive.</p>
        <button className="btn btn-secondary btn-sm" onClick={() => void chrome.runtime.openOptionsPage()}>
          <Settings size={13} /> Open extension settings
        </button>
        <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/settings' })}>
          <ExternalLink size={13} /> Account & privacy settings on the website
        </button>
      </div>

      <div className="card col">
        <div className="section-title">Account</div>
        <p className="small muted">
          Signed in as <span className="bold" style={{ color: 'var(--text)' }}>{snap.me?.user.email}</span>
        </p>
        <div className="row wrap" style={{ gap: 5 }}>
          <span className="chip chip-lav">{snap.me?.tier === 'premium' ? 'Premium' : 'Free'} plan</span>
          <span className="chip">Last sync {timeAgo(snap.lastSyncAt)}</span>
        </div>
        <button className="btn btn-danger btn-sm" disabled={signingOut} onClick={() => void signOut()}>
          {signingOut ? <Spinner /> : null} Sign out
        </button>
      </div>

      <p className="tiny faint center">PAWBIT Chrome Extension v1.0.0 · Your pet keeps ageing on the server even when Chrome is closed.</p>
    </div>
  );
}

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<Panel />);
}
