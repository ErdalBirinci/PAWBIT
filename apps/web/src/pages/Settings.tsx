import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Check,
  Download,
  Globe,
  KeyRound,
  Laptop,
  LogOut,
  Mail,
  MonitorSmartphone,
  Moon,
  Palette,
  Puzzle,
  Save,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  User,
  Volume2,
} from 'lucide-react';
import { CHARACTERS } from '@pawbit/engine';
import { api, API_BASE, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { LOCALES } from '../lib/i18n';
import { ErrorBox, Field, PageHeader, PageLoader, Pill, Spinner, Tabs, Toggle } from '../components/ui';
import { PetCanvas } from '../components/PetCanvas';

type TabId = 'account' | 'appearance' | 'privacy' | 'ai' | 'voice' | 'extension' | 'devices' | 'data';
const TABS: TabId[] = ['account', 'appearance', 'privacy', 'ai', 'voice', 'extension', 'devices', 'data'];

const TIMEZONES: string[] = (() => {
  try {
    const fn = (Intl as any).supportedValuesOf;
    if (typeof fn === 'function') return fn('timeZone');
  } catch { /* ignore */ }
  return ['UTC', 'Europe/Helsinki', 'Europe/London', 'Europe/Berlin', 'Europe/Istanbul', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney'];
})();

export default function Settings() {
  const { me, refresh, toast, setMe, theme, setTheme, locale, setLocale, logout } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab') as TabId | null;
  const tab: TabId = tabParam && TABS.includes(tabParam) ? tabParam : 'account';
  const setTab = (id: TabId) => setParams({ tab: id }, { replace: true });

  const devices = useAsync<any>(() => api('/auth/account/devices'), []);
  const [busy, setBusy] = useState<string | null>(null);

  // Account form
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [expandedTz, setExpandedTz] = useState(false);
  const [profileDirty, setProfileDirty] = useState(false);

  // Password
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  // Delete
  const [delPw, setDelPw] = useState('');
  const [delConfirm, setDelConfirm] = useState('');
  const [delBusy, setDelBusy] = useState(false);

  // Local state mirrors of account settings (server is the source of truth)
  const [s, setS] = useState<Record<string, any>>({});
  useEffect(() => {
    if (me?.settings) setS({ ...(me.settings as Record<string, any>) });
    if (me?.profile) {
      setTimezone(me.profile.timezone || 'UTC');
      setBio(me.profile.bio || '');
    }
    if (me?.user) setDisplayName(me.user.displayName || '');
    setProfileDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.user?.id]);

  // Sync profile from me when it updates externally
  useEffect(() => {
    if (!profileDirty && me?.profile) { setTimezone(me.profile.timezone || 'UTC'); setBio(me.profile.bio || ''); }
    if (!profileDirty && me?.user) setDisplayName(me.user.displayName || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.profile, me?.user]);

  const [extSites, setExtSites] = useState('');
  const [extSitesDirty, setExtSitesDirty] = useState(false);
  useEffect(() => {
    if (!extSitesDirty) setExtSites(String(me?.settings?.extension_excluded_sites ?? ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.settings]);

  const sampleCharacter = useMemo(() => CHARACTERS[0], []);

  if (!me) return <PageLoader label="Loading settings…" />;

  const user = me.user as any;
  const profile = me.profile as any;
  const features = (me.features || {}) as any;
  const devBilling = !!features.devBilling;

  async function patchSettings(patch: Record<string, any>, key: string, okMessage = 'Settings saved.'): Promise<boolean> {
    setBusy(key);
    const prev = s;
    setS((p) => ({ ...p, ...patch }));
    try {
      await api('/auth/account/settings', { method: 'PATCH', body: patch });
      toast(okMessage, 'success');
      await refresh();
      return true;
    } catch (err) {
      setS(prev);
      toast(errorMessage(err), 'error');
      return false;
    } finally {
      setBusy(null);
    }
  }

  function saveSlider(key: string) {
    return (e: React.SyntheticEvent<HTMLInputElement>) => {
      const value = Number(e.currentTarget.value);
      if (Number(me?.settings?.[key] ?? 1) === value) return;
      void patchSettings({ [key]: value }, key);
    };
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy('profile');
    try {
      const body: Record<string, any> = { displayName: displayName.trim(), bio: bio.trim(), timezone };
      if (locale !== profile?.locale) body.locale = locale;
      if (theme !== profile?.theme) body.theme = theme;
      await api('/auth/account/profile', { method: 'PATCH', body });
      setProfileDirty(false);
      toast('Profile saved.', 'success');
      await refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPw !== confirmPw) { toast('The new passwords do not match.', 'error'); return; }
    if (newPw.length < 10) { toast('New password must be at least 10 characters.', 'error'); return; }
    setBusy('password');
    try {
      await api('/auth/account/password', { body: { currentPassword: curPw, newPassword: newPw } });
      setCurPw(''); setNewPw(''); setConfirmPw('');
      toast('Password changed. Other devices were signed out.', 'success');
      void refresh();
      devices.reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function resendEmail() {
    setBusy('resend');
    try {
      const res = await api<any>('/auth/resend-verification', { body: {} });
      if (res.alreadyVerified) {
        toast('Your email is already verified.', 'success');
        await refresh();
      } else if (res.devVerificationUrl) {
        toast(`Verification link (shown because email delivery is console-only in this environment): ${res.devVerificationUrl}`, 'info', 'Verification email');
      } else {
        toast('Verification email sent (if email delivery is configured).', 'success');
      }
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function revokeDevice(id: string, name: string) {
    setBusy('dev-' + id);
    try {
      await api(`/auth/account/devices/${id}`, { method: 'DELETE' });
      toast(`Signed out ${name || 'device'}.`, 'success');
      devices.reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function exportData() {
    setBusy('export');
    try {
      const res = await fetch(`${API_BASE}/api/auth/account/export`, { credentials: 'include' });
      if (!res.ok) {
        let msg = 'Could not export your data.';
        try {
          const j = await res.json();
          msg = (typeof j?.error === 'string' ? j.error : j?.error?.message) || j?.message || msg;
        } catch { /* ignore */ }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pawbit-data-export.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast('Your data export was downloaded as JSON.', 'success');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function deleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (delConfirm !== 'DELETE') { toast('Type DELETE to confirm account deletion.', 'error'); return; }
    setDelBusy(true);
    try {
      await api('/auth/account', { method: 'DELETE', body: { password: delPw } });
      setMe(null);
      toast('Your account and all related data were deleted.', 'info');
      navigate('/');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setDelBusy(false);
    }
  }

  async function saveExtSites() {
    const ok = await patchSettings({ extension_excluded_sites: extSites.slice(0, 2000) }, 'ext-sites', 'Excluded sites saved. Open the extension options to load them.');
    if (ok) setExtSitesDirty(false);
  }

  const tzOptions: string[] = expandedTz
    ? Array.from(new Set([...TIMEZONES, 'UTC']))
    : Array.from(new Set([timezone, 'UTC', 'Europe/Helsinki', 'Europe/Istanbul', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney']));

  const b = (k: string) => !!s[k];

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow="Settings"
        title="Make PAWBIT yours"
        subtitle="Account, appearance, privacy, AI, voice, extension preferences and your data — all in one place."
      />

      <Tabs
        className="mb-5"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'account', label: 'Account', icon: <User size={14} /> },
          { id: 'appearance', label: 'Appearance', icon: <Palette size={14} /> },
          { id: 'privacy', label: 'Privacy', icon: <Shield size={14} /> },
          { id: 'ai', label: 'AI companion', icon: <Bot size={14} /> },
          { id: 'voice', label: 'Voice', icon: <Volume2 size={14} /> },
          { id: 'extension', label: 'Extension', icon: <Puzzle size={14} /> },
          { id: 'devices', label: 'Devices', icon: <MonitorSmartphone size={14} /> },
          { id: 'data', label: 'Data & account', icon: <Download size={14} /> },
        ]}
      />

      {/* ── Account ─────────────────────────────────────────────── */}
      {tab === 'account' && (
        <div className="grid lg:grid-cols-2 gap-5 items-start">
          <form className="pw-card p-5 space-y-4" onSubmit={saveProfile}>
            <h2 className="font-display font-semibold text-xl flex items-center gap-2"><User size={18} className="text-[var(--lav)]" /> Profile</h2>
            <Field label="Display name" htmlFor="set-name" hint="Shown to friends and in player search (1–30 characters).">
              <input id="set-name" className="pw-input" value={displayName} maxLength={30} minLength={1} required onChange={(e) => { setDisplayName(e.target.value); setProfileDirty(true); }} />
            </Field>
            <Field label="Bio" htmlFor="set-bio" hint={`${bio.length}/280 — a short line about you or your companions.`}>
              <textarea id="set-bio" className="pw-textarea" rows={3} maxLength={280} value={bio} onChange={(e) => { setBio(e.target.value); setProfileDirty(true); }} placeholder="Cat person, baker of pixel cookies…" />
            </Field>
            <Field label="Time zone" htmlFor="set-tz" hint="Used for daily quests, diaries, events and care days.">
              <select
                id="set-tz"
                className="pw-select"
                value={timezone}
                onChange={(e) => { setTimezone(e.target.value); setProfileDirty(true); }}
                onFocus={() => setExpandedTz(true)}
              >
                {!tzOptions.includes(timezone) && <option value={timezone}>{timezone}</option>}
                {tzOptions.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </Field>
            {!expandedTz && <button type="button" className="text-xs font-bold text-[var(--lav)] text-left hover:underline" onClick={() => setExpandedTz(true)}>Show all {TIMEZONES.length} time zones</button>}
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] pw-faint">Account ID: {user.id?.slice(0, 8)}… · Role: {user.role}</span>
              <button type="submit" className="pw-btn" disabled={busy === 'profile'}><Save size={15} /> {busy === 'profile' ? 'Saving…' : 'Save profile'}</button>
            </div>
          </form>

          <div className="space-y-5">
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl flex items-center gap-2 mb-3"><Mail size={18} className="text-[var(--sky)]" /> Email</h2>
              <div className="pw-panel p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold break-all">{user.email}</span>
                <Pill tone={user.emailVerified ? 'mint' : 'gold'}>{user.emailVerified ? <><Check size={11} /> Verified</> : 'Not verified'}</Pill>
              </div>
              {!user.emailVerified && (
                <>
                  <p className="text-xs pw-muted mt-2 leading-relaxed">
                    {features.emailMode === 'console'
                      ? 'Email delivery is console-only in this environment. Links are never written to server logs; enable PAWBIT_DEV_LINKS on a development server to show them on this page.'
                      : 'Check your inbox for the verification link.'}
                  </p>
                  {devBilling && <p className="text-[11px] pw-faint mt-1">Developer note: email mode is “{features.emailMode}”.</p>}
                  <button className="pw-btn pw-btn-secondary pw-btn-sm mt-3" onClick={resendEmail} disabled={busy === 'resend'}>
                    {busy === 'resend' ? <Spinner size={13} /> : <Mail size={14} />} Resend verification email
                  </button>
                </>
              )}
            </div>

            <form className="pw-card p-5 space-y-4" onSubmit={changePassword}>
              <h2 className="font-display font-semibold text-xl flex items-center gap-2"><KeyRound size={18} className="text-[var(--gold)]" /> Change password</h2>
              <Field label="Current password" htmlFor="pw-cur">
                <input id="pw-cur" type="password" className="pw-input" autoComplete="current-password" value={curPw} onChange={(e) => setCurPw(e.target.value)} required />
              </Field>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="New password" htmlFor="pw-new" hint="At least 10 characters.">
                  <input id="pw-new" type="password" className="pw-input" autoComplete="new-password" minLength={10} value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
                </Field>
                <Field label="Repeat new password" htmlFor="pw-confirm">
                  <input id="pw-confirm" type="password" className="pw-input" autoComplete="new-password" minLength={10} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} required />
                </Field>
              </div>
              <p className="text-[11px] pw-faint">For safety, every other signed-in device is signed out when the password changes. This browser stays signed in.</p>
              <button type="submit" className="pw-btn pw-btn-secondary" disabled={busy === 'password'}>{busy === 'password' ? <Spinner size={15} /> : <KeyRound size={15} />} Update password</button>
            </form>

            <div className="pw-card p-4 flex items-center justify-between gap-3">
              <div><p className="font-bold text-sm">Sign out of this app</p><p className="text-xs pw-muted">Use “Devices” to sign out other browsers or the extension.</p></div>
              <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => { navigate('/'); void logout(); }}><LogOut size={14} /> Sign out</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Appearance ──────────────────────────────────────────── */}
      {tab === 'appearance' && (
        <div className="grid lg:grid-cols-[1.2fr_1fr] gap-5 items-start">
          <div className="space-y-5">
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl flex items-center gap-2 mb-1"><Sun size={18} className="text-[var(--gold)]" /> Theme</h2>
              <p className="text-sm pw-muted mb-4">Saved to this browser instantly and synced to your account when you press Save appearance.</p>
              <div className="grid sm:grid-cols-2 gap-3">
                {(['dark', 'light'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTheme(t)}
                    className="pw-card p-4 text-left transition-transform hover:-translate-y-0.5"
                    style={{ borderColor: theme === t ? 'var(--lav)' : 'var(--border)', boxShadow: theme === t ? '0 0 0 2px rgba(139,108,255,.28)' : undefined }}
                    aria-pressed={theme === t}
                  >
                    <div className="rounded-xl h-20 mb-3 relative overflow-hidden border" style={{ background: t === 'dark' ? 'linear-gradient(140deg,#17132e,#241c48)' : 'linear-gradient(140deg,#fff7ec,#ffe9f1)', borderColor: 'rgba(128,128,128,.25)' }}>
                      <span className="absolute left-3 top-3 w-10 h-2.5 rounded-full" style={{ background: t === 'dark' ? '#8B6CFF' : '#FF7FA3' }} />
                      <span className="absolute left-3 top-8 w-20 h-2 rounded-full" style={{ background: t === 'dark' ? 'rgba(255,255,255,.25)' : 'rgba(60,40,80,.25)' }} />
                      <span className="absolute right-3 bottom-3 w-10 h-10 rounded-2xl" style={{ background: t === 'dark' ? 'linear-gradient(135deg,#8B6CFF,#6FE7C8)' : 'linear-gradient(135deg,#FFD166,#FF8FB8)' }} />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-display font-semibold text-lg flex items-center gap-2">{t === 'dark' ? <Moon size={16} /> : <Sun size={16} />} {t === 'dark' ? 'Starlight Dark' : 'Cloudberry Light'}</span>
                      {theme === t && <span className="w-6 h-6 rounded-full grid place-items-center bg-[var(--primary)] text-white"><Check size={14} /></span>}
                    </div>
                    <p className="text-xs pw-muted mt-1">{t === 'dark' ? 'Deep violet night sky with warm starlight accents.' : 'Warm cream daylight with soft berry accents.'}</p>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="pw-btn pw-btn-secondary pw-btn-sm mt-4"
                disabled={busy === 'appearance'}
                onClick={async () => {
                  setBusy('appearance');
                  try {
                    await api('/auth/account/profile', { method: 'PATCH', body: { theme, locale } });
                    toast('Appearance saved to your account.', 'success');
                    await refresh();
                  } catch (err) { toast(errorMessage(err), 'error'); } finally { setBusy(null); }
                }}
              >
                {busy === 'appearance' ? <Spinner size={14} /> : <Save size={14} />} Save appearance to account
              </button>
              {profile?.theme && profile.theme !== theme && <p className="text-[11px] pw-faint mt-2">This browser is using “{theme}”, your account saved “{profile.theme}”. Saving syncs all devices on next sign-in.</p>}
            </div>

            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl flex items-center gap-2 mb-1"><Globe size={18} className="text-[var(--mint)]" /> Language</h2>
              <p className="text-sm pw-muted mb-4">The interface language switches immediately. It is saved to your account with “Save appearance”.</p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {LOCALES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLocale(l.code)}
                    className="pw-panel p-3 flex items-center justify-between gap-2 text-left hover:border-[var(--lav)] transition-colors"
                    style={{ borderColor: locale === l.code ? 'var(--lav)' : undefined, boxShadow: locale === l.code ? '0 0 0 2px rgba(139,108,255,.22)' : undefined }}
                    aria-pressed={locale === l.code}
                  >
                    <span>
                      <span className="block font-bold text-sm">{l.label}</span>
                      <span className="block text-[11px] pw-faint">{l.flag} · {l.code}</span>
                    </span>
                    {locale === l.code && <Check size={16} className="text-[var(--lav)] shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pw-card p-5 text-center">
            <p className="pw-eyebrow mb-2">Live preview</p>
            <div className="pw-game-stage !h-auto !min-h-[230px] !p-5 mb-3">
              <PetCanvas characterId={sampleCharacter.id} stage="adult" branchId="care" size={150} title={sampleCharacter.name} />
              <p className="font-display font-semibold text-xl mt-1">{sampleCharacter.name}</p>
              <p className="text-xs pw-muted">{sampleCharacter.title}</p>
            </div>
            <div className="flex justify-center gap-2">
              <span className="pw-chip pw-chip-lav">Primary</span>
              <span className="pw-chip pw-chip-mint">Mint</span>
              <span className="pw-chip pw-chip-gold">Gold</span>
              <span className="pw-chip pw-chip-pink">Pink</span>
            </div>
            <p className="text-xs pw-muted mt-3">Theme and language work offline in this browser. Your companions and game state are always stored on the server.</p>
          </div>
        </div>
      )}

      {/* ── Privacy ─────────────────────────────────────────────── */}
      {tab === 'privacy' && (
        <div className="space-y-5 max-w-3xl">
          <div className="pw-card p-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-semibold text-lg">Discoverable in player search</h2>
              <p className="text-sm pw-muted mt-1">When on, other signed-in players can find your display name in “Find players” and send friend requests. Your email is never shown. When off, you cannot be found or suggested.</p>
            </div>
            <Toggle
              checked={!!profile?.discoverable}
              disabled={busy === 'discoverable'}
              onChange={async (v) => {
                setBusy('discoverable');
                try {
                  await api('/auth/account/profile', { method: 'PATCH', body: { discoverable: v } });
                  toast(v ? 'You are discoverable in player search.' : 'You are hidden from player search.', 'success');
                  await refresh();
                } catch (err) { toast(errorMessage(err), 'error'); } finally { setBusy(null); }
              }}
              label="Allow discovery"
            />
          </div>

          <div className="pw-card p-5 space-y-4">
            <h2 className="font-display font-semibold text-lg">Optional analytics</h2>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-bold text-sm">Product analytics</p>
                <p className="text-sm pw-muted mt-1">Opt-in to anonymous product events (pages visited, feature clicks) stored on our own server for at most 180 days. Off by default and only sent after you switch it on here. Withdraw consent at any time. We never sell data or use third-party ad trackers.</p>
              </div>
              <Toggle
                checked={b('analytics_opt_in')}
                disabled={busy === 'analytics_opt_in'}
                onChange={(v) => patchSettings({ analytics_opt_in: v }, 'analytics_opt_in', v ? 'Analytics opt-in saved.' : 'Analytics opt-in removed.')}
                label="Allow analytics"
              />
            </div>
            <div className="flex items-start justify-between gap-4 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
              <div>
                <p className="font-bold text-sm">Product emails</p>
                <p className="text-sm pw-muted mt-1">Opt-in to occasional emails about new features and seasonal events (off by default). Account-critical emails (verification, password reset) are always sent when the operator has configured an email provider.</p>
              </div>
              <Toggle
                checked={b('email_opt_in')}
                disabled={busy === 'email_opt_in'}
                onChange={(v) => patchSettings({ email_opt_in: v }, 'email_opt_in', v ? 'Email opt-in saved.' : 'Email opt-in removed.')}
                label="Allow product emails"
              />
            </div>
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-lg flex items-center gap-2"><Shield size={17} className="text-[var(--mint)]" /> What we collect — and what we never do</h2>
            <ul className="text-sm pw-muted mt-2 space-y-1.5 leading-relaxed">
              <li>• <strong className="text-[var(--text)]">Stored:</strong> account details, your companions and game state, inventory, social graph, AI conversations and memories you create, preferences.</li>
              <li>• <strong className="text-[var(--text)]">Never collected:</strong> browsing history, page content, keystrokes, contacts or precise location.</li>
              <li>• <strong className="text-[var(--text)]">Browser extension:</strong> only works after you enable its overlay; excludes sensitive sites by default; no API keys are stored in the extension.</li>
              <li>• You can export or delete everything at any time from the “Data & account” tab.</li>
            </ul>
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-lg">Policies and privacy contact</h2>
            <p className="text-sm pw-muted mt-1">Operator: Erdal Birinci. Privacy, data or accessibility requests: <a href="mailto:erdalbirinci@gmail.com" className="underline text-[var(--lav)]">erdalbirinci@gmail.com</a>. We reply within 30 days (GDPR) or 45 days (CCPA/CPRA).</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3 text-sm">
              <a href="/privacy" className="underline text-[var(--lav)]">Privacy Policy</a>
              <a href="/terms" className="underline text-[var(--lav)]">Terms of Service</a>
              <a href="/cookies" className="underline text-[var(--lav)]">Cookie Policy</a>
              <a href="/accessibility" className="underline text-[var(--lav)]">Accessibility Statement</a>
              <a href="/contact" className="underline text-[var(--lav)]">Contact and DSA reports</a>
            </div>
          </div>
        </div>
      )}

      {/* ── AI companion ────────────────────────────────────────── */}
      {tab === 'ai' && (
        <div className="space-y-5 max-w-3xl">
          <div className="pw-card p-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-semibold text-lg flex items-center gap-2"><Bot size={18} className="text-[var(--lav)]" /> AI chat</h2>
              <p className="text-sm pw-muted mt-1">Let your companion reply with a caring, in-character chat partner. When unlocked AI is not available on this server, PAWBIT uses its built-in local persona replies — clearly labelled in the chat.</p>
            </div>
            <Toggle
              checked={b('ai_enabled')}
              disabled={busy === 'ai_enabled'}
              onChange={(v) => patchSettings({ ai_enabled: v }, 'ai_enabled', v ? 'AI chat enabled.' : 'AI chat disabled — local persona mode only.')}
              label="Enable AI chat"
            />
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-lg mb-2">Current engine status</h2>
            <div className="space-y-2 text-sm">
              <div className="pw-panel p-3 flex items-center justify-between gap-3">
                <span className="pw-muted">Unlocked AI provider</span>
                <Pill tone={features.aiConfigured ? 'mint' : 'gold'}>{features.aiConfigured ? 'Configured on server' : 'Not configured — local persona replies'}</Pill>
              </div>
              <div className="pw-panel p-3 flex items-center justify-between gap-3">
                <span className="pw-muted">AI chat toggle</span>
                <Pill tone={features.aiEnabled ? 'mint' : 'default'}>{features.aiEnabled ? 'On' : 'Off'}</Pill>
              </div>
              <div className="pw-panel p-3 flex items-center justify-between gap-3">
                <span className="pw-muted">Daily chat limit</span>
                <Pill tone="lav">{me.entitlements?.aiDailyLimit ?? 20} messages per day</Pill>
              </div>
              <div className="pw-panel p-3 flex items-center justify-between gap-3">
                <span className="pw-muted">Memory depth per reply</span>
                <Pill>{me.entitlements?.memoryDepth ?? 2} memories</Pill>
              </div>
            </div>
            <p className="text-xs pw-muted mt-3 leading-relaxed">
              The AI provider key lives only on the server as an environment variable (<code>AI_API_KEY</code>, <code>AI_BASE_URL</code>, <code>AI_MODEL</code>). It is never sent to browsers or the extension. Chats have a daily limit and pass through a moderation filter. Your companion remembers facts you share; you can review and delete facts in the Memories section of the chat page.
            </p>
            <p className="text-[11px] pw-faint mt-2">Premium raises the limit to {me.entitlements?.tier === 'premium' ? 'the premium value above' : '200 messages per day and deep memory'}. Local persona mode works on every plan.</p>
          </div>
        </div>
      )}

      {/* ── Voice ───────────────────────────────────────────────── */}
      {tab === 'voice' && (
        <div className="space-y-5 max-w-3xl">
          <div className="pw-card p-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-semibold text-lg flex items-center gap-2"><Volume2 size={18} className="text-[var(--sky)]" /> Voice interaction</h2>
              <p className="text-sm pw-muted mt-1">Uses your browser’s built-in speech synthesis and speech recognition when available. No audio is uploaded to PAWBIT servers. Voice is a Premium feature and requires a supported browser.</p>
            </div>
            <Toggle
              checked={b('voice_enabled')}
              disabled={busy === 'voice_enabled'}
              onChange={(v) => patchSettings({ voice_enabled: v }, 'voice_enabled', v ? 'Voice enabled.' : 'Voice disabled.')}
              label="Enable voice"
            />
          </div>
          <div className="pw-card p-5 space-y-4">
            <Field label="Voice style" htmlFor="voice-style" hint="Changes pitch and pacing of spoken replies.">
              <select id="voice-style" className="pw-select" value={String(s.voice_style || 'playful')} onChange={(e) => patchSettings({ voice_style: e.target.value }, 'voice_style')}>
                <option value="playful">Playful</option>
                <option value="calm">Calm</option>
                <option value="bright">Bright</option>
                <option value="deep">Deep</option>
              </select>
            </Field>
            <Field label={`Speaking rate: ${Number(s.voice_rate ?? 1).toFixed(1)}×`} htmlFor="voice-rate">
              <input id="voice-rate" type="range" min={0.5} max={2} step={0.1} value={Number(s.voice_rate ?? 1)} onChange={(e) => setS((p) => ({ ...p, voice_rate: Number(e.target.value) }))} onPointerUp={saveSlider('voice_rate')} onKeyUp={saveSlider('voice_rate')} className="w-full accent-[var(--primary)]" />
            </Field>
            <Field label={`Volume: ${Math.round(Number(s.voice_volume ?? 1) * 100)}%`} htmlFor="voice-volume">
              <input id="voice-volume" type="range" min={0} max={1} step={0.05} value={Number(s.voice_volume ?? 1)} onChange={(e) => setS((p) => ({ ...p, voice_volume: Number(e.target.value) }))} onPointerUp={saveSlider('voice_volume')} onKeyUp={saveSlider('voice_volume')} className="w-full accent-[var(--primary)]" />
            </Field>
            <p className="text-xs pw-muted">Voice settings sync with the chat’s Voice page. If your browser has no speech synthesis, the voice page shows a clear “not supported” notice instead of failing silently.</p>
          </div>
        </div>
      )}

      {/* ── Extension ───────────────────────────────────────────── */}
      {tab === 'extension' && (
        <div className="grid lg:grid-cols-[1.05fr_1fr] gap-5 items-start">
          <div className="space-y-5">
            <div className="pw-card p-5 space-y-4">
              <h2 className="font-display font-semibold text-xl flex items-center gap-2"><Puzzle size={18} className="text-[var(--gold)]" /> Browser companion</h2>
              <p className="text-sm pw-muted leading-relaxed">
                The PAWBIT Chrome extension (Manifest V3) shows your active companion in the toolbar popup and side panel. A floating companion on web pages is <strong>off by default</strong> and only appears on sites you allow.
              </p>
              <div className="pw-panel p-3 space-y-1 text-xs pw-muted leading-relaxed">
                <p className="font-bold text-[var(--text)] text-sm mb-1">How to load it locally</p>
                <p>1. Build the extension: <code>npm run build -w @pawbit/extension</code> (or <code>npm run build</code> at the repo root).</p>
                <p>2. Open <code>chrome://extensions</code> and turn on Developer mode.</p>
                <p>3. Choose “Load unpacked” and select <code>apps/extension/dist</code>.</p>
                <p>4. Sign in inside the extension popup with your PAWBIT account — it uses a token stored only in Chrome storage, not API keys.</p>
              </div>
              <div className="flex items-start justify-between gap-4 pt-1">
                <div>
                  <p className="font-bold text-sm">Floating companion overlay</p>
                  <p className="text-xs pw-muted mt-0.5">Opt-in. Permission for a site is requested in the extension options before it appears. No page content is collected.</p>
                </div>
                <Toggle
                  checked={b('extension_overlay_enabled')}
                  disabled={busy === 'extension_overlay_enabled'}
                  onChange={(v) => patchSettings({ extension_overlay_enabled: v }, 'extension_overlay_enabled', 'Overlay preference saved. Reload the extension options to apply.')}
                  label="Show overlay"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Overlay size" htmlFor="ext-size">
                  <select id="ext-size" className="pw-select" value={String(s.extension_size || 'medium')} onChange={(e) => patchSettings({ extension_size: e.target.value }, 'extension_size')}>
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                </Field>
                <Field label={`Overlay opacity: ${Math.round(Number(s.extension_opacity ?? 1) * 100)}%`} htmlFor="ext-opacity">
                  <input id="ext-opacity" type="range" min={0.3} max={1} step={0.05} value={Number(s.extension_opacity ?? 1)} onChange={(e) => setS((p) => ({ ...p, extension_opacity: Number(e.target.value) }))} onPointerUp={saveSlider('extension_opacity')} onKeyUp={saveSlider('extension_opacity')} className="w-full accent-[var(--primary)] mt-2" />
                </Field>
              </div>
              <Field label="Overlay movement" htmlFor="ext-anim">
                <select id="ext-anim" className="pw-select" value={String(s.extension_anim_rate || 'normal')} onChange={(e) => patchSettings({ extension_anim_rate: e.target.value }, 'extension_anim_rate')}>
                  <option value="calm">Calm (little movement)</option>
                  <option value="normal">Normal</option>
                  <option value="lively">Lively</option>
                </select>
              </Field>
              <Field label="Excluded sites" htmlFor="ext-sites" hint="One domain per line. These sites never get the overlay, even when the overlay is enabled.">
                <textarea id="ext-sites" className="pw-textarea" rows={4} maxLength={2000} value={extSites} onChange={(e) => { setExtSites(e.target.value); setExtSitesDirty(true); }} placeholder={'mail.google.com\nbank.example.com'} />
              </Field>
              <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={saveExtSites} disabled={busy === 'ext-sites' || !extSitesDirty}>
                {busy === 'ext-sites' ? <Spinner size={14} /> : <Save size={14} />} Save excluded sites
              </button>
            </div>
          </div>

          <div className="space-y-5">
            <div className="pw-card p-5 space-y-3">
              <h2 className="font-display font-semibold text-lg">Progress notifications</h2>
              <p className="text-xs pw-muted">Choose which updates are sent to your in-app notification list and the extension badge. Care reminders are always gentle — your companion never dies.</p>
              {([
                ['notif_reminders', 'Care reminders', 'Hunger, thirst, sleep and sickness nudges.'],
                ['notif_achievements', 'Achievements & evolution', 'When a milestone unlocks or your companion evolves.'],
                ['notif_events', 'Seasonal events', 'When a limited-time event starts or ends.'],
                ['notif_social', 'Friends & visits', 'Friend requests, visits, gifts and postcards.'],
                ['notif_browser_greeting', 'Browser greeting', 'A small hello in the popup when you open it (off by default).'],
              ] as const).map(([key, title, desc]) => (
                <div key={key} className="flex items-start justify-between gap-4 pw-panel p-3">
                  <div><p className="font-bold text-sm">{title}</p><p className="text-xs pw-muted mt-0.5">{desc}</p></div>
                  <Toggle checked={b(key)} disabled={busy === key || (key === 'notif_browser_greeting' && !b('extension_overlay_enabled'))} onChange={(v) => patchSettings({ [key]: v }, key)} label={title} />
                </div>
              ))}
              <p className="text-[11px] pw-faint">The extension reads these preferences from your account. If it has not been granted notification permission in Chrome, it shows a warning in its options page instead of staying silent.</p>
            </div>

            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-lg mb-2 flex items-center gap-2"><Sparkles size={16} className="text-[var(--lav)]" /> Permissions the extension asks for</h2>
              <ul className="text-xs pw-muted space-y-1.5 leading-relaxed">
                <li>• <code>storage</code> — remember your sign-in token and popup preferences locally.</li>
                <li>• <code>sidePanel</code> — show the companion side panel.</li>
                <li>• <code>notifications</code> — care and event notifications, only if enabled above.</li>
                <li>• <code>alarms</code> — refresh companion state periodically.</li>
                <li>• <code>activeTab</code> / <code>scripting</code> — show the overlay on the tab where you turn it on.</li>
                <li>• Site access to the PAWBIT API only (<code>localhost:8787</code> in development); web page access is optional and requested per-site.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ── Devices ─────────────────────────────────────────────── */}
      {tab === 'devices' && (
        <div className="pw-card p-5 max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-semibold text-xl flex items-center gap-2"><MonitorSmartphone size={18} className="text-[var(--mint)]" /> Signed-in devices</h2>
              <p className="text-sm pw-muted mt-1">Each browser or extension session that is signed in to your account. Revoke anything you do not recognise.</p>
            </div>
            <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => devices.reload()}><Laptop size={14} /> Refresh</button>
          </div>
          {devices.loading && !devices.data ? (
            <p className="text-sm pw-muted flex items-center gap-2"><Spinner size={14} /> Loading devices…</p>
          ) : devices.error ? (
            <ErrorBox message={devices.error} onRetry={devices.reload} />
          ) : (
            <div className="space-y-2.5">
              {((devices.data?.devices || []) as any[]).map((dv) => (
                <div key={dv.id} className="pw-panel p-3.5 flex flex-wrap items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl grid place-items-center bg-[var(--surface-3)] shrink-0" style={{ color: 'var(--lav)' }}><MonitorSmartphone size={18} /></span>
                  <div className="flex-1 min-w-[160px]">
                    <p className="font-bold text-sm flex items-center gap-2">{dv.name || 'Unknown device'} <span className="pw-chip !text-[10px] capitalize">{dv.kind || 'web'}</span>{dv.current && <Pill tone="mint" className="!text-[10px]"><Check size={10} /> This device</Pill>}</p>
                    <p className="text-[11px] pw-faint mt-0.5">Signed in {new Date(dv.createdAt).toLocaleString()} · Last used {new Date(dv.lastUsedAt).toLocaleString()} · Expires {new Date(dv.expiresAt).toLocaleDateString()}</p>
                  </div>
                  {dv.current ? (
                    <span className="text-[11px] pw-faint">Use Sign out to end this session</span>
                  ) : (
                    <button className="pw-btn pw-btn-danger pw-btn-sm" onClick={() => revokeDevice(dv.id, dv.name)} disabled={busy === 'dev-' + dv.id}>
                      {busy === 'dev-' + dv.id ? <Spinner size={13} /> : <LogOut size={13} />} Sign out
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          <p className="text-[11px] pw-faint mt-3">Sessions expire automatically. Changing your password signs out every device except this one. Deleting your account ends all sessions.</p>
        </div>
      )}

      {/* ── Data & account ──────────────────────────────────────── */}
      {tab === 'data' && (
        <div className="grid lg:grid-cols-2 gap-5 items-start">
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl flex items-center gap-2 mb-2"><Download size={18} className="text-[var(--sky)]" /> Export your data</h2>
            <p className="text-sm pw-muted leading-relaxed">Download a machine-readable JSON copy of your account: profile, settings, consent record, wallet, companions, evolution history, habitats, outfits, AI memories and conversations, diary, inventory, transactions, achievements, quests, game scores, friends, postcards, visits, gifts, notifications and subscription status.</p>
            <button className="pw-btn mt-4" onClick={exportData} disabled={busy === 'export'}>
              {busy === 'export' ? <Spinner size={15} /> : <Download size={15} />} Download my data (JSON)
            </button>
            <p className="text-[11px] pw-faint mt-2">The export is generated on the server for your signed-in account only and is not stored anywhere else.</p>
          </div>

          <div className="pw-card p-5" style={{ borderColor: 'rgba(255,120,150,.4)' }}>
            <h2 className="font-display font-semibold text-xl flex items-center gap-2 mb-2 text-[var(--danger)]"><AlertTriangle size={18} /> Delete account</h2>
            <p className="text-sm pw-muted leading-relaxed">This permanently deletes your account and all related data: companions, habitats, inventory, wallet, AI memories, diary, friendships, gifts, notifications and progress. This cannot be undone.</p>
            <form className="space-y-3 mt-4" onSubmit={deleteAccount}>
              <Field label="Confirm your password" htmlFor="del-pw">
                <input id="del-pw" type="password" className="pw-input" autoComplete="current-password" value={delPw} onChange={(e) => setDelPw(e.target.value)} required />
              </Field>
              <Field label="Type DELETE to confirm" htmlFor="del-confirm">
                <input id="del-confirm" className="pw-input" value={delConfirm} onChange={(e) => setDelConfirm(e.target.value)} placeholder="DELETE" autoComplete="off" required />
              </Field>
              <button type="submit" className="pw-btn pw-btn-danger" disabled={delBusy || delConfirm !== 'DELETE' || !delPw}>
                {delBusy ? <Spinner size={15} /> : <Trash2 size={15} />} Permanently delete my account
              </button>
            </form>
            <p className="text-[11px] pw-faint mt-2">Tip: export your data first if you want a copy.</p>
          </div>
        </div>
      )}
    </div>
  );
}
