import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Check, ExternalLink, Send, Settings, Trash2 } from 'lucide-react';
import { levelProgress, setEngineLocale, type PetAnimation, type PetState, type UIGlyphName } from '@pawbit/engine';
import { AuthForm } from '../lib/AuthForm';
import { I18nProvider, useT } from '../lib/I18nProvider';
import { LOCALES, makeT, normalizeLocale, type Locale, type TFunction } from '../lib/i18n';
import {
  ApiError,
  apiChatClear,
  apiChatSend,
  apiChatThread,
  apiClaimQuest,
  apiMarkAllNotificationsRead,
  apiMarkNotificationRead,
  errorText,
  isSessionMessage,
} from '../lib/api';
import { careAnimation, characterName, estimatePet, petAnimation, stageLabel, warningSentence, warningsFor } from '../lib/estimate';
import { sendToBackground } from '../lib/messages';
import { PixelIcon } from '../lib/PixelIcon';
import { PixelGlyph } from '../lib/PixelGlyph';
import { PetCanvas } from '../lib/PetCanvas';
import { isNightHour, itemInfo, roomCss } from '../lib/room';
import { normalizeBase, rawSet, savePrefs, type ExtSnapshot } from '../lib/storage';
import type { ActionResponse, ChatMessage, FoodEntry, InventoryData, PetDetail } from '../lib/types';
import { CareBurst, CoinChip, FloatingGains, Logo, RoomAtmosphere, Spinner, StatBar, ToastHost, formatCountdown, timeAgo, useNow, useToasts } from '../lib/ui';
import { useExtensionState } from '../lib/useExtensionState';
import './sidepanel.css';

type TabId = 'home' | 'chat' | 'bag' | 'quests' | 'alerts' | 'settings';
type Flash = { id: number; action: string; anim: PetAnimation; gains: { id: number; text: string }[]; until: number };

const TABS: { id: TabId; labelKey: string; icon: UIGlyphName }[] = [
  { id: 'home', labelKey: 'panel.tab.home', icon: 'paw' },
  { id: 'chat', labelKey: 'panel.tab.chat', icon: 'chat' },
  { id: 'bag', labelKey: 'panel.tab.bag', icon: 'bag' },
  { id: 'quests', labelKey: 'panel.tab.quests', icon: 'list' },
  { id: 'alerts', labelKey: 'panel.tab.alerts', icon: 'bell' },
  { id: 'settings', labelKey: 'panel.tab.settings', icon: 'settings' },
];

function Panel() {
  const snap = useExtensionState();
  const locale: Locale = snap?.prefs.locale || 'en';
  setEngineLocale(locale);
  const t = useMemo(() => makeT(locale), [locale]);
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

  useEffect(() => {
    document.documentElement.lang = locale;
    setEngineLocale(locale);
  }, [locale]);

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
        push(res.error || t('panel.error.unreachable'), 'error');
        return;
      }
      const data = res.data;
      if (!data.ok) {
        push(data.message || t('panel.error.notRightNow'), 'info');
        return;
      }
      const gains: { id: number; text: string }[] = [];
      if (data.xpGained) gains.push({ id: flashId.current++, text: t('panel.toast.xpGain', { amount: data.xpGained }) });
      if (data.coinsGained) gains.push({ id: flashId.current++, text: t('panel.toast.coinGain', { amount: data.coinsGained }) });
      setFlash({ id: Date.now(), action, anim: careAnimation(action), gains, until: Date.now() + 2300 });
      push(data.message, 'success');
      for (const a of data.achievements || [])
        push(t('panel.toast.achievementUnlocked', { name: a.name, coins: a.coins }), 'achievement', t('panel.toast.achievementTitle'));
      if (data.evolvedTo)
        push(t('panel.toast.evolved', { name: data.pet.name, stage: stageLabel(data.evolvedTo, locale) }), 'achievement', t('panel.toast.evolutionTitle'));
      if (data.hatched) push(t('panel.toast.hatchedMsg'), 'achievement', t('panel.toast.hatchedTitle'));
    },
    [busy, locale, push, t],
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
      <I18nProvider locale={locale}>
        <div className="panel-root">
          <header className="panel-header">
            <div className="panel-header-top">
              <Logo />
            </div>
          </header>
          <div className="panel-content">
            <div className="card row" style={{ justifyContent: 'center', padding: 24 }}>
              <Spinner /> <span className="muted small">{t('panel.loading')}</span>
            </div>
          </div>
        </div>
      </I18nProvider>
    );
  }

  const unread = (snap.notifications?.notifications || []).filter((n) => !n.readAt).length;

  if (!snap.token || !me) {
    return (
      <I18nProvider locale={locale}>
        <div className="panel-root">
          <header className="panel-header">
            <div className="panel-header-top">
              <Logo />
              <span className="chip chip-lav">{t('panel.sidePanel')}</span>
            </div>
          </header>
          <div className="auth-shell">
            <div>
              <h1 style={{ fontSize: 21 }}>{t('panel.auth.title')}</h1>
              <p className="small muted" style={{ marginTop: 4 }}>
                {t('panel.auth.sub')}
              </p>
            </div>
            <div className="card">
              <AuthForm apiBase={snap.prefs.apiBase} />
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/register' })}>
              <ExternalLink size={13} /> {t('panel.auth.openWeb')}
            </button>
          </div>
          <ToastHost toasts={toasts} dismiss={dismiss} />
        </div>
      </I18nProvider>
    );
  }

  const switchPet = async (petId: string) => {
    if (petId === snap.activePetId) return;
    const res = await sendToBackground({ type: 'SET_ACTIVE_PET', petId });
    if (!res.ok) push(res.error || t('panel.error.switchFailed'), 'error');
  };

  return (
    <I18nProvider locale={locale}>
    <div className="panel-root">
      <header className="panel-header">
        <div className="panel-header-top">
          <div className="row" style={{ gap: 6, minWidth: 0 }}>
            <Logo compact />
            {snap.pets.length > 1 ? (
              <select className="panel-pet-select" aria-label={t('panel.activeCompanion')} value={snap.activePetId || ''} onChange={(e) => void switchPet(e.target.value)}>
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
            <button className="icon-btn" title={t('panel.syncNow')} aria-label={t('panel.syncNow')} onClick={() => void sendToBackground({ type: 'SYNC', force: true }).then((r) => (r.ok ? push(t('panel.synced'), 'success') : push(r.error || t('panel.syncFailed'), 'error')))}>
              <PixelGlyph name="refresh" size={15} />
            </button>
            <button className="icon-btn" title={t('panel.openWebsite')} aria-label={t('panel.openWebsite')} onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: detail ? `/play/${detail.pet.id}` : '/dashboard' })}>
              <PixelGlyph name="external" size={15} />
            </button>
            <button className="icon-btn" title={t('panel.extensionSettings')} aria-label={t('panel.extensionSettings')} onClick={() => void chrome.runtime.openOptionsPage()}>
              <PixelGlyph name="settings" size={15} />
            </button>
          </div>
        </div>
      </header>

      <main className="panel-content">
        {snap.lastSyncError && !isSessionMessage(snap.lastSyncError) && (
          <div className="alert" role="alert">
            <span className="grow">{t('panel.offline', { error: snap.lastSyncError })}</span>
            <button className="btn btn-ghost btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
              {t('panel.retry')}
            </button>
          </div>
        )}

        {tab === 'settings' ? (
          <SettingsTab snap={snap} push={push} />
        ) : snap.pets.length === 0 ? (
          <div className="card col center" style={{ alignItems: 'center', padding: '26px 16px' }}>
            <PixelGlyph name="sparkles" size={30} accent="var(--gold)" />
            <h3 style={{ fontSize: 18 }}>{t('panel.noCompanion.title')}</h3>
            <p className="small muted">{t('panel.noCompanion.sub')}</p>
            <button className="btn" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/adopt' })}>
              {t('panel.noCompanion.cta')}
            </button>
          </div>
        ) : !detail || !est ? (
          <div className="card col" style={{ alignItems: 'center', padding: 22 }}>
            <Spinner />
            <span className="small muted">{t('panel.waking')}</span>
            <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
              {t('panel.retrySync')}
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

      <nav className="bottom-nav" role="tablist" aria-label={t('panel.nav.sections')}>
        {TABS.map((tabDef) => (
          <button key={tabDef.id} role="tab" aria-selected={tab === tabDef.id} className={`bottom-tab ${tab === tabDef.id ? 'tab-active' : ''}`} onClick={() => setTab(tabDef.id)}>
            <span className="bottom-tab-icon">
              <PixelGlyph name={tabDef.icon} size={20} />
              {tabDef.id === 'alerts' && unread > 0 && <span className="bottom-badge">{unread > 9 ? '9+' : unread}</span>}
            </span>
            <span>{t(tabDef.labelKey)}</span>
          </button>
        ))}
      </nav>

      <ToastHost toasts={toasts} dismiss={dismiss} />
    </div>
    </I18nProvider>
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
  const t = useT();
  const locale = snap.prefs.locale;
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

  const actionBtn = (action: string, label: string, glyph: UIGlyphName, accent: string, pressed?: boolean, extra: { itemId?: string } = {}) => (
    <button key={action + label} className="care-btn" aria-pressed={pressed} disabled={busy} onClick={() => void care(action, extra)}>
      <PixelGlyph name={glyph} size={18} accent={accent} />
      {label}
    </button>
  );

  return (
    <>
      <div className="room">
        <div className="room-wall" style={{ background: room.wall }} />
        <div className="room-floor" style={{ background: room.floor }} />
        <RoomAtmosphere night={est.sleeping || isNightHour(new Date(now))} wallpaper={detail.habitat?.wallpaper} now={now} />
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
          <span className="chip chip-lav">{stageLabel(est.stage, locale)}</span>
          <span className="chip" style={{ background: 'rgba(10,7,26,.5)', color: '#fff' }}>
            {t('panel.level', { level: est.level })}
          </span>
          {est.sleeping && (
            <span className="chip" style={{ background: 'rgba(10,7,26,.5)', color: '#C9D8FF' }}>
              {t('panel.home.sleeping')}
            </span>
          )}
          {est.sick && <span className="chip chip-danger">{t('panel.home.sick')}</span>}
        </div>
        <div className="room-pet" key={`${est.stage}-${est.characterId}`}>
          <PetCanvas
            characterId={est.characterId}
            stage={est.stage}
            branchId={est.branch}
            equipped={p.equipped || detail.equipped || []}
            animation={anim}
            sleeping={est.sleeping}
            size={204}
            title={t('panel.home.petTitle', { name: est.name, character: characterName(est.characterId) })}
          />
        </div>
        {flash && <CareBurst burst={{ id: flash.id, action: flash.action }} />}
        {flash && flash.gains.length > 0 && <FloatingGains items={flash.gains} />}
        <div className="room-plate">
          <div>
            <div className="room-name">{est.name}</div>
            <div className="room-sub">
              {characterName(est.characterId)} · {stageLabel(est.stage, locale)} · {t('panel.level', { level: est.level })}
            </div>
          </div>
        </div>
      </div>

      {est.stage === 'egg' ? (
        <div className="card egg-panel">
          <h3 style={{ fontSize: 17 }}>{t('panel.home.eggTitle', { name: est.name })}</h3>
          <p className="small muted">{t('panel.home.eggDesc')}</p>
          {(() => {
            const left = (est.hatchAt || 0) - now;
            const ready = left <= 0;
            return (
              <>
                <span className="chip chip-gold" style={{ fontSize: 13, padding: '4px 12px' }}>
                  {ready ? t('panel.home.hatchReady') : t('panel.home.hatchingIn', { time: formatCountdown(left) })}
                </span>
                <button className={`btn ${ready ? '' : 'btn-secondary'}`} disabled={!ready || busy} onClick={() => void care('hatch')}>
                  {busy ? <Spinner /> : <PixelGlyph name="sparkles" size={15} accent="var(--gold)" />} {t('panel.home.hatchNow')}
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
                {moodLine(est, t)}
              </span>
              <span className="tiny muted" title={t('panel.home.xpTitle')}>
                {xp.into}/{xp.need} XP
              </span>
            </div>
            <div className="bar bar-sm" role="progressbar" aria-label={t('panel.home.xpAria')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(xp.ratio * 100)}>
              <div className="bar-fill" style={{ width: `${Math.round(xp.ratio * 100)}%`, ['--bar-color' as any]: 'var(--lav)' }} />
            </div>
            <div className="stat-grid-2">
              <StatBar label={t('panel.stat.hunger')} value={est.stats.hunger} color="#FFB84D" compact />
              <StatBar label={t('panel.stat.thirst')} value={est.stats.thirst} color="#7FD8FF" compact />
              <StatBar label={t('panel.stat.happiness')} value={est.stats.happiness} color="#FF8FB8" compact />
              <StatBar label={t('panel.stat.energy')} value={est.stats.energy} color="#FFE066" compact />
              <StatBar label={t('panel.stat.hygiene')} value={est.stats.hygiene} color="#6FE7C8" compact />
              <StatBar label={t('panel.stat.health')} value={est.stats.health} color="#FF7A6B" compact />
              <StatBar label={t('panel.stat.friendship')} value={est.stats.friendship} color="#C9B8FF" compact />
              <StatBar label={t('panel.stat.intelligence')} value={est.stats.intelligence} max={200} color="#7FD8FF" compact />
            </div>
            {warnings.length > 0 && (
              <div className="row wrap" style={{ gap: 4 }}>
                {warnings.map((w) => (
                  <span key={w.key} className={`chip ${w.severity === 'critical' ? 'chip-danger' : 'chip-gold'}`}>
                    {warningSentence(est.name, w.key, locale)}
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
            <div className="section-title">{t('panel.home.care')}</div>
            <div className="actions-grid" style={{ marginTop: 6 }}>
              <button className="care-btn care-btn-primary" aria-pressed={feedOpen} disabled={busy} onClick={() => setFeedOpen((v) => !v)}>
                <PixelGlyph name="food" size={18} accent="#FFB84D" /> {t('panel.action.feed')}
              </button>
              {actionBtn('water', t('panel.action.water'), 'water', '#7FD8FF')}
              {actionBtn('pet', t('panel.action.pet'), 'heart', '#FF8FB8')}
              {actionBtn('hug', t('panel.action.hug'), 'heart', '#FF8FB8')}
              {actionBtn('play', t('panel.action.play'), 'play', '#FFE066')}
              {actionBtn('train', t('panel.action.train'), 'evolve', '#C9B8FF')}
              {actionBtn('bathe', t('panel.action.bathe'), 'bath', '#7FD8FF')}
              {actionBtn('brush', t('panel.action.brush'), 'brush', '#C9B8FF')}
              {actionBtn('clean-room', t('panel.action.tidyRoom'), 'sparkles', '#6FE7C8')}
              {actionBtn(est.sleeping ? 'wake' : 'sleep', est.sleeping ? t('panel.action.wake') : t('panel.action.sleep'), est.sleeping ? 'sun' : 'moon', '#FFE066')}
              {actionBtn('reward', t('panel.action.reward'), 'gift', '#FFE066')}
              {actionBtn('comfort', t('panel.action.comfort'), 'heart', '#6FE7C8')}
              {(est.sick || medicineQty > 0 || vitaminsQty > 0) &&
                actionBtn('medicine', est.sick ? t('panel.action.medicine') : medId === 'medicine' ? t('panel.action.careDrops') : t('panel.action.vitamins'), 'health', '#FF8FB8', undefined, { itemId: medId })}
            </div>
            <p className="tiny faint" style={{ marginTop: 6 }}>
              {t('panel.home.careHint')}
            </p>
          </div>

          <div className="row" style={{ gap: 6 }}>
            <button className="btn btn-secondary btn-sm grow" onClick={() => onOpenTab('chat')}>
              <PixelGlyph name="chat" size={15} accent="#6FE7C8" /> {t('panel.home.talkTo', { name: est.name })}
            </button>
            <button className="btn btn-secondary btn-sm grow" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: `/play/${p.id}/diary` })}>
              <ExternalLink size={13} /> {t('panel.home.diary')}
            </button>
          </div>
          {snap.lastSyncAt && (
            <p className="tiny faint center" onClick={() => push(t('panel.home.syncedPush'), 'info')}>
              {t('panel.home.syncedFooter', { time: timeAgo(snap.lastSyncAt, now, locale) })}
            </p>
          )}
        </>
      )}
    </>
  );
}

const MOOD_KEYS = ['ecstatic', 'happy', 'content', 'neutral', 'sad', 'hungry', 'thirsty', 'dirty', 'sleepy', 'tired'];

function moodLine(pet: PetState & { mood?: string }, t: TFunction): string {
  if (pet.sleeping) return t('panel.mood.sleeping', { name: pet.name });
  if (pet.sick) return t('panel.mood.sick', { name: pet.name });
  const mood = pet.mood && MOOD_KEYS.includes(pet.mood) ? pet.mood : 'neutral';
  return t(`panel.mood.${mood}`, { name: pet.name });
}

function FoodPicker({ foods, characterId, onPick, onClose, onShop }: { foods: FoodEntry[]; characterId: string; onPick: (f: FoodEntry) => void; onClose: () => void; onShop: () => void }) {
  const t = useT();
  const owned = foods.filter((f) => f.quantity > 0);
  const [q, setQ] = useState('');
  const list = owned.filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="food-picker" role="group" aria-label={t('panel.food.choose')}>
      <div className="row-between" style={{ padding: '0 2px' }}>
        <span className="small bold">{t('panel.food.feedSnack')}</span>
        <button className="btn btn-ghost btn-sm" style={{ padding: '0 5px' }} onClick={onClose} aria-label={t('panel.food.close')}>
          ×
        </button>
      </div>
      {owned.length > 4 && <input className="input" style={{ padding: '5px 9px' }} placeholder={t('panel.food.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('panel.food.searchAria')} />}
      {owned.length === 0 ? (
        <div className="col" style={{ alignItems: 'center', padding: '8px 4px' }}>
          <span className="small muted">{t('panel.food.empty')}</span>
          <button className="btn btn-sm" onClick={onShop}>
            {t('panel.food.shop')}
          </button>
        </div>
      ) : list.length === 0 ? (
        <span className="small muted" style={{ padding: 6 }}>
          {t('panel.food.noMatches', { query: q })}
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
                {t('panel.food.stats', { hunger: Math.round(f.hunger), happiness: Math.round(f.happiness), thirst: Math.round(f.thirst) })}
              </div>
            </div>
            <button className="btn btn-sm" onClick={() => onPick(f)}>
              {t('panel.food.feed')}
            </button>
          </div>
        ))
      )}
    </div>
  );
}

// ── Chat tab ──────────────────────────────────────────────────────────────

function ChatTab({ snap, detail, est, push }: { snap: ExtSnapshot; detail: PetDetail; est: PetState; push: (m: string, k?: 'info' | 'success' | 'error' | 'achievement', t?: string) => void }) {
  const t = useT();
  const locale = snap.prefs.locale;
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
      setLoadError(errorText(err, locale));
    } finally {
      setLoading(false);
    }
  }, [locale, petId]);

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
      push(t('panel.chat.tooLong'), 'error');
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
        push(t('panel.chat.remembered', { memory: res.newMemories[0] }), 'info', t('panel.chat.rememberTitle', { name: est.name }));
      }
    } catch (err) {
      setMessages((m) => m.filter((x) => x.id !== temp.id));
      setInput(text);
      if (err instanceof ApiError && (err.code === 'chat_limit' || err.code === 'egg' || err.code === 'ai_disabled' || err.code === 'rate_limited' || err.code === 'moderation')) {
        push(err.message, 'error');
        if (err.code === 'chat_limit' && err.data?.usage) setUsage(err.data.usage);
        if (err.code === 'ai_disabled') setAiEnabled(false);
      } else {
        push(errorText(err, locale), 'error');
      }
    } finally {
      setSending(false);
    }
  };

  const clear = async () => {
    if (!window.confirm(t('panel.chat.clearConfirm', { name: est.name }))) return;
    try {
      await apiChatClear(petId);
      setMessages([]);
      push(t('panel.chat.cleared'), 'success');
    } catch (err) {
      push(errorText(err, locale), 'error');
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
              <div className="tiny muted">{t('panel.chat.subtitle', { character: characterName(est.characterId) })}</div>
            </div>
          </div>
          <button className="icon-btn" title={t('panel.chat.clearTitle')} aria-label={t('panel.chat.clearTitle')} onClick={() => void clear()} disabled={messages.length === 0}>
            <Trash2 size={13} />
          </button>
        </div>
        <div className="row wrap" style={{ gap: 5 }}>
          <span className={`chip ${localOnly ? '' : 'chip-mint'}`} title={localOnly ? t('panel.chat.localTitle') : t('panel.chat.aiTitle')}>
            {localOnly ? t('panel.chat.localChip') : t('panel.chat.aiChip')}
          </span>
          {usage && (
            <span className="chip chip-lav">
              {t('panel.chat.usage', { used: usage.used, limit: usage.limit })}
            </span>
          )}
          {usedProvider === 'safety' && <span className="chip chip-gold">{t('panel.chat.safetyChip')}</span>}
          {snap.me?.entitlements?.aiDailyLimit ? <span className="chip">{snap.me.tier === 'premium' ? t('panel.plan.premiumPlan') : t('panel.plan.freePlan')}</span> : null}
        </div>
      </div>

      <div className="chat-box" ref={scroller} aria-live="polite">
        {loading ? (
          <div className="row" style={{ justifyContent: 'center', padding: 18 }}>
            <Spinner /> <span className="small muted">{t('panel.chat.loading')}</span>
          </div>
        ) : loadError ? (
          <div className="alert">
            <span className="grow">{loadError}</span>
            <button className="btn btn-ghost btn-sm" onClick={() => void load()}>
              {t('panel.retry')}
            </button>
          </div>
        ) : isEgg ? (
          <div className="card center small muted">{t('panel.chat.egg', { name: est.name })}</div>
        ) : !aiEnabled ? (
          <div className="card center small muted">{t('panel.chat.disabled', { name: est.name })}</div>
        ) : messages.length === 0 ? (
          <div className="card center col" style={{ alignItems: 'center', padding: '18px 12px' }}>
            <PetCanvas characterId={est.characterId} stage={est.stage} branchId={est.branch} equipped={detail.pet.equipped || []} size={72} title={est.name} />
            <p className="small muted">
              {t('panel.chat.hello', { name: est.name })}
            </p>
            <div className="row wrap" style={{ justifyContent: 'center', gap: 5 }}>
              {['panel.chat.suggestion1', 'panel.chat.suggestion2', 'panel.chat.suggestion3'].map((key) => (
                <button key={key} className="btn btn-secondary btn-sm" onClick={() => setInput(t(key))}>
                  {t(key)}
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
                <div className="bubble-meta">{m.provider === 'safety' ? t('panel.chat.metaSafety') : m.provider === 'local-fallback' ? t('panel.chat.metaFallback') : t('panel.chat.metaLocal')}</div>
              )}
            </div>
          ))
        )}
        {sending && (
          <div className="bubble-wrap assistant">
            <div className="bubble bubble-pet">
              <span className="typing" aria-label={t('panel.chat.typing', { name: est.name })}>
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
          placeholder={isEgg ? t('panel.chat.placeholderEgg') : t('panel.chat.placeholderWrite', { name: est.name })}
          value={input}
          maxLength={1000}
          disabled={isEgg || !aiEnabled || sending}
          aria-label={t('panel.chat.messageAria')}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <button className="btn" onClick={() => void send()} disabled={!input.trim() || sending || isEgg || !aiEnabled} aria-label={t('panel.chat.sendAria')}>
          {sending ? <Spinner /> : <Send size={14} />}
        </button>
      </div>
      <p className="tiny faint center">{t('panel.chat.footer', { name: est.name })}</p>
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
  const t = useT();
  const inv: InventoryData | null = snap.inventory;
  const [section, setSection] = useState<'foods' | 'items'>('foods');
  if (!inv) {
    return (
      <div className="card col" style={{ alignItems: 'center', padding: 20 }}>
        <Spinner /> <span className="small muted">{t('panel.bag.loading')}</span>
        <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
          {t('panel.retrySync')}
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
            {t('panel.bag.foods', { count: foods.length })}
          </button>
          <button className={`btn btn-sm ${section === 'items' ? '' : 'btn-secondary'}`} aria-pressed={section === 'items'} onClick={() => setSection('items')}>
            {t('panel.bag.items', { count: items.length })}
          </button>
        </div>
        <CoinChip coins={inv.wallet?.coins ?? snap.me?.wallet.coins ?? 0} gems={inv.wallet?.gems ?? snap.me?.wallet.gems ?? 0} />
      </div>

      {section === 'foods' ? (
        foods.length === 0 ? (
          <div className="card col center" style={{ alignItems: 'center', padding: 18 }}>
            <p className="small muted">{t('panel.food.empty')}</p>
            <button className="btn btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/shop' })}>
              {t('panel.food.shop')}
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
                    {t('panel.bag.foodStats', { hunger: Math.round(f.hunger), thirst: Math.round(f.thirst), happiness: Math.round(f.happiness), category: f.category })}
                  </div>
                </div>
                <button className="btn btn-sm" disabled={busy || est.stage === 'egg'} onClick={() => void care('feed', { foodId: f.id })}>
                  {t('panel.food.feed')}
                </button>
              </div>
            ))}
            <button className="btn btn-secondary btn-sm btn-block" style={{ marginTop: 8 }} onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/shop' })}>
              <ExternalLink size={12} /> {t('panel.bag.buyMore')}
            </button>
          </div>
        )
      ) : items.length === 0 ? (
        <div className="card col center" style={{ alignItems: 'center', padding: 18 }}>
          <p className="small muted">{t('panel.bag.emptyItems')}</p>
          <button className="btn btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/shop' })}>
            {t('panel.bag.visitShop')}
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
                    {t('panel.bag.give')}
                  </button>
                ) : (
                  <span className="chip">{it.category}</span>
                )}
              </div>
            );
          })}
          <button className="btn btn-secondary btn-sm btn-block" style={{ marginTop: 8 }} onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: `/play/${detail.pet.id}/habitat` })}>
            <ExternalLink size={12} /> {t('panel.bag.openRoom')}
          </button>
        </div>
      )}
      <p className="tiny faint center">{t('panel.bag.footer')}</p>
    </>
  );
}

// ── Quests tab ────────────────────────────────────────────────────────────

function QuestsTab({ snap, push }: { snap: ExtSnapshot; push: (m: string, k?: 'info' | 'success' | 'error' | 'achievement', t?: string) => void }) {
  const t = useT();
  const locale = snap.prefs.locale;
  const data = snap.quests;
  const [claiming, setClaiming] = useState<string | null>(null);

  const claim = async (id: string, name: string) => {
    if (claiming) return;
    setClaiming(id);
    try {
      await apiClaimQuest(id);
      push(t('panel.quests.claimedToast', { name }), 'success');
      await sendToBackground({ type: 'SYNC', force: true });
    } catch (err) {
      push(errorText(err, locale), 'error');
      void sendToBackground({ type: 'SYNC', force: true });
    } finally {
      setClaiming(null);
    }
  };

  if (!data) {
    return (
      <div className="card col" style={{ alignItems: 'center', padding: 20 }}>
        <Spinner /> <span className="small muted">{t('panel.quests.loading')}</span>
        <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
          {t('panel.retrySync')}
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="row-between">
        <span className="small bold">{t('panel.quests.daily')}</span>
        <span className="tiny faint">{data.dateKey ? t('panel.quests.resetsAfter', { date: data.dateKey }) : t('panel.quests.resetsDaily')}</span>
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
                  <Check size={11} /> {t('panel.quests.claimed')}
                </span>
              ) : q.complete ? (
                <button className="btn btn-sm btn-mint" disabled={claiming !== null} onClick={() => void claim(q.id, q.name)}>
                  {claiming === q.id ? <Spinner /> : null} {t('panel.quests.claim')}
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
              <span className="chip chip-gold">{t('panel.quests.coinReward', { coins: q.coins })}</span>
              <span className="chip chip-lav">{t('panel.quests.xpReward', { xp: q.xp })}</span>
            </div>
          </div>
        );
      })}
      {(data.eventQuests || []).length > 0 && (
        <>
          <div className="section-title">{t('panel.quests.events')}</div>
          {(data.eventQuests || []).map((eq, i) => (
            <div key={`${eq.eventId}-${i}`} className="card" style={{ padding: 11 }}>
              <div className="row-between">
                <span className="small bold">{eq.name}</span>
                <span className="chip chip-pink">{eq.eventName}</span>
              </div>
              <p className="tiny muted" style={{ marginTop: 3 }}>
                {eq.description} {t('panel.quests.eventReward', { coins: eq.coins, xp: eq.xp })}
              </p>
            </div>
          ))}
        </>
      )}
      <button className="btn btn-secondary btn-sm btn-block" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/quests' })}>
        <ExternalLink size={12} /> {t('panel.quests.viewAchievements')}
      </button>
    </>
  );
}

// ── Alerts tab ────────────────────────────────────────────────────────────

const KIND_ICON: Record<string, string> = {
  system: 'panel.alerts.kind.system',
  friend: 'panel.alerts.kind.friend',
  gift: 'panel.alerts.kind.gift',
  social: 'panel.alerts.kind.social',
  billing: 'panel.alerts.kind.billing',
  achievement: 'panel.alerts.kind.achievement',
  event: 'panel.alerts.kind.event',
  care: 'panel.alerts.kind.care',
};

function AlertsTab({ snap, push }: { snap: ExtSnapshot; push: (m: string, k?: 'info' | 'success' | 'error' | 'achievement', t?: string) => void }) {
  const t = useT();
  const locale = snap.prefs.locale;
  const data = snap.notifications;
  const [busyId, setBusyId] = useState<number | 'all' | null>(null);
  const now = useNow(30000);

  const markAll = async () => {
    if (busyId) return;
    setBusyId('all');
    try {
      await apiMarkAllNotificationsRead();
      push(t('panel.alerts.markedAll'), 'success');
      await sendToBackground({ type: 'SYNC', force: true });
    } catch (err) {
      push(errorText(err, locale), 'error');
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
      push(errorText(err, locale), 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (!data) {
    return (
      <div className="card col" style={{ alignItems: 'center', padding: 20 }}>
        <Spinner /> <span className="small muted">{t('panel.alerts.loading')}</span>
        <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
          {t('panel.retrySync')}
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
          {t('panel.alerts.title')} {unread > 0 ? <span className="chip chip-pink">{t('panel.alerts.new', { count: unread })}</span> : null}
        </span>
        <button className="btn btn-secondary btn-sm" disabled={unread === 0 || busyId !== null} onClick={() => void markAll()}>
          {busyId === 'all' ? <Spinner /> : <Check size={12} />} {t('panel.alerts.markAll')}
        </button>
      </div>
      {list.length === 0 ? (
        <div className="card center small muted" style={{ padding: 20 }}>
          {t('panel.alerts.empty')}
        </div>
      ) : (
        <div className="col" style={{ gap: 6 }}>
          {list.map((n) => (
            <button key={n.id} className={`alert-card ${n.readAt ? '' : 'unread'}`} onClick={() => (n.readAt ? undefined : void markOne(n.id))} title={n.readAt ? undefined : t('panel.alerts.markReadTitle')}>
              {!n.readAt && <span className="unread-dot" aria-label={t('panel.alerts.unread')} />}
              <div className="grow">
                <div className="row-between" style={{ gap: 6 }}>
                  <span className="small bold">{n.title}</span>
                  <span className="tiny faint" style={{ whiteSpace: 'nowrap' }}>
                    {timeAgo(n.createdAt, now, locale)}
                  </span>
                </div>
                <div className="tiny muted" style={{ marginTop: 2 }}>
                  {n.body}
                </div>
                <div className="row" style={{ marginTop: 4 }}>
                  <span className="chip">{KIND_ICON[n.kind] ? t(KIND_ICON[n.kind]) : n.kind}</span>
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
  const t = useT();
  const locale = snap.prefs.locale;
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
      push(t('panel.settings.serverUrlError'), 'error');
      return;
    }
    if (!app) {
      push(t('panel.settings.websiteUrlError'), 'error');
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
            push(t('panel.settings.permDenied'), 'error');
            return;
          }
        } catch {
          /* permission not declared for this origin; the server may still allow CORS */
        }
      }
      await savePrefs({ apiBase: api, appBase: app });
      push(t('panel.settings.saved'), 'success');
      if (apiChanged) await sendToBackground({ type: 'SYNC', force: true });
    } finally {
      setSaving(false);
    }
  };

  const signOut = async () => {
    if (!window.confirm(t('panel.settings.signOutConfirm'))) return;
    setSigningOut(true);
    const res = await sendToBackground({ type: 'LOGOUT' });
    setSigningOut(false);
    push(res.ok ? t('panel.settings.signedOut') : res.error || t('panel.settings.signOutError'), res.ok ? 'success' : 'error');
  };

  const changeLocale = async (raw: string) => {
    const next = normalizeLocale(raw);
    await savePrefs({ locale: next });
    push(makeT(next)('panel.settings.languageSaved'), 'success');
  };

  return (
    <div className="settings-grid">
      <div className="card col">
        <div className="section-title">{t('panel.settings.connection')}</div>
        <div>
          <label className="label" htmlFor="sp-api">
            {t('panel.settings.serverLabel')}
          </label>
          <input id="sp-api" className="input" type="url" value={apiBase} onChange={(e) => setApiBase(e.target.value)} spellCheck={false} placeholder="http://localhost:8787" />
          <p className="tiny faint" style={{ marginTop: 3 }}>
            {t('panel.settings.serverHint')}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="sp-app">
            {t('panel.settings.websiteLabel')}
          </label>
          <input id="sp-app" className="input" type="url" value={appBase} onChange={(e) => setAppBase(e.target.value)} spellCheck={false} placeholder="http://localhost:5173" />
        </div>
        <button className="btn btn-sm" disabled={saving} onClick={() => void save()}>
          {saving ? <Spinner /> : null} {t('panel.settings.saveConnection')}
        </button>
      </div>

      <div className="card col">
        <div className="section-title">{t('panel.settings.language')}</div>
        <p className="small muted">{t('panel.settings.languageDesc')}</p>
        <div>
          <label className="label" htmlFor="sp-locale">
            {t('panel.settings.languageLabel')}
          </label>
          <select id="sp-locale" className="input" aria-label={t('panel.settings.languageLabel')} value={snap.prefs.locale} onChange={(e) => void changeLocale(e.target.value)}>
            {LOCALES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card col">
        <div className="section-title">{t('panel.settings.companionTitle')}</div>
        <p className="small muted">{t('panel.settings.companionDesc')}</p>
        <button className="btn btn-secondary btn-sm" onClick={() => void chrome.runtime.openOptionsPage()}>
          <Settings size={13} /> {t('panel.settings.openOptions')}
        </button>
        <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/settings' })}>
          <ExternalLink size={13} /> {t('panel.settings.accountPrivacy')}
        </button>
      </div>

      <div className="card col">
        <div className="section-title">{t('panel.settings.account')}</div>
        <p className="small muted">
          {t('panel.settings.signedInAs')} <span className="bold" style={{ color: 'var(--text)' }}>{snap.me?.user.email}</span>
        </p>
        <div className="row wrap" style={{ gap: 5 }}>
          <span className="chip chip-lav">{snap.me?.tier === 'premium' ? t('panel.plan.premiumPlan') : t('panel.plan.freePlan')}</span>
          <span className="chip">{t('panel.settings.lastSync', { time: timeAgo(snap.lastSyncAt, Date.now(), locale) })}</span>
        </div>
        <button className="btn btn-danger btn-sm" disabled={signingOut} onClick={() => void signOut()}>
          {signingOut ? <Spinner /> : null} {t('panel.settings.signOut')}
        </button>
      </div>

      <p className="tiny faint center">{t('panel.settings.footer')}</p>
    </div>
  );
}

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<Panel />);
}
