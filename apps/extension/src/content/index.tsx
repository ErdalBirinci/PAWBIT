// PAWBIT floating companion (content script).
// Injected only after the user enables the overlay in settings and grants site
// access. Runs inside a closed shadow root so page CSS can never leak in or out.
// It never reads page text, forms, keystrokes or history — only location.hostname
// is used locally to honour the exclusion list.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { EyeOff } from 'lucide-react';
import { setEngineLocale, type PetAnimation, type StatKey } from '@pawbit/engine';
import { makeT, normalizeLocale } from '../lib/i18n';
import { sendToBackground } from '../lib/messages';
import { estimatePet, petAnimation, pickSnack, warningsFor } from '../lib/estimate';
import { PetCanvas } from '../lib/PetCanvas';
import { PixelGlyph } from '../lib/PixelGlyph';
import { getSnapshot, isSnapshotKey, overlayActive, rawSet, savePrefs, type ExtSnapshot, type Prefs } from '../lib/storage';
import type { ActionResponse } from '../lib/types';

declare global {
  interface Window {
    __pawbitCompanionInjected?: boolean;
  }
}

const SIZES = { small: 72, medium: 96, large: 132 } as const;

const OVERLAY_CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.wrap { position: fixed; z-index: 2147483000; font-family: 'Nunito', 'Segoe UI', system-ui, sans-serif; color: #f7f2ff; pointer-events: none; user-select: none; -webkit-user-select: none; }
.pet-btn { position: relative; pointer-events: auto; border: 0; background: transparent; padding: 0; cursor: grab; touch-action: none; display: block; filter: drop-shadow(0 8px 10px rgba(8, 4, 24, 0.35)); }
.pet-btn:active { cursor: grabbing; }
.pet-btn:focus-visible { outline: 2px solid #FFD166; outline-offset: 4px; border-radius: 16px; }
.bob { animation: pawbit-bob var(--bob, 3s) ease-in-out infinite; will-change: transform; }
.walk { animation: pawbit-walk var(--walk, 7s) ease-in-out infinite alternate; }
.wrap { --drift: 5px; }
.paused .bob, .paused .walk { animation-play-state: paused; }
@keyframes pawbit-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
@keyframes pawbit-walk { 0% { transform: translateX(calc(var(--drift, 5px) * -1)); } 100% { transform: translateX(var(--drift, 5px)); } }
.bubble { pointer-events: auto; position: absolute; bottom: calc(100% + 8px); right: 0; max-width: 230px; min-width: 120px; background: #231c52; border: 2px solid rgba(255,255,255,.3); border-radius: 10px; padding: 8px 11px; font-size: 12.5px; font-weight: 700; line-height: 1.4; color: #f7f2ff; box-shadow: 3px 3px 0 #080614; animation: pawbit-pop .2s ease both; }
.bubble::after { content: ''; position: absolute; top: 100%; right: 18px; border: 6px solid transparent; border-top-color: #231c52; }
@keyframes pawbit-pop { from { opacity: 0; transform: translateY(4px) scale(.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
.menu { pointer-events: auto; position: absolute; bottom: calc(100% + 8px); right: 0; width: 186px; background: #1f1848; border: 2px solid rgba(255,255,255,.3); border-radius: 10px; padding: 6px; box-shadow: 4px 4px 0 #080614; display: flex; flex-direction: column; gap: 3px; animation: pawbit-pop .16s ease both; }
.menu-title { font-size: 10.5px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; color: #b7abd9; padding: 3px 6px 2px; }
.menu button { display: flex; align-items: center; gap: 7px; width: 100%; border: 0; background: transparent; color: #f7f2ff; font: inherit; font-size: 12px; font-weight: 800; padding: 6px 7px; border-radius: 9px; cursor: pointer; text-align: left; }
.menu button:hover { background: rgba(255,255,255,.09); }
.menu button:focus-visible { outline: 2px solid #FFD166; }
.menu button.danger { color: #ff9aa5; }
.pet-tag { position: absolute; left: 50%; transform: translateX(-50%); bottom: -2px; font-size: 10px; font-weight: 800; color: #fff; background: rgba(18,14,43,.82); border: 1.5px solid rgba(255,255,255,.24); padding: 1px 7px; border-radius: 6px; white-space: nowrap; pointer-events: none; opacity: 0; transition: opacity .2s ease; }
.wrap:hover .pet-tag, .wrap.open .pet-tag { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .bob, .walk, .bubble, .menu { animation: none !important; } }
`;

const NUDGE_KEYS: Record<string, string> = {
  hunger: 'content.nudge.hunger',
  thirst: 'content.nudge.thirst',
  happiness: 'content.nudge.happiness',
  energy: 'content.nudge.energy',
  hygiene: 'content.nudge.hygiene',
  health: 'content.nudge.health',
};

function Overlay() {
  const [snap, setSnap] = useState<ExtSnapshot | null>(null);
  const [pos, setPos] = useState<{ right: number; bottom: number } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [anim, setAnim] = useState<PetAnimation | null>(null);
  const [paused, setPaused] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const bubbleTimer = useRef<number | null>(null);
  const animTimer = useRef<number | null>(null);
  const lastActivity = useRef(Date.now());
  const nudged = useRef(false);
  const lastFriendly = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; right: number; bottom: number; moved: boolean } | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Load snapshot and follow storage changes (token, prefs, active pet, inventory...).
  useEffect(() => {
    let alive = true;
    getSnapshot().then((s) => alive && setSnap(s));
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local') return;
      if (Object.keys(changes).some(isSnapshotKey)) {
        getSnapshot().then((s) => alive && setSnap(s));
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => {
      alive = false;
      chrome.storage.onChanged.removeListener(listener);
    };
  }, []);

  // Follow the saved position, and snap back to the default corner when it is reset.
  // Depend on the values so an unrelated storage update cannot interrupt a drag.
  const savedRight = snap?.prefs.position?.right ?? null;
  const savedBottom = snap?.prefs.position?.bottom ?? null;
  useEffect(() => {
    setPos(savedRight === null || savedBottom === null ? null : { right: savedRight, bottom: savedBottom });
  }, [savedRight, savedBottom]);

  const host = location.hostname;
  const active = !!snap && overlayActive(snap, host);
  const prefs: Prefs | null = snap?.prefs || null;
  const locale = normalizeLocale(prefs?.locale);
  setEngineLocale(locale);
  const t = useMemo(() => makeT(locale), [locale]);

  useEffect(() => {
    setEngineLocale(locale);
  }, [locale]);

  const size = prefs ? SIZES[prefs.size] : 96;

  const detail = snap?.activePet || null;
  const est = useMemo(() => (active && detail ? estimatePet(detail.pet, snap?.me?.profile?.timezone) : null), [active, detail, snap?.me?.profile?.timezone, Math.floor(nowTick / 20000)]);
  const baseAnim = petAnimation(est);
  const shownAnim: PetAnimation = anim || baseAnim;

  const showBubble = useCallback((text: string, ms = 4200) => {
    setBubble(text);
    if (bubbleTimer.current) window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubble(null), ms);
  }, []);

  const flashAnim = useCallback((next: PetAnimation, ms = 2000) => {
    setAnim(next);
    if (animTimer.current) window.clearTimeout(animTimer.current);
    animTimer.current = window.setTimeout(() => setAnim(null), ms);
  }, []);

  // Ticking estimate + gentle idle nudges (only from real pet stats).
  useEffect(() => {
    if (!active) return;
    const tick = window.setInterval(() => setNowTick(Date.now()), 10_000);
    const onActivity = () => {
      lastActivity.current = Date.now();
      nudged.current = false;
    };
    const events: (keyof WindowEventMap)[] = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel'];
    for (const ev of events) window.addEventListener(ev, onActivity, { passive: true, capture: true });
    return () => {
      window.clearInterval(tick);
      for (const ev of events) window.removeEventListener(ev, onActivity, { capture: true });
    };
  }, [active]);

  useEffect(() => {
    if (!active || !prefs?.pageAware || !detail || !est || menuOpen || bubble) return;
    if (est.stage === 'egg' || est.sleeping) return;
    const idleFor = Date.now() - lastActivity.current;
    if (idleFor < 60_000 || nudged.current) return;
    const warnings = warningsFor(est);
    if (warnings.length > 0) {
      const top = warnings[0];
      const line = t(NUDGE_KEYS[top.key as StatKey] || 'content.nudge.default');
      nudged.current = true;
      showBubble(`${est.name}: ${line}`, 5200);
    } else if (Date.now() - lastFriendly.current > 15 * 60_000) {
      nudged.current = true;
      lastFriendly.current = Date.now();
      showBubble(t('content.nudge.companion', { name: est.name }), 3600);
    }
  }, [active, prefs?.pageAware, detail, est, menuOpen, bubble, nowTick, showBubble, t]);

  // Pause animations when the tab is hidden.
  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Move focus to the first action so keyboard users can Tab through the menu.
  useEffect(() => {
    if (!menuOpen) return;
    menuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [menuOpen]);

  // Close the menu on outside clicks inside the page.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      // The closed shadow root retargets page-level events to its host element.
      const root = wrapRef.current?.getRootNode();
      if (root instanceof ShadowRoot && e.composedPath().includes(root.host)) return;
      setMenuOpen(false);
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [menuOpen]);

  const act = useCallback(
    async (action: string, extra: { foodId?: string; itemId?: string } = {}) => {
      if (busy) return;
      setBusy(true);
      setMenuOpen(false);
      const res = await sendToBackground<ActionResponse>({ type: 'CARE_ACTION', action, ...extra });
      setBusy(false);
      if (!res.ok || !res.data) {
        showBubble(res.error || t('content.error.server'), 4200);
        return;
      }
      const data = res.data;
      showBubble(data.message || (data.ok ? t('content.fallback.ok') : t('content.fallback.later')), 3600);
      if (data.ok) {
        if (action === 'feed') flashAnim('eat', 1800);
        else if (action === 'pet' || action === 'hug') flashAnim('love', 2200);
        else if (action === 'water') flashAnim('happy', 1600);
        else flashAnim('happy', 1800);
      }
    },
    [busy, flashAnim, showBubble, t],
  );

  // ── Dragging ────────────────────────────────────────────────────────
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const current = pos || { right: 20, bottom: 20 };
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, right: current.right, bottom: current.bottom, moved: false };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    const maxRight = Math.max(8, window.innerWidth - size - 8);
    const maxBottom = Math.max(8, window.innerHeight - size - 8);
    setPos({
      right: Math.min(maxRight, Math.max(8, d.right - dx)),
      bottom: Math.min(maxBottom, Math.max(8, d.bottom - dy)),
    });
  };
  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (d.moved) {
      setPos((p) => {
        if (p) void savePrefs({ position: p });
        return p;
      });
    } else {
      setMenuOpen((v) => !v);
    }
  };

  if (!snap || !prefs || !active || !detail || !est) return null;

  const currentPos = pos || { right: 20, bottom: 20 };
  const speed = prefs.animRate === 'calm' ? { bob: '4.6s', walk: '11s', drift: 4 } : prefs.animRate === 'lively' ? { bob: '1.7s', walk: '4s', drift: 14 } : { bob: '3s', walk: '7s', drift: 7 };
  const snack = pickSnack(snap.inventory?.foods, est.characterId);
  const hideOnSite = async () => {
    setMenuOpen(false);
    await savePrefs({ excludedSites: [...prefs.excludedSites, location.hostname.toLowerCase()] });
  };

  return (
    <div
      ref={wrapRef}
      lang={locale}
      className={`wrap ${paused ? 'paused' : ''} ${menuOpen ? 'open' : ''}`}
      style={{ right: currentPos.right, bottom: currentPos.bottom, opacity: prefs.opacity }}
      data-pawbit="companion"
    >
      {menuOpen && (
        <div ref={menuRef} className="menu" role="menu" aria-label={t('content.menu.actions', { name: est.name })}>
          <div className="menu-title">{est.name}</div>
          <button type="button" role="menuitem" disabled={busy} onClick={() => void act('feed', snack ? { foodId: snack.id } : {})} title={snack ? t('content.menu.feed', { snack: snack.name }) : t('content.menu.noSnacks')}>
            <PixelGlyph name="food" size={15} accent="#FFB84D" /> {snack ? t('content.menu.feed', { snack: snack.name.split(' ').slice(-1)[0] }) : t('content.menu.feedSnack')}
          </button>
          <button type="button" role="menuitem" disabled={busy} onClick={() => void act('pet')}>
            <PixelGlyph name="heart" size={15} accent="#FF8FB8" /> {t('content.menu.pet')}
          </button>
          <button type="button" role="menuitem" disabled={busy} onClick={() => void act('water')}>
            <PixelGlyph name="water" size={15} accent="#7FD8FF" /> {t('content.menu.water')}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              void rawSet({ panelTab: 'home' }).then(() => sendToBackground({ type: 'OPEN_SIDE_PANEL' }));
            }}
          >
            <PixelGlyph name="external" size={15} accent="#C9B8FF" /> {t('content.menu.openSidePanel')}
          </button>
          <button type="button" role="menuitem" className="danger" onClick={() => void hideOnSite()}>
            <EyeOff size={13} /> {t('content.menu.hideOnSite')}
          </button>
        </div>
      )}
      {!menuOpen && bubble && (
        <div className="bubble" role="status" aria-live="polite">
          {bubble}
        </div>
      )}
      <button
        type="button"
        className="pet-btn"
        aria-label={t('content.petAria', { name: est.name, characterId: est.characterId })}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onClick={(e) => {
          // Keyboard activation (Enter/Space) fires a click with detail 0; pointer clicks are handled in onPointerUp.
          if (e.detail === 0) setMenuOpen((v) => !v);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          setMenuOpen((v) => !v);
        }}
      >
        <div className="bob" style={{ ['--bob' as any]: speed.bob }}>
          <div className="walk" style={{ ['--walk' as any]: speed.walk, ['--drift' as any]: `${speed.drift}px` }}>
            <PetCanvas
              characterId={est.characterId}
              stage={est.stage}
              branchId={est.branch}
              equipped={detail.pet.equipped || detail.equipped || []}
              animation={shownAnim}
              sleeping={est.sleeping}
              size={size}
              title={est.name}
            />
          </div>
        </div>
        <span className="pet-tag">{est.name}</span>
      </button>
    </div>
  );
}

function boot() {
  if (window.__pawbitCompanionInjected) return;
  window.__pawbitCompanionInjected = true;

  // Built-in safety guards: never run on the Web Store or non-web schemes.
  if (!/^https?:$/.test(location.protocol)) return;
  if (location.hostname === 'chromewebstore.google.com') return;
  if (location.hostname === 'chrome.google.com' && location.pathname.startsWith('/webstore')) return;

  const mount = async () => {
    // The overlay renders nothing until a token, an active pet, an enabled overlay
    // and a non-excluded hostname are all present (it follows chrome.storage live).
    const host = document.createElement('div');
    host.id = 'pawbit-companion-host';
    host.style.cssText = 'all: initial; position: fixed; inset: 0; pointer-events: none; z-index: 2147483000;';
    const shadow = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = OVERLAY_CSS;
    shadow.appendChild(style);
    const mountNode = document.createElement('div');
    shadow.appendChild(mountNode);
    document.documentElement.appendChild(host);

    const root = createRoot(mountNode);
    root.render(<Overlay />);

    // When Chrome disables or reloads the extension, the page keeps the old overlay.
    // The old content script can still run, so remove the overlay when its context is gone.
    const cleanup = window.setInterval(() => {
      let alive = false;
      try {
        alive = Boolean(chrome.runtime?.id);
      } catch {
        alive = false;
      }
      if (alive) return;
      window.clearInterval(cleanup);
      root.unmount();
      host.remove();
    }, 500);
  };

  if (document.documentElement) {
    void mount();
  } else {
    document.addEventListener('DOMContentLoaded', () => void mount(), { once: true });
  }
}

boot();
