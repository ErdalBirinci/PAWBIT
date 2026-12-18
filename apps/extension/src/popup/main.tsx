import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { getCharacter, type PetAnimation } from '@pawbit/engine';
import { ChevronRight } from 'lucide-react';
import { AuthForm } from '../lib/AuthForm';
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
        push(res.error || 'Could not reach the server. Try again.', 'error');
        return;
      }
      const data = res.data;
      if (!data.ok) {
        push(data.message || 'Not right now.', 'info');
        return;
      }
      const gains: { id: number; text: string }[] = [];
      if (data.xpGained) gains.push({ id: flashId.current++, text: `+${data.xpGained} XP` });
      if (data.coinsGained) gains.push({ id: flashId.current++, text: `+${data.coinsGained} coins` });
      setFlash({ id: Date.now(), action, anim: careAnimation(action), gains, until: Date.now() + 2200 });
      push(data.message, 'success');
      for (const a of data.achievements || []) push(`${a.name} unlocked (+${a.coins} coins)`, 'achievement', 'Achievement');
      if (data.evolvedTo) push(`${data.pet.name} evolved into ${stageLabel(data.evolvedTo)}!`, 'achievement', 'Evolution');
    },
    [busy, push],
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
      <div className="popup-root">
        <div className="popup-header">
          <Logo />
        </div>
        <div className="skeleton" style={{ height: 150 }} />
        <div className="skeleton" style={{ height: 64 }} />
        <ToastHost toasts={toasts} dismiss={dismiss} />
      </div>
    );
  }

  const prefs = snap.prefs;

  return (
    <div className="popup-root">
      <header className="popup-header">
        <Logo />
        <div className="row" style={{ gap: 6 }}>
          {me && <CoinChip coins={me.wallet.coins} gems={me.wallet.gems} />}
          {me && (
            <button className="icon-btn" title="Sync now" aria-label="Sync now" onClick={() => void sendToBackground({ type: 'SYNC', force: true }).then((r) => (r.ok ? undefined : push(r.error || 'Sync failed', 'error')))}>
              <PixelGlyph name="refresh" size={15} />
            </button>
          )}
          <button className="icon-btn" title="Extension settings" aria-label="Extension settings" onClick={() => void chrome.runtime.openOptionsPage()}>
            <PixelGlyph name="settings" size={15} />
          </button>
        </div>
      </header>

      {!snap.token || !me ? (
        <div className="card auth-wrap">
          <div>
            <h2 className="popup-title">Welcome to PAWBIT</h2>
            <p className="small muted" style={{ marginTop: 3 }}>
              A little friend. A whole new world. Sign in to meet your companion in the browser.
            </p>
          </div>
          <AuthForm apiBase={prefs.apiBase} compact />
        </div>
      ) : (
        <>
          {snap.lastSyncError && (
            <div className="alert" role="alert">
              <span className="grow">{snap.lastSyncError.startsWith('Your session') ? snap.lastSyncError : `Offline — showing last synced state. ${snap.lastSyncError}`}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
                Retry
              </button>
            </div>
          )}

          {snap.pets.length === 0 && (
            <div className="card col center" style={{ alignItems: 'center', padding: '18px 14px' }}>
              <PixelGlyph name="sparkles" size={26} accent="var(--gold)" />
              <h3 className="popup-title">No companion yet</h3>
              <p className="small muted">Your first companion is free. Pick one of twelve friends on the PAWBIT website and bring them here.</p>
              <button className="btn" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/adopt' })}>
                Adopt your first pet
              </button>
            </div>
          )}

          {snap.pets.length > 0 && !detail && (
            <div className="card col">
              <div className="skeleton" style={{ height: 130 }} />
              <div className="row" style={{ justifyContent: 'center' }}>
                <span className="spinner" /> <span className="small muted">Waking your companion…</span>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true })}>
                Retry sync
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
                      <span className="chip chip-lav">{stageLabel(est.stage)}</span>
                      <span className="chip">Lv {est.level}</span>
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
                      size={136}
                      title={`${est.name}, your ${characterName(est.characterId)} companion`}
                    />
                  </div>
                  {flash && <CareBurst burst={{ id: flash.id, action: flash.action }} />}
                  {flash && flash.gains.length > 0 && <FloatingGains items={flash.gains} />}
                </div>

                <div className="pet-body">
                  {est.stage === 'egg' ? (
                    <div className="egg-box">
                      <p className="small muted">Your egg is getting cosy and will hatch very soon.</p>
                      {(() => {
                        const left = (est.hatchAt || 0) - now;
                        const ready = left <= 0;
                        return (
                          <>
                            <span className="chip chip-gold">{ready ? 'Ready to hatch!' : `Hatching in ${formatCountdown(left)}`}</span>
                            <button className={`btn btn-sm ${ready ? '' : 'btn-secondary'}`} disabled={!ready || busy} onClick={() => void care('hatch')}>
                              Hatch now
                            </button>
                          </>
                        );
                      })()}
                    </div>
                  ) : (
                    <>
                      <div className="row-between">
                        <span className="small bold" style={{ color: 'var(--lav)' }}>
                          {moodText(est)}
                        </span>
                        <button className="btn btn-ghost btn-sm" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => void openPanelOnTab('home')}>
                          Details <ChevronRight size={12} />
                        </button>
                      </div>
                      <div className="stat-grid">
                        <StatBar label="Hunger" value={est.stats.hunger} color="#FFB84D" compact />
                        <StatBar label="Energy" value={est.stats.energy} color="#FFE066" compact />
                        <StatBar label="Happiness" value={est.stats.happiness} color="#FF8FB8" compact />
                        <StatBar label="Health" value={est.stats.health} color="#FF7A6B" compact />
                      </div>
                      {warnings.length > 0 && (
                        <div className="row wrap" style={{ gap: 4 }}>
                          {warnings.slice(0, 3).map((w) => (
                            <span key={w.key} className={`chip ${w.severity === 'critical' ? 'chip-danger' : 'chip-gold'}`}>
                              {warningSentence(est.name, w.key)}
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
                  {feedOpen && <FoodPicker foods={snap.inventory?.foods || []} characterId={est.characterId} onPick={(food) => void care('feed', { foodId: food.id })} onClose={() => setFeedOpen(false)} />}
                  <div className="action-dock">
                    <div className="action-dock-title">Quick care</div>
                    <div className="action-grid">
                      <button className="action-btn action-btn-primary" aria-pressed={feedOpen} disabled={busy} onClick={() => setFeedOpen((v) => !v)}>
                        <PixelGlyph name="food" size={17} accent="#FFB84D" /> Feed
                      </button>
                      <button className="action-btn" disabled={busy} onClick={() => void care('water')}>
                        <PixelGlyph name="water" size={17} accent="#7FD8FF" /> Water
                      </button>
                      <button className="action-btn" disabled={busy} onClick={() => void care('pet')}>
                        <PixelGlyph name="heart" size={17} accent="#FF8FB8" /> Pet
                      </button>
                      <button className="action-btn" disabled={busy} onClick={() => void care(est.sleeping ? 'wake' : 'sleep')}>
                        <PixelGlyph name={est.sleeping ? 'sun' : 'moon'} size={17} accent="#C9B8FF" /> {est.sleeping ? 'Wake' : 'Sleep'}
                      </button>
                      <button className="action-btn" onClick={() => void openPanelOnTab('home')}>
                        <PixelGlyph name="star" size={17} accent="#FFE066" /> Play
                      </button>
                      <button className="action-btn" onClick={() => void openPanelOnTab('chat')}>
                        <PixelGlyph name="chat" size={17} accent="#6FE7C8" /> Chat
                      </button>
                    </div>
                    {(est.sick || (snap.inventory?.items || []).some((i) => i.id === 'medicine' && i.quantity > 0)) && (
                      <button className={`btn btn-sm btn-block ${est.sick ? '' : 'btn-secondary'}`} disabled={busy} onClick={() => void care('medicine', { itemId: 'medicine' })}>
                        <PixelGlyph name="health" size={15} accent="#FF8FB8" /> Give Care Drops {est.sick ? '(sick)' : ''}
                      </button>
                    )}
                  </div>
                </>
              )}

              <div className="footer-row">
                <button className="btn" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/dashboard' })}>
                  Open Full Game
                </button>
                <button className="btn btn-secondary" onClick={() => void openPanelOnTab('home')}>
                  Side Panel
                </button>
              </div>
              <div className="row-between" style={{ gap: 6 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => void openPanelOnTab('alerts')}>
                  <PixelGlyph name="bell" size={14} accent="#FF8FB8" /> Alerts {unread > 0 ? <span className="chip chip-pink" style={{ padding: '0 6px' }}>{unread}</span> : null}
                </button>
                <span className="tiny faint" title={snap.lastSyncAt ? new Date(snap.lastSyncAt).toLocaleString() : undefined}>
                  Synced {timeAgo(snap.lastSyncAt, now)}
                </span>
              </div>
            </>
          )}

          <div className="row-between" style={{ borderTop: '1px solid var(--border)', paddingTop: 8 }}>
            <span className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Signed in as {me.user.email}
            </span>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                void sendToBackground({ type: 'LOGOUT' }).then(() => {
                  push('Signed out. See you soon!', 'info');
                });
              }}
            >
              <PixelGlyph name="logout" size={14} /> Sign out
            </button>
          </div>
        </>
      )}

      <ToastHost toasts={toasts} dismiss={dismiss} />
    </div>
  );
}

function moodText(pet: { mood?: string; sleeping?: boolean; sick?: boolean; stage: string }): string {
  if (pet.sleeping) return 'Fast asleep';
  if (pet.sick) return 'Not feeling well';
  const map: Record<string, string> = {
    egg: 'Cozy in the egg',
    ecstatic: 'Over the moon',
    happy: 'Happy to see you',
    content: 'Content',
    neutral: 'Doing okay',
    sad: 'A little down',
    hungry: 'Getting hungry',
    thirsty: 'Thirsty',
    dirty: 'Needs a bath',
    sleepy: 'Sleepy',
    tired: 'Tired',
  };
  return map[pet.mood || 'neutral'] || 'Doing okay';
}

function FoodPicker({ foods, characterId, onPick, onClose }: { foods: FoodEntry[]; characterId: string; onPick: (food: FoodEntry) => void; onClose: () => void }) {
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
    <div className="food-picker" role="group" aria-label="Choose a food">
      <div className="row-between" style={{ padding: '0 2px 2px' }}>
        <span className="tiny bold muted">Choose a snack from your bag</span>
        <button className="btn btn-ghost btn-sm" style={{ padding: '0 4px' }} onClick={onClose} aria-label="Close food picker">
          ×
        </button>
      </div>
      {owned.length === 0 ? (
        <div className="col" style={{ alignItems: 'center', padding: '6px 4px' }}>
          <span className="small muted">Your food bag is empty.</span>
          <button className="btn btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/shop' })}>
            Visit the food shop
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
                +{Math.round(f.hunger)} hunger · +{Math.round(f.happiness)} joy{preferred.includes(f.id) ? ' · favorite' : ''}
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

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<Popup />);
  void rawSet({ popupOpenedAt: Date.now() });
}
