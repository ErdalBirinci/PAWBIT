import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ExternalLink, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { sendToBackground } from '../lib/messages';
import { normalizeBase, savePrefs, type AnimRate, type NotifPrefs, type OverlaySize } from '../lib/storage';
import { Logo, Spinner, ToastHost, Toggle, useToasts } from '../lib/ui';
import { useExtensionState } from '../lib/useExtensionState';
import './options.css';

const ALL_SITES = ['http://*/*', 'https://*/*'];

function Options() {
  const snap = useExtensionState();
  const { toasts, push, dismiss } = useToasts();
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

  if (!snap || !prefs) {
    return (
      <div className="options-root">
        <div className="options-head">
          <Logo />
        </div>
        <div className="opt-card row" style={{ justifyContent: 'center' }}>
          <Spinner /> <span className="muted small">Loading settings…</span>
        </div>
      </div>
    );
  }

  const saveConnection = async () => {
    const api = normalizeBase(apiBase);
    const app = normalizeBase(appBase);
    if (!api) return push('Server URL must start with http:// or https://', 'error');
    if (!app) return push('Website URL must start with http:// or https://', 'error');
    setSavingConn(true);
    try {
      const origin = new URL(api).origin;
      const builtIn = origin === 'http://localhost:8787' || origin === 'http://127.0.0.1:8787';
      const changed = api !== prefs.apiBase;
      if (changed && !builtIn) {
        try {
          const granted = await chrome.permissions.request({ origins: [`${origin}/*`] });
          if (!granted) {
            push('Browser access to that server URL was not granted. Nothing was saved.', 'error');
            return;
          }
        } catch {
          /* origin not declared as optional; rely on server CORS */
        }
      }
      await savePrefs({ apiBase: api, appBase: app });
      push('Connection settings saved.', 'success');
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
          push('Site access was not granted, so the floating companion stays off. You can try again any time.', 'error');
          setGranting(false);
          return;
        }
      } catch (err) {
        push(err instanceof Error ? err.message : 'Site access could not be requested.', 'error');
        setGranting(false);
        return;
      }
      setGranting(false);
      setSiteAccess(true);
    }
    await savePrefs({ overlayEnabled: next });
    await sendToBackground({ type: 'REFRESH_OVERLAY' });
    push(next ? 'Floating companion enabled. Open or refresh a website to meet your pet there.' : 'Floating companion disabled.', next ? 'success' : 'info');
  };

  const saveExclusions = async () => {
    const list = excludedText
      .split('\n')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s && !s.startsWith('#') && /^[a-z0-9.*-]+$/.test(s));
    await savePrefs({ excludedSites: list });
    setExcludedText(list.join('\n'));
    await sendToBackground({ type: 'REFRESH_OVERLAY' });
    push(`Saved ${list.length} excluded site${list.length === 1 ? '' : 's'}.`, 'success');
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
    if (!window.confirm('Sign out of PAWBIT in this browser?')) return;
    setSigningOut(true);
    const res = await sendToBackground({ type: 'LOGOUT' });
    setSigningOut(false);
    push(res.ok ? 'Signed out.' : res.error || 'Could not sign out.', res.ok ? 'success' : 'error');
  };

  const me = snap.me;

  return (
    <div className="options-root">
      <div className="options-head">
        <div>
          <Logo />
          <h1 className="options-title" style={{ marginTop: 8 }}>
            Extension settings
          </h1>
          <p className="small muted">Your companion's home inside Chrome.</p>
        </div>
        <span className="chip chip-lav">v1.0.0</span>
      </div>

      <div className="opt-card">
        <h2>Account</h2>
        {snap.token && me ? (
          <>
            <p>
              Signed in as <span className="bold" style={{ color: 'var(--text)' }}>{me.user.email}</span> · {me.tier === 'premium' ? 'Premium' : 'Free'} plan · Wallet: {me.wallet.coins} coins, {me.wallet.gems} gems
            </p>
            <div className="row wrap" style={{ gap: 6 }}>
              <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/dashboard' })}>
                <ExternalLink size={12} /> Open PAWBIT
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'SYNC', force: true }).then((r) => push(r.ok ? 'Synced with the server.' : r.error || 'Sync failed', r.ok ? 'success' : 'error'))}>
                <RefreshCw size={12} /> Sync now
              </button>
              <button className="btn btn-danger btn-sm" disabled={signingOut} onClick={() => void signOut()}>
                {signingOut ? <Spinner /> : <LogOut size={12} />} Sign out
              </button>
            </div>
          </>
        ) : (
          <p>
            You are not signed in. Click the PAWBIT icon in the Chrome toolbar to sign in or create an account. Your pets, inventory and progress live on the PAWBIT server and sync across devices.
          </p>
        )}
      </div>

      <div className="opt-card">
        <h2>Connection</h2>
        <p>The extension only talks to the server URL below. AI provider keys and payment secrets stay on the server and are never stored in the extension.</p>
        <div className="opt-row">
          <div>
            <label className="label" htmlFor="opt-api">
              PAWBIT server URL
            </label>
            <input id="opt-api" className="input" type="url" value={apiBase} onChange={(e) => setApiBase(e.target.value)} spellCheck={false} placeholder="http://localhost:8787" />
          </div>
          <div>
            <label className="label" htmlFor="opt-app">
              PAWBIT website URL
            </label>
            <input id="opt-app" className="input" type="url" value={appBase} onChange={(e) => setAppBase(e.target.value)} spellCheck={false} placeholder="http://localhost:5173" />
          </div>
        </div>
        <div className="row">
          <button className="btn btn-sm" disabled={savingConn} onClick={() => void saveConnection()}>
            {savingConn ? <Spinner /> : null} Save connection
          </button>
          <span className="tiny faint">Your sign-in token is stored locally and only sent to the server URL above. If you change the server, sign out and back in on the new one.</span>
        </div>
      </div>

      <div className="opt-card">
        <div className="row-between">
          <h2>Floating companion on websites</h2>
          <Toggle checked={prefs.overlayEnabled} onChange={(v) => void setOverlayEnabled(v)} label="Floating companion" />
        </div>
        <p>
          When enabled, a small pixel pet appears on http and https pages you visit, so you can see and interact with your companion while browsing. It is off by default and needs your permission for site access.
        </p>
        <div className="row wrap" style={{ gap: 6 }}>
          <span className={`chip ${siteAccess ? 'chip-mint' : ''}`}>
            <ShieldCheck size={11} /> Site access: {granting ? 'asking…' : siteAccess ? 'granted' : 'not granted'}
          </span>
          <span className="chip chip-lav">{snap.activePet ? `Companion: ${snap.activePet.pet.name}` : 'No companion yet'}</span>
          <span className="chip">{prefs.overlayEnabled && snap.token && snap.activePet ? (siteAccess ? 'Will show on allowed sites' : 'Waiting for site access') : 'Off'}</span>
        </div>
        {snap.activePet && (
          <p className="tiny faint">
            On pages: drag the pet to move it, click it for a small care menu (snack, pet, water, hide on this site, open side panel). It never reads page content, forms, keystrokes or browsing history — only the site's hostname is checked locally against your exclusion list.
          </p>
        )}

        <div>
          <label className="label" htmlFor="opt-excluded">
            Excluded sites (one hostname per line — subdomains are included automatically)
          </label>
          <textarea id="opt-excluded" className="textarea" value={excludedText} onChange={(e) => setExcludedText(e.target.value)} placeholder={'mail.google.com\n*.bank.example\nintranet.company.com'} spellCheck={false} />
          <div className="row" style={{ marginTop: 6 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => void saveExclusions()}>
              Save excluded sites
            </button>
            <span className="tiny faint">The pet also never appears on Chrome's own pages or the Chrome Web Store.</span>
          </div>
        </div>

        <div className="opt-row">
          <div>
            <label className="label" htmlFor="opt-size">
              Companion size
            </label>
            <select id="opt-size" className="select" value={prefs.size} onChange={(e) => void patchPrefs({ size: e.target.value as OverlaySize })}>
              <option value="small">Small (72 px)</option>
              <option value="medium">Medium (96 px)</option>
              <option value="large">Large (132 px)</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="opt-anim">
              Animation energy
            </label>
            <select id="opt-anim" className="select" value={prefs.animRate} onChange={(e) => void patchPrefs({ animRate: e.target.value as AnimRate })}>
              <option value="calm">Calm — slow and gentle</option>
              <option value="normal">Normal — lively idle</option>
              <option value="lively">Lively — bouncy and wandering</option>
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="opt-opacity">
            Transparency — {Math.round(prefs.opacity * 100)}%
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
          onChange={(v) => void patchPrefs({ pageAware: v }, v ? 'Gentle nudges on.' : 'Gentle nudges off.')}
          label="Gentle nudges while you browse"
          description="If you pause for a minute, your pet may show a small speech bubble when it is hungry, thirsty or missing you. It only uses your pet's real stats — never page content."
        />
        <div className="row">
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              void patchPrefs({ position: null }, 'Companion position reset to the bottom-right corner.');
            }}
          >
            Reset companion position
          </button>
        </div>
      </div>

      <div className="opt-card">
        <h2>Browser notifications</h2>
        <p>Notifications respect these switches. They are stored in the extension on this device, and reminders are sent at most once per condition every few hours.</p>
        <Toggle checked={notif.reminders} onChange={(v) => void setNotif('reminders', v)} label="Care reminders" description="A friendly nudge when your pet is hungry, thirsty, sleepy, bored or unwell." />
        <Toggle checked={notif.achievements} onChange={(v) => void setNotif('achievements', v)} label="Achievements and evolutions" description="Celebrate newly unlocked achievements, hatches and evolutions from care actions." />
        <Toggle checked={notif.events} onChange={(v) => void setNotif('events', v)} label="Seasonal events" description="One notice when a seasonal event like Winter Wonderland begins." />
        <Toggle checked={notif.social} onChange={(v) => void setNotif('social', v)} label="Friends and gifts" description="New friend requests, gifts and visits from your friends." />
        <Toggle checked={notif.browserGreeting} onChange={(v) => void setNotif('browserGreeting', v)} label="Browser startup greeting" description="A short hello from your pet once a day when Chrome starts." />
      </div>

      <div className="opt-card">
        <h2>Permissions — what and why</h2>
        <div className="perm-list">
          <div className="perm-item">
            <code>storage</code>
            <span>Keeps your sign-in token, cached pet state and your extension preferences (overlay, exclusions, notifications) in Chrome's local storage.</span>
          </div>
          <div className="perm-item">
            <code>sidePanel</code>
            <span>Shows the full PAWBIT companion experience in Chrome's side panel.</span>
          </div>
          <div className="perm-item">
            <code>notifications</code>
            <span>Shows care reminders, achievement and evolution notices, and the optional startup greeting.</span>
          </div>
          <div className="perm-item">
            <code>alarms</code>
            <span>Schedules the once-a-minute pet sync and the reminder check. MV3 service workers sleep, so alarms wake them briefly.</span>
          </div>
          <div className="perm-item">
            <code>activeTab</code>
            <span>Lets the popup use the current tab's window when you open the side panel or the website.</span>
          </div>
          <div className="perm-item">
            <code>scripting</code>
            <span>Injects the optional floating companion into a tab only after you enable it and grant site access. Nothing is injected while it is off.</span>
          </div>
          <div className="perm-item">
            <code>localhost:8787</code>
            <span>Lets the extension talk to the local PAWBIT API server. A different server URL needs your permission or CORS approval when you save it.</span>
          </div>
          <div className="perm-item">
            <code>optional site access</code>
            <span>Requested only when you turn on the floating companion. Used only to show and update the companion on pages you visit. No page text, forms, passwords, keystrokes or browsing history are read, stored or sent.</span>
          </div>
        </div>
      </div>

      <div className="save-bar" style={{ flexWrap: 'wrap', gap: 8 }}>
        <span className="tiny muted">
          PAWBIT Chrome Extension v1.0.0 · Local-first prefs, server-authoritative pet. Support and privacy requests:{' '}
          <a href="mailto:erdalbirinci@gmail.com" style={{ textDecoration: 'underline' }}>erdalbirinci@gmail.com</a>
        </span>
        <span className="row" style={{ gap: 6 }}>
          <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/privacy' })}>
            Privacy policy <ExternalLink size={12} />
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/terms' })}>
            Terms <ExternalLink size={12} />
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/cookies' })}>
            Cookies <ExternalLink size={12} />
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
