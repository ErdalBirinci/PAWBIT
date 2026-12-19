import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { getCharacter, setEngineLocale, type PetAnimation } from '@pawbit/engine';
import { ChevronRight } from 'lucide-react';
import { AuthForm } from '../lib/AuthForm';
import { isSessionMessage } from '../lib/api';
import { makeT, type TFunction } from '../lib/i18n';
import { I18nProvider, useT } from '../lib/I18nProvider';
import { careAnimation, characterName, estimatePet, petAnimation, stageLabel, warningSentence, warningsFor } from '../lib/estimate';
import { sendToBackground } from '../lib/messages';
import { PixelIcon } from '../lib/PixelIcon';
import { PetCanvas } from '../lib/PetCanvas';
import { isNightHour, roomCss } from '../lib/room';
import { PixelGlyph } from '../lib/PixelGlyph';
import { rawSet, type ExtSnapshot } from '../lib/storage';
import type { ActionResponse, FoodEntry } from '../lib/types';
import { CareBurst, CoinChip, FloatingGains, Logo, RoomAtmosphere, StatBar, ToastHost, formatCountdown, timeAgo, useNow, useToasts } from '../lib/ui';
import { useExtensionState } from '../lib/useExtensionState';
import './popup.css';

type Flash = { id: number; action: string; anim: PetAnimation; gains: { id: number; text: string }[]; until: number };

async function openPanelOnTab(tab: string) {
  await rawSet({ panelTab: tab });
  try {
    const win = await chrome.windows.getCurrent();
    if (win.id != null) {
      await chrome.sidePanel.open({ windowId: win.id });
      return;
    }
  } catch {
    /* fall through to tab */
  }
  await chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel.html') });
}

function Popup() {
  const snap = useExtensionState();
  const locale = snap?.prefs.locale || 'en';
  setEngineLocale(locale);
  const t = useMemo(() => makeT(locale), [locale]);

  useEffect(() => {
    setEngineLocale(locale);
    document.documentElement.lang = locale;
  }, [locale]);
  const { toasts, push, dismiss } = useToasts();
  const [busy, setBusy] = useState(false);
  const [feedOpen, setFeedOpen] = useState(false);
  const [flash, setFlash] = useState<Flash | null>(null);
  const flashId = useRef(1);
  const now = useNow(10000);
  const syncedRef = useRef(false);

  // Pull fresh server state whenever the popup opens.
  useEffect(() => {
    if (syncedRef.current || !snap?.token) return;
    syncedRef.current = true;
    void sendToBackground({ type: 'SYNC' });
  }, [snap?.token]);

  useEffect(() => {
    if (!flash) return;
    const ms = Math.max(100, flash.until - Date.now());
    const t = window.setTimeout(() => setFlash(null), ms);
    return () => window.clearTimeout(t);
  }, [flash]);

  const detail = snap?.activePet || null;
  const me = snap?.me || null;
  const est = useMemo(() => (detail ? estimatePet(detail.pet, me?.profile?.timezone) : null), [detail, me?.profile?.timezone, now]);
  const baseAnim = petAnimation(est);
  const anim: PetAnimation = flash ? flash.anim : baseAnim;
  const warnings = useMemo(() => warningsFor(est), [est]);
  const unread = useMemo(
    () => (snap?.notifications?.notifications || []).filter((n) => !n.readAt).length,
    [snap?.notifications],
  );

  const care = useCallback(
    async (action: string, extra: { foodId?: string; itemId?: string } = {}) => {
      if (busy) return;
      setBusy(true);
      setFeedOpen(false);
      const res = await sendToBackground<ActionResponse>({ type: 'CARE_ACTION', action, ...extra });
      setBusy(false);
      if (!res.ok || !res.data) {
        push(res.error || t('popup.netError'), 'error');
        return;
      }
      const data = res.data;
      if (!data.ok) {
        push(data.message || t('popup.notRightNow'), 'info');
        return;
      }
      const gains: { id: number; text: string }[] = [];
      if (data.xpGained) gains.push({ id: flashId.current++, text: t('popup.gainXp', { xp: data.xpGained }) });
      if (data.coinsGained) gains.push({ id: flashId.current++, text: t('popup.gainCoins', { coins: data.coinsGained }) });
      setFlash({ id: Date.now(), action, anim: careAnimation(action), gains, until: Date.now() + 2200 });
      push(data.message, 'success');
      for (const a of data.achievements || []) push(t('popup.achievementUnlocked', { name: a.name, coins: a.coins }), 'achievement', t('popup.achievement'));
      if (data.evolvedTo) push(t('popup.evolved', { name: data.pet.name, stage: stageLabel(data.evolvedTo, locale) }), 'achievement', t('popup.evolution'));
    },
    [busy, locale, push, t],
  );

  // When the egg timer is done, ask the background to sync so the hatch is reflected.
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
        <div className="popup-root">
          <div className="popup-header">
            <Logo />
          </div>
          <div className="skeleton" style={{ height: 150 }} />
          <div className="skeleton" style={{ height: 64 }} />
          <ToastHost toasts={toasts} dismiss={dismiss} />
        </div>
      </I18nProvider>
    );
  }

  const prefs = snap.prefs;

  return (
    <I18nProvider locale={locale}>
    <div className="popup-root">
      <header className="popup-header">
        <Logo />
        <div className="row" style={{ gap: 6 }}>
          {me && <CoinChip coins={me.wallet.coins} gems={me.wallet.gems} />}
          {me && (
            <button className="icon-btn" title={t('popup.syncNow')} aria-label={t('popup.syncNow')} onClick={() => void sendToBackground({ type: 'SYNC', force: true }).then((r) => (r.ok ? undefined : push(r.error || t('popup.syncFailed'), 'error')))}>
              <PixelGlyph name="refresh" size={15} />
            </button>
          )}
          <button className="icon-btn" title={t('popup.settings')} aria-label={t('popup.settings')} onClick={() => void chrome.runtime.openOptionsPage()}>
            <PixelGlyph name="settings" size={15} />
          </button>
        </div>
      </header>

      {!snap.token || !me ? (
        <div className="card auth-wrap">
          <div>
            <h2 className="popup-title">{t('popup.welcome')}</h2>
            <p className="small muted" style={{ marginTop: 3 }}>
              {t('popup.welcomeSub')}
            </p>
          </div>
          <AuthForm apiBase={prefs.apiBase} compact />
        </div>
      ) : (
        <>
          {snap.lastSyncError && (
            <div className="alert" role="alert">
              <span className="grow">{isSessionMessage(snap.lastSyncError) ? snap.lastSyncError : t('popup.offline', { error: snap.lastSyncError })}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
                {t('popup.retry')}
              </button>
            </div>
          )}

          {snap.pets.length === 0 && (
            <div className="card col center" style={{ alignItems: 'center', padding: '18px 14px' }}>
              <PixelGlyph name="sparkles" size={26} accent="var(--gold)" />
              <h3 className="popup-title">{t('popup.noCompanion')}</h3>
              <p className="small muted">{t('popup.noCompanionSub')}</p>
              <button className="btn" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/adopt' })}>
                {t('popup.adoptFirst')}
              </button>
            </div>
          )}

          {snap.pets.length > 0 && !detail && (
            <div className="card col">
              <div className="skeleton" style={{ height: 130 }} />
              <div className="row" style={{ justifyContent: 'center' }}>
                <span className="spinner" /> <span className="small muted">{t('popup.waking')}</span>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
                {t('popup.retrySync')}
              </button>
            </div>
          )}

          {detail && est && (
            <>
              <div className="card pet-card">
                <div className="pet-stage">
                  <div className="pet-stage-wall" style={{ background: roomCss(detail.habitat?.wallpaper, detail.habitat?.flooring).wall }} />
                  <div className="pet-stage-floor" style={{ background: roomCss(detail.habitat?.wallpaper, detail.habitat?.flooring).floor }} />
                  <RoomAtmosphere night={est.sleeping || isNightHour(new Date(now))} wallpaper={detail.habitat?.wallpaper} now={now} />
                  <div className="pet-stage-name">
                    <span className="pet-name">{est.name}</span>
                    <span className="row" style={{ gap: 4 }}>
                      <span className="chip chip-lav">{stageLabel(est.stage, locale)}</span>
                      <span className="chip">{t('popup.level', { level: est.level })}</span>
                    </span>
                  </div>
                  <div className="pet-stage-mood">
                    <span className="chip">{characterName(est.characterId)}</span>
                  </div>
                  <div className="pet-stage-pet bounce" key={`${est.stage}-${est.characterId}`}>
                    <PetCanvas
                      characterId={est.characterId}
                      stage={est.stage}
                      branchId={est.branch}
                      equipped={detail.pet.equipped || detail.equipped || []}
                      animation={anim}
                      sleeping={est.sleeping}
                      size={112}
                      title={t('popup.petTitle', { name: est.name, character: characterName(est.characterId) })}
                    />
                  </div>
                  {flash && <CareBurst burst={{ id: flash.id, action: flash.action }} />}
                  {flash && flash.gains.length > 0 && <FloatingGains items={flash.gains} />}
                </div>

                <div className="pet-body">
                  {est.stage === 'egg' ? (
                    <div className="egg-box">
                      <p className="small muted">{t('popup.eggSoon')}</p>
                      {(() => {
                        const left = (est.hatchAt || 0) - now;
                        const ready = left <= 0;
                        return (
                          <>
                            <span className="chip chip-gold">{ready ? t('popup.readyToHatch') : t('popup.hatchingIn', { time: formatCountdown(left) })}</span>
                            <button className={`btn btn-sm ${ready ? '' : 'btn-secondary'}`} disabled={!ready || busy} onClick={() => void care('hatch')}>
                              {t('popup.hatchNow')}
                            </button>
                          </>
                        );
                      })()}
                    </div>
                  ) : (
                    <>
                      <div className="row-between">
                        <span className="small bold" style={{ color: 'var(--lav)' }}>
                          {moodText(est, t)}
                        </span>
                        <button className="btn btn-ghost btn-sm" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => void openPanelOnTab('home')}>
                          {t('popup.details')} <ChevronRight size={12} />
                        </button>
                      </div>
                      <div className="stat-grid">
                        <StatBar label={t('popup.stat.hunger')} value={est.stats.hunger} color="#FFB84D" compact />
                        <StatBar label={t('popup.stat.energy')} value={est.stats.energy} color="#FFE066" compact />
                        <StatBar label={t('popup.stat.happiness')} value={est.stats.happiness} color="#FF8FB8" compact />
                        <StatBar label={t('popup.stat.health')} value={est.stats.health} color="#FF7A6B" compact />
                      </div>
                      {warnings.length > 0 && (
                        <div className="row wrap" style={{ gap: 4 }}>
                          {warnings.slice(0, 3).map((w) => (
                            <span key={w.key} className={`chip ${w.severity === 'critical' ? 'chip-danger' : 'chip-gold'}`}>
                              {warningSentence(est.name, w.key, locale)}
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {est.stage !== 'egg' && (
                <>
                  {feedOpen && (
                    <div className="popup-popover" role="presentation" onClick={() => setFeedOpen(false)}>
                      <div className="popup-sheet" onClick={(e) => e.stopPropagation()}>
                        <FoodPicker foods={snap.inventory?.foods || []} characterId={est.characterId} onPick={(food) => void care('feed', { foodId: food.id })} onClose={() => setFeedOpen(false)} />
                      </div>
                    </div>
                  )}
                  <div className="action-dock">
                    <div className="action-dock-title">{t('popup.quickCare')}</div>
                    <div className="action-grid">
                      <button className="action-btn action-btn-primary" aria-pressed={feedOpen} disabled={busy} onClick={() => setFeedOpen((v) => !v)}>
                        <PixelGlyph name="food" size={17} accent="#FFB84D" /> {t('popup.feed')}
                      </button>
                      <button className="action-btn" disabled={busy} onClick={() => void care('water')}>
                        <PixelGlyph name="water" size={17} accent="#7FD8FF" /> {t('popup.water')}
                      </button>
                      <button className="action-btn" disabled={busy} onClick={() => void care('pet')}>
                        <PixelGlyph name="heart" size={17} accent="#FF8FB8" /> {t('popup.pet')}
                      </button>
                      <button className="action-btn" disabled={busy} onClick={() => void care(est.sleeping ? 'wake' : 'sleep')}>
                        <PixelGlyph name={est.sleeping ? 'sun' : 'moon'} size={17} accent="#C9B8FF" /> {est.sleeping ? t('popup.wake') : t('popup.sleep')}
                      </button>
                      <button className="action-btn" onClick={() => void openPanelOnTab('home')}>
                        <PixelGlyph name="star" size={17} accent="#FFE066" /> {t('popup.play')}
                      </button>
                      <button className="action-btn" onClick={() => void openPanelOnTab('chat')}>
                        <PixelGlyph name="chat" size={17} accent="#6FE7C8" /> {t('popup.chat')}
                      </button>
                    </div>
                    {(est.sick || (snap.inventory?.items || []).some((i) => i.id === 'medicine' && i.quantity > 0)) && (
                      <button className={`btn btn-sm btn-block ${est.sick ? '' : 'btn-secondary'}`} disabled={busy} onClick={() => void care('medicine', { itemId: 'medicine' })}>
                        <PixelGlyph name="health" size={15} accent="#FF8FB8" /> {est.sick ? t('popup.giveCareDropsSick') : t('popup.giveCareDrops')}
                      </button>
                    )}
                  </div>
                </>
              )}

              <div className="footer-row">
                <button className="btn" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/dashboard' })}>
                  {t('popup.openFullGame')}
                </button>
                <button className="btn btn-secondary" onClick={() => void openPanelOnTab('home')}>
                  {t('popup.sidePanel')}
                </button>
              </div>
              <div className="row-between popup-footer-row" style={{ gap: 6 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => void openPanelOnTab('alerts')}>
                  <PixelGlyph name="bell" size={14} accent="#FF8FB8" /> {t('popup.alerts')} {unread > 0 ? <span className="chip chip-pink" style={{ padding: '0 6px' }}>{unread}</span> : null}
                </button>
                <span className="tiny faint" title={snap.lastSyncAt ? new Date(snap.lastSyncAt).toLocaleString(locale) : undefined}>
                  {t('popup.synced', { time: timeAgo(snap.lastSyncAt, now, locale) })}
                </span>
              </div>
            </>
          )}

          <div className="row-between popup-signedin-row">
            <span className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {t('popup.signedInAs', { email: me.user.email })}
            </span>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                void sendToBackground({ type: 'LOGOUT' }).then(() => {
                  push(t('popup.signedOut'), 'info');
                });
              }}
            >
              <PixelGlyph name="logout" size={14} /> {t('popup.signOut')}
            </button>
          </div>
        </>
      )}

      <ToastHost toasts={toasts} dismiss={dismiss} />
    </div>
    </I18nProvider>
  );
}

function moodText(pet: { mood?: string; sleeping?: boolean; sick?: boolean; stage: string }, t: TFunction): string {
  if (pet.sleeping) return t('popup.mood.fastAsleep');
  if (pet.sick) return t('popup.mood.notFeelingWell');
  const map: Record<string, string> = {
    egg: 'popup.mood.egg',
    ecstatic: 'popup.mood.ecstatic',
    happy: 'popup.mood.happy',
    content: 'popup.mood.content',
    neutral: 'popup.mood.neutral',
    sad: 'popup.mood.sad',
    hungry: 'popup.mood.hungry',
    thirsty: 'popup.mood.thirsty',
    dirty: 'popup.mood.dirty',
    sleepy: 'popup.mood.sleepy',
    tired: 'popup.mood.tired',
  };
  return t(map[pet.mood || 'neutral'] || 'popup.mood.neutral');
}

function FoodPicker({ foods, characterId, onPick, onClose }: { foods: FoodEntry[]; characterId: string; onPick: (food: FoodEntry) => void; onClose: () => void }) {
  const t = useT();
  const owned = foods.filter((f) => f.quantity > 0);
  const preferred = (() => {
    try {
      return getCharacter(characterId).preferredFoods;
    } catch {
      return [] as string[];
    }
  })();
  owned.sort((a, b) => Number(preferred.includes(b.id)) - Number(preferred.includes(a.id)));
  return (
    <div className="food-picker" role="group" aria-label={t('popup.food.chooseAria')}>
      <div className="row-between" style={{ padding: '0 2px 2px' }}>
        <span className="tiny bold muted">{t('popup.food.chooseSnack')}</span>
        <button className="btn btn-ghost btn-sm" style={{ padding: '0 4px' }} onClick={onClose} aria-label={t('popup.food.closeAria')}>
          ×
        </button>
      </div>
      {owned.length === 0 ? (
        <div className="col" style={{ alignItems: 'center', padding: '6px 4px' }}>
          <span className="small muted">{t('popup.food.empty')}</span>
          <button className="btn btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/shop' })}>
            {t('popup.food.visitShop')}
          </button>
        </div>
      ) : (
        owned.map((f) => (
          <div key={f.id} className="food-row">
            <PixelIcon icon={f.icon} palette={f.palette} size={26} />
            <div className="grow">
              <div className="small bold">
                {f.name} <span className="faint">×{f.quantity}</span>
              </div>
              <div className="tiny muted">
                {t('popup.food.stats', { hunger: Math.round(f.hunger), happiness: Math.round(f.happiness) })}{preferred.includes(f.id) ? t('popup.food.favoriteSuffix') : ''}
              </div>
            </div>
            <button className="btn btn-sm" onClick={() => onPick(f)}>
              {t('popup.food.feed')}
            </button>
          </div>
        ))
      )}
    </div>
  );
}

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<Popup />);
  void rawSet({ popupOpenedAt: Date.now() });
}
