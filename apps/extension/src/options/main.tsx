import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ExternalLink, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { setEngineLocale } from '@pawbit/engine';
import { LOCALES, makeT, type Locale } from '../lib/i18n';
import { sendToBackground } from '../lib/messages';
import { normalizeBase, savePrefs, type AnimRate, type NotifPrefs, type OverlaySize } from '../lib/storage';
import { Logo, Spinner, ToastHost, Toggle, useToasts } from '../lib/ui';
import { useExtensionState } from '../lib/useExtensionState';
import './options.css';

const ALL_SITES = ['http://*/*', 'https://*/*'];

function Options() {
  const snap = useExtensionState();
  const { toasts, push, dismiss } = useToasts();
  const [localeState, setLocaleState] = useState<Locale | null>(null);
  const [apiBase, setApiBase] = useState('');
  const [appBase, setAppBase] = useState('');
  const [excludedText, setExcludedText] = useState('');
  const [savingConn, setSavingConn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [siteAccess, setSiteAccess] = useState<boolean | null>(null);
  const [granting, setGranting] = useState(false);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!snap || initialized) return;
    setApiBase(snap.prefs.apiBase);
    setAppBase(snap.prefs.appBase);
    setExcludedText(snap.prefs.excludedSites.join('\n'));
    setInitialized(true);
  }, [snap, initialized]);

  const refreshPermission = async () => {
    try {
      setSiteAccess(await chrome.permissions.contains({ origins: ALL_SITES }));
    } catch {
      setSiteAccess(false);
    }
  };

  useEffect(() => {
    void refreshPermission();
    const onChange = () => void refreshPermission();
    try {
      chrome.permissions.onAdded.addListener(onChange);
      chrome.permissions.onRemoved.addListener(onChange);
    } catch {
      /* ignore */
    }
    return () => {
      try {
        chrome.permissions.onRemoved.removeListener(onChange);
        chrome.permissions.onAdded.removeListener(onChange);
      } catch {
        /* ignore */
      }
    };
  }, []);

  const prefs = snap?.prefs;
  const notif: NotifPrefs = useMemo(() => prefs?.notif || { reminders: true, achievements: true, events: true, social: true, browserGreeting: true }, [prefs?.notif]);
  const locale: Locale = localeState ?? prefs?.locale ?? 'en';
  setEngineLocale(locale);
  const t = makeT(locale);

  useEffect(() => {
    document.documentElement.lang = locale;
    setEngineLocale(locale);
  }, [locale]);

  useEffect(() => {
    if (snap?.prefs.locale) setLocaleState(snap.prefs.locale);
  }, [snap?.prefs.locale]);

  if (!snap || !prefs) {
    return (
      <div className="options-root">
        <div className="options-head">
          <Logo />
        </div>
        <div className="opt-card row" style={{ justifyContent: 'center' }}>
          <Spinner /> <span className="muted small">{t('options.loading')}</span>
        </div>
      </div>
    );
  }

  const saveConnection = async () => {
    const api = normalizeBase(apiBase);
    const app = normalizeBase(appBase);
    if (!api) return push(t('options.connection.errServer'), 'error');
    if (!app) return push(t('options.connection.errWebsite'), 'error');
    setSavingConn(true);
    try {
      const origin = new URL(api).origin;
      const builtIn = origin === 'http://localhost:8787' || origin === 'http://127.0.0.1:8787';
      const changed = api !== prefs.apiBase;
      if (changed && !builtIn) {
        try {
          const granted = await chrome.permissions.request({ origins: [`${origin}/*`] });
          if (!granted) {
            push(t('options.connection.errAccess'), 'error');
            return;
          }
        } catch {
          /* origin not declared as optional; rely on server CORS */
        }
      }
      await savePrefs({ apiBase: api, appBase: app });
      push(t('options.connection.saved'), 'success');
      if (changed) await sendToBackground({ type: 'SYNC', force: true });
    } finally {
      setSavingConn(false);
    }
  };

  const setOverlayEnabled = async (next: boolean) => {
    if (next) {
      setGranting(true);
      try {
        const already = await chrome.permissions.contains({ origins: ALL_SITES });
        const granted = already || (await chrome.permissions.request({ origins: ALL_SITES }));
        if (!granted) {
          push(t('options.overlay.errDenied'), 'error');
          setGranting(false);
          return;
        }
      } catch (err) {
        push(err instanceof Error ? err.message : t('options.overlay.errRequest'), 'error');
        setGranting(false);
        return;
      }
      setGranting(false);
      setSiteAccess(true);
    }
    await savePrefs({ overlayEnabled: next });
    await sendToBackground({ type: 'REFRESH_OVERLAY' });
    push(next ? t('options.overlay.enabled') : t('options.overlay.disabled'), next ? 'success' : 'info');
  };

  const saveExclusions = async () => {
    const list = excludedText
      .split('\n')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s && !s.startsWith('#') && /^[a-z0-9.*-]+$/.test(s));
    await savePrefs({ excludedSites: list });
    setExcludedText(list.join('\n'));
    await sendToBackground({ type: 'REFRESH_OVERLAY' });
    push(list.length === 1 ? t('options.overlay.savedOne') : t('options.overlay.savedOther', { count: list.length }), 'success');
  };

  const patchPrefs = async (patch: Parameters<typeof savePrefs>[0], message?: string) => {
    await savePrefs(patch);
    await sendToBackground({ type: 'REFRESH_OVERLAY' });
    if (message) push(message, 'success');
  };

  const setNotif = async (key: keyof NotifPrefs, value: boolean) => {
    await savePrefs({ notif: { ...notif, [key]: value } });
  };

  const signOut = async () => {
    if (!window.confirm(t('options.account.signOutConfirm'))) return;
    setSigningOut(true);
    const res = await sendToBackground({ type: 'LOGOUT' });
    setSigningOut(false);
    push(res.ok ? t('options.account.signedOut') : res.error || t('options.account.signOutFailed'), res.ok ? 'success' : 'error');
  };

  const changeLocale = async (next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
    await savePrefs({ locale: next });
    push(makeT(next)('options.language.saved'), 'success');
  };

  const me = snap.me;

  return (
    <div className="options-root">
      <div className="options-head">
        <div>
          <Logo />
          <h1 className="options-title" style={{ marginTop: 8 }}>
            {t('options.title')}
          </h1>
          <p className="small muted">{t('options.subtitle')}</p>
        </div>
        <span className="chip chip-lav">v1.0.0</span>
      </div>

      <div className="opt-card">
        <h2>{t('options.language.title')}</h2>
        <p>{t('options.language.desc')}</p>
        <div>
          <label className="label" htmlFor="opt-locale">
            {t('options.language.label')}
          </label>
          <select id="opt-locale" className="select" value={locale} onChange={(e) => void changeLocale(e.target.value as Locale)}>
            {LOCALES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="opt-card">
        <h2>{t('options.account.title')}</h2>
        {snap.token && me ? (
          <>
            <p>
              {t('options.account.signedInAs')} <span className="bold" style={{ color: 'var(--text)' }}>{me.user.email}</span> · {me.tier === 'premium' ? t('options.account.planPremium') : t('options.account.planFree')} · {t('options.account.wallet', { coins: me.wallet.coins, gems: me.wallet.gems })}
            </p>
            <div className="row wrap" style={{ gap: 6 }}>
              <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/dashboard' })}>
                <ExternalLink size={12} /> {t('options.account.open')}
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true }).then((r) => push(r.ok ? t('options.account.synced') : r.error || t('options.account.syncFailed'), r.ok ? 'success' : 'error'))}>
                <RefreshCw size={12} /> {t('options.account.syncNow')}
              </button>
              <button className="btn btn-danger btn-sm" disabled={signingOut} onClick={() => void signOut()}>
                {signingOut ? <Spinner /> : <LogOut size={12} />} {t('options.account.signOut')}
              </button>
            </div>
          </>
        ) : (
          <p>{t('options.account.notSignedIn')}</p>
        )}
      </div>

      <div className="opt-card">
        <h2>{t('options.connection.title')}</h2>
        <p>{t('options.connection.desc')}</p>
        <div className="opt-row">
          <div>
            <label className="label" htmlFor="opt-api">
              {t('options.connection.serverUrl')}
            </label>
            <input id="opt-api" className="input" type="url" value={apiBase} onChange={(e) => setApiBase(e.target.value)} spellCheck={false} placeholder="http://localhost:8787" />
          </div>
          <div>
            <label className="label" htmlFor="opt-app">
              {t('options.connection.websiteUrl')}
            </label>
            <input id="opt-app" className="input" type="url" value={appBase} onChange={(e) => setAppBase(e.target.value)} spellCheck={false} placeholder="http://localhost:5173" />
          </div>
        </div>
        <div className="row">
          <button className="btn btn-sm" disabled={savingConn} onClick={() => void saveConnection()}>
            {savingConn ? <Spinner /> : null} {t('options.connection.save')}
          </button>
          <span className="tiny faint">{t('options.connection.tokenNote')}</span>
        </div>
      </div>

      <div className="opt-card">
        <div className="row-between">
          <h2>{t('options.overlay.title')}</h2>
          <Toggle checked={prefs.overlayEnabled} onChange={(v) => void setOverlayEnabled(v)} label={t('options.overlay.toggle')} />
        </div>
        <p>{t('options.overlay.desc')}</p>
        <div className="row wrap" style={{ gap: 6 }}>
          <span className={`chip ${siteAccess ? 'chip-mint' : ''}`}>
            <ShieldCheck size={11} /> {t('options.overlay.siteAccess', { status: granting ? t('options.overlay.statusAsking') : siteAccess ? t('options.overlay.statusGranted') : t('options.overlay.statusNotGranted') })}
          </span>
          <span className="chip chip-lav">{snap.activePet ? t('options.overlay.companion', { name: snap.activePet.pet.name }) : t('options.overlay.noCompanion')}</span>
          <span className="chip">{prefs.overlayEnabled && snap.token && snap.activePet ? (siteAccess ? t('options.overlay.willShow') : t('options.overlay.waitingAccess')) : t('options.overlay.statusOff')}</span>
        </div>
        {snap.activePet && (
          <p className="tiny faint">{t('options.overlay.usageNote')}</p>
        )}

        <div>
          <label className="label" htmlFor="opt-excluded">
            {t('options.overlay.excludedLabel')}
          </label>
          <textarea id="opt-excluded" className="textarea" value={excludedText} onChange={(e) => setExcludedText(e.target.value)} placeholder={t('options.overlay.excludedPlaceholder')} spellCheck={false} />
          <div className="row" style={{ marginTop: 6 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => void saveExclusions()}>
              {t('options.overlay.saveExcluded')}
            </button>
            <span className="tiny faint">{t('options.overlay.excludedNote')}</span>
          </div>
        </div>

        <div className="opt-row">
          <div>
            <label className="label" htmlFor="opt-size">
              {t('options.overlay.size')}
            </label>
            <select id="opt-size" className="select" value={prefs.size} onChange={(e) => void patchPrefs({ size: e.target.value as OverlaySize })}>
              <option value="small">{t('options.overlay.sizeSmall')}</option>
              <option value="medium">{t('options.overlay.sizeMedium')}</option>
              <option value="large">{t('options.overlay.sizeLarge')}</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="opt-anim">
              {t('options.overlay.anim')}
            </label>
            <select id="opt-anim" className="select" value={prefs.animRate} onChange={(e) => void patchPrefs({ animRate: e.target.value as AnimRate })}>
              <option value="calm">{t('options.overlay.animCalm')}</option>
              <option value="normal">{t('options.overlay.animNormal')}</option>
              <option value="lively">{t('options.overlay.animLively')}</option>
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="opt-opacity">
            {t('options.overlay.opacity', { percent: Math.round(prefs.opacity * 100) })}
          </label>
          <div className="range-row">
            <input
              id="opt-opacity"
              type="range"
              min={0.3}
              max={1}
              step={0.05}
              value={prefs.opacity}
              onChange={(e) => void patchPrefs({ opacity: Number(e.target.value) })}
            />
          </div>
        </div>

        <Toggle
          checked={prefs.pageAware}
          onChange={(v) => void patchPrefs({ pageAware: v }, v ? t('options.overlay.nudgesOn') : t('options.overlay.nudgesOff'))}
          label={t('options.overlay.nudges')}
          description={t('options.overlay.nudgesDesc')}
        />
        <div className="row">
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              void patchPrefs({ position: null }, t('options.overlay.positionReset'));
            }}
          >
            {t('options.overlay.resetPosition')}
          </button>
        </div>
      </div>

      <div className="opt-card">
        <h2>{t('options.notif.title')}</h2>
        <p>{t('options.notif.desc')}</p>
        <Toggle checked={notif.reminders} onChange={(v) => void setNotif('reminders', v)} label={t('options.notif.reminders')} description={t('options.notif.remindersDesc')} />
        <Toggle checked={notif.achievements} onChange={(v) => void setNotif('achievements', v)} label={t('options.notif.achievements')} description={t('options.notif.achievementsDesc')} />
        <Toggle checked={notif.events} onChange={(v) => void setNotif('events', v)} label={t('options.notif.events')} description={t('options.notif.eventsDesc')} />
        <Toggle checked={notif.social} onChange={(v) => void setNotif('social', v)} label={t('options.notif.social')} description={t('options.notif.socialDesc')} />
        <Toggle checked={notif.browserGreeting} onChange={(v) => void setNotif('browserGreeting', v)} label={t('options.notif.greeting')} description={t('options.notif.greetingDesc')} />
      </div>

      <div className="opt-card">
        <h2>{t('options.perms.title')}</h2>
        <div className="perm-list">
          <div className="perm-item">
            <code>storage</code>
            <span>{t('options.perms.storage')}</span>
          </div>
          <div className="perm-item">
            <code>sidePanel</code>
            <span>{t('options.perms.sidePanel')}</span>
          </div>
          <div className="perm-item">
            <code>notifications</code>
            <span>{t('options.perms.notifications')}</span>
          </div>
          <div className="perm-item">
            <code>alarms</code>
            <span>{t('options.perms.alarms')}</span>
          </div>
          <div className="perm-item">
            <code>activeTab</code>
            <span>{t('options.perms.activeTab')}</span>
          </div>
          <div className="perm-item">
            <code>scripting</code>
            <span>{t('options.perms.scripting')}</span>
          </div>
          <div className="perm-item">
            <code>localhost:8787</code>
            <span>{t('options.perms.localhost')}</span>
          </div>
          <div className="perm-item">
            <code>{t('options.perms.optionalSiteAccess')}</code>
            <span>{t('options.perms.optionalSiteAccessDesc')}</span>
          </div>
        </div>
      </div>

      <div className="save-bar" style={{ flexWrap: 'wrap', gap: 8 }}>
        <span className="tiny muted">
          {t('options.footer.note')}{' '}
          <a href="mailto:erdalbirinci@gmail.com" style={{ textDecoration: 'underline' }}>erdalbirinci@gmail.com</a>
        </span>
        <span className="row" style={{ gap: 6 }}>
          <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/privacy' })}>
            {t('options.footer.privacy')} <ExternalLink size={12} />
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/terms' })}>
            {t('options.footer.terms')} <ExternalLink size={12} />
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/cookies' })}>
            {t('options.footer.cookies')} <ExternalLink size={12} />
          </button>
        </span>
      </div>

      <ToastHost toasts={toasts} dismiss={dismiss} />
    </div>
  );
}

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<Options />);
}
