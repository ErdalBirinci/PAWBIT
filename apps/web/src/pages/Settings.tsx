import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
import { api, API_BASE, authHeaders, errorMessage } from '../lib/api';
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
  const { me, refresh, toast, setMe, theme, setTheme, locale, setLocale, logout, t } = useApp();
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

  if (!me) return <PageLoader label={t('settings.loading')} />;

  const user = me.user as any;
  const profile = me.profile as any;
  const features = (me.features || {}) as any;
  const devBilling = !!features.devBilling;

  async function patchSettings(patch: Record<string, any>, key: string, okMessage = t('settings.toast.settingsSaved')): Promise<boolean> {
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
      toast(t('settings.toast.profileSaved'), 'success');
      await refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPw !== confirmPw) { toast(t('settings.toast.passwordMismatch'), 'error'); return; }
    if (newPw.length < 10) { toast(t('settings.toast.passwordTooShort'), 'error'); return; }
    setBusy('password');
    try {
      await api('/auth/account/password', { body: { currentPassword: curPw, newPassword: newPw } });
      setCurPw(''); setNewPw(''); setConfirmPw('');
      toast(t('settings.toast.passwordChanged'), 'success');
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
        toast(t('settings.toast.emailAlreadyVerified'), 'success');
        await refresh();
      } else if (res.devVerificationUrl) {
        toast(t('settings.toast.verificationLink', { url: res.devVerificationUrl }), 'info', t('settings.toast.verificationEmailTitle'));
      } else {
        toast(t('settings.toast.verificationSent'), 'success');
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
      toast(t('settings.toast.signedOut', { name: name || t('settings.toast.deviceFallback') }), 'success');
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
      const res = await fetch(`${API_BASE}/api/auth/account/export`, { credentials: 'include', headers: authHeaders() });
      if (!res.ok) {
        let msg = t('settings.toast.exportError');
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
      toast(t('settings.toast.exported'), 'success');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function deleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (delConfirm !== 'DELETE') { toast(t('settings.toast.typeDelete'), 'error'); return; }
    setDelBusy(true);
    try {
      await api('/auth/account', { method: 'DELETE', body: { password: delPw } });
      setMe(null);
      toast(t('settings.toast.accountDeleted'), 'info');
      navigate('/');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setDelBusy(false);
    }
  }

  async function saveExtSites() {
    const ok = await patchSettings({ extension_excluded_sites: extSites.slice(0, 2000) }, 'ext-sites', t('settings.toast.excludedSaved'));
    if (ok) setExtSitesDirty(false);
  }

  const tzOptions: string[] = expandedTz
    ? Array.from(new Set([...TIMEZONES, 'UTC']))
    : Array.from(new Set([timezone, 'UTC', 'Europe/Helsinki', 'Europe/Istanbul', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney']));

  const b = (k: string) => !!s[k];

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow={t('settings.eyebrow')}
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
      />

      <Tabs
        className="mb-5"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'account', label: t('settings.tab.account'), icon: <User size={14} /> },
          { id: 'appearance', label: t('settings.tab.appearance'), icon: <Palette size={14} /> },
          { id: 'privacy', label: t('settings.tab.privacy'), icon: <Shield size={14} /> },
          { id: 'ai', label: t('settings.tab.ai'), icon: <Bot size={14} /> },
          { id: 'voice', label: t('settings.tab.voice'), icon: <Volume2 size={14} /> },
          { id: 'extension', label: t('settings.tab.extension'), icon: <Puzzle size={14} /> },
          { id: 'devices', label: t('settings.tab.devices'), icon: <MonitorSmartphone size={14} /> },
          { id: 'data', label: t('settings.tab.data'), icon: <Download size={14} /> },
        ]}
      />

      {/* ── Account ─────────────────────────────────────────────── */}
      {tab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <form className="pw-card p-5 space-y-4" onSubmit={saveProfile}>
            <h2 className="font-display font-semibold text-xl flex items-center gap-2"><User size={18} className="text-[var(--lav)]" /> {t('settings.profile')}</h2>
            <Field label={t('settings.displayName')} htmlFor="set-name" hint={t('settings.displayNameHint')}>
              <input id="set-name" className="pw-input" value={displayName} maxLength={30} minLength={1} required onChange={(e) => { setDisplayName(e.target.value); setProfileDirty(true); }} />
            </Field>
            <Field label={t('settings.bio')} htmlFor="set-bio" hint={t('settings.bioHint', { count: bio.length })}>
              <textarea id="set-bio" className="pw-textarea" rows={3} maxLength={280} value={bio} onChange={(e) => { setBio(e.target.value); setProfileDirty(true); }} placeholder={t('settings.bioPlaceholder')} />
            </Field>
            <Field label={t('settings.timezone')} htmlFor="set-tz" hint={t('settings.timezoneHint')}>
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
            {!expandedTz && <button type="button" className="text-xs font-bold text-[var(--lav)] text-left hover:underline" onClick={() => setExpandedTz(true)}>{t('settings.showAllTimezones', { count: TIMEZONES.length })}</button>}
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] pw-faint">{t('settings.accountMeta', { id: user.id?.slice(0, 8), role: user.role })}</span>
              <button type="submit" className="pw-btn" disabled={busy === 'profile'}><Save size={15} /> {busy === 'profile' ? t('settings.saving') : t('settings.saveProfile')}</button>
            </div>
          </form>

          <div className="space-y-5">
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl flex items-center gap-2 mb-3"><Mail size={18} className="text-[var(--sky)]" /> {t('settings.email')}</h2>
              <div className="pw-panel p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold break-all">{user.email}</span>
                <Pill tone={user.emailVerified ? 'mint' : 'gold'}>{user.emailVerified ? <><Check size={11} /> {t('settings.verified')}</> : t('settings.notVerified')}</Pill>
              </div>
              {!user.emailVerified && (
                <>
                  <p className="text-xs pw-muted mt-2 leading-relaxed">
                    {features.emailMode === 'console'
                      ? t('settings.emailConsoleNote')
                      : t('settings.emailCheckInbox')}
                  </p>
                  {devBilling && <p className="text-[11px] pw-faint mt-1">{t('settings.devEmailMode', { mode: features.emailMode })}</p>}
                  <button className="pw-btn pw-btn-secondary pw-btn-sm mt-3" onClick={resendEmail} disabled={busy === 'resend'}>
                    {busy === 'resend' ? <Spinner size={13} /> : <Mail size={14} />} {t('settings.resendVerification')}
                  </button>
                </>
              )}
            </div>

            <form className="pw-card p-5 space-y-4" onSubmit={changePassword}>
              <h2 className="font-display font-semibold text-xl flex items-center gap-2"><KeyRound size={18} className="text-[var(--gold)]" /> {t('settings.changePassword')}</h2>
              <Field label={t('settings.currentPassword')} htmlFor="pw-cur">
                <input id="pw-cur" type="password" className="pw-input" autoComplete="current-password" value={curPw} onChange={(e) => setCurPw(e.target.value)} required />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t('settings.newPassword')} htmlFor="pw-new" hint={t('settings.newPasswordHint')}>
                  <input id="pw-new" type="password" className="pw-input" autoComplete="new-password" minLength={10} value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
                </Field>
                <Field label={t('settings.repeatNewPassword')} htmlFor="pw-confirm">
                  <input id="pw-confirm" type="password" className="pw-input" autoComplete="new-password" minLength={10} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} required />
                </Field>
              </div>
              <p className="text-[11px] pw-faint">{t('settings.passwordSafety')}</p>
              <button type="submit" className="pw-btn pw-btn-secondary" disabled={busy === 'password'}>{busy === 'password' ? <Spinner size={15} /> : <KeyRound size={15} />} {t('settings.updatePassword')}</button>
            </form>

            <div className="pw-card p-4 flex items-center justify-between gap-3">
              <div><p className="font-bold text-sm">{t('settings.signOutAppTitle')}</p><p className="text-xs pw-muted">{t('settings.signOutAppDesc')}</p></div>
              <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => { navigate('/'); void logout(); }}><LogOut size={14} /> {t('settings.signOut')}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Appearance ──────────────────────────────────────────── */}
      {tab === 'appearance' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5 items-start">
          <div className="space-y-5">
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl flex items-center gap-2 mb-1"><Sun size={18} className="text-[var(--gold)]" /> {t('settings.theme')}</h2>
              <p className="text-sm pw-muted mb-4">{t('settings.themeHint')}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['dark', 'light'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTheme(mode)}
                    className="pw-card p-4 text-left transition-transform hover:-translate-y-0.5"
                    style={{ borderColor: theme === mode ? 'var(--lav)' : 'var(--border)', boxShadow: theme === mode ? '0 0 0 2px rgba(139,108,255,.28)' : undefined }}
                    aria-pressed={theme === mode}
                  >
                    <div className="rounded-xl h-20 mb-3 relative overflow-hidden border" style={{ background: mode === 'dark' ? 'linear-gradient(140deg,#17132e,#241c48)' : 'linear-gradient(140deg,#fff7ec,#ffe9f1)', borderColor: 'rgba(128,128,128,.25)' }}>
                      <span className="absolute left-3 top-3 w-10 h-2.5 rounded-full" style={{ background: mode === 'dark' ? '#8B6CFF' : '#FF7FA3' }} />
                      <span className="absolute left-3 top-8 w-20 h-2 rounded-full" style={{ background: mode === 'dark' ? 'rgba(255,255,255,.25)' : 'rgba(60,40,80,.25)' }} />
                      <span className="absolute right-3 bottom-3 w-10 h-10 rounded-2xl" style={{ background: mode === 'dark' ? 'linear-gradient(135deg,#8B6CFF,#6FE7C8)' : 'linear-gradient(135deg,#FFD166,#FF8FB8)' }} />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-display font-semibold text-lg flex items-center gap-2">{mode === 'dark' ? <Moon size={16} /> : <Sun size={16} />} {mode === 'dark' ? t('settings.themeDark') : t('settings.themeLight')}</span>
                      {theme === mode && <span className="w-6 h-6 rounded-full grid place-items-center bg-[var(--primary)] text-white"><Check size={14} /></span>}
                    </div>
                    <p className="text-xs pw-muted mt-1">{mode === 'dark' ? t('settings.themeDarkDesc') : t('settings.themeLightDesc')}</p>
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
                    toast(t('settings.appearanceSaved'), 'success');
                    await refresh();
                  } catch (err) { toast(errorMessage(err), 'error'); } finally { setBusy(null); }
                }}
              >
                {busy === 'appearance' ? <Spinner size={14} /> : <Save size={14} />} {t('settings.saveAppearance')}
              </button>
              {profile?.theme && profile.theme !== theme && <p className="text-[11px] pw-faint mt-2">{t('settings.appearanceMismatch', { current: theme, saved: profile.theme })}</p>}
            </div>

            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl flex items-center gap-2 mb-1"><Globe size={18} className="text-[var(--mint)]" /> {t('settings.language')}</h2>
              <p className="text-sm pw-muted mb-4">{t('settings.languageHint')}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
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
            <p className="pw-eyebrow mb-2">{t('settings.livePreview')}</p>
            <div className="pw-game-stage !h-auto !min-h-[230px] !p-5 mb-3">
              <PetCanvas characterId={sampleCharacter.id} stage="adult" branchId="care" size={150} title={sampleCharacter.name} />
              <p className="font-display font-semibold text-xl mt-1">{sampleCharacter.name}</p>
              <p className="text-xs pw-muted">{sampleCharacter.title}</p>
            </div>
            <div className="flex justify-center gap-2">
              <span className="pw-chip pw-chip-lav">{t('settings.swatchPrimary')}</span>
              <span className="pw-chip pw-chip-mint">{t('settings.swatchMint')}</span>
              <span className="pw-chip pw-chip-gold">{t('settings.swatchGold')}</span>
              <span className="pw-chip pw-chip-pink">{t('settings.swatchPink')}</span>
            </div>
            <p className="text-xs pw-muted mt-3">{t('settings.offlineNote')}</p>
          </div>
        </div>
      )}

      {/* ── Privacy ─────────────────────────────────────────────── */}
      {tab === 'privacy' && (
        <div className="space-y-5 max-w-3xl">
          <div className="pw-card p-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-semibold text-lg">{t('settings.discoverableTitle')}</h2>
              <p className="text-sm pw-muted mt-1">{t('settings.discoverableDesc')}</p>
            </div>
            <Toggle
              checked={!!profile?.discoverable}
              disabled={busy === 'discoverable'}
              onChange={async (v) => {
                setBusy('discoverable');
                try {
                  await api('/auth/account/profile', { method: 'PATCH', body: { discoverable: v } });
                  toast(v ? t('settings.discoverableOn') : t('settings.discoverableOff'), 'success');
                  await refresh();
                } catch (err) { toast(errorMessage(err), 'error'); } finally { setBusy(null); }
              }}
              label={t('settings.allowDiscovery')}
            />
          </div>

          <div className="pw-card p-5 space-y-4">
            <h2 className="font-display font-semibold text-lg">{t('settings.analyticsTitle')}</h2>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-bold text-sm">{t('settings.analyticsItem')}</p>
                <p className="text-sm pw-muted mt-1">{t('settings.analyticsDesc')}</p>
              </div>
              <Toggle
                checked={b('analytics_opt_in')}
                disabled={busy === 'analytics_opt_in'}
                onChange={(v) => patchSettings({ analytics_opt_in: v }, 'analytics_opt_in', v ? t('settings.analyticsSavedOn') : t('settings.analyticsSavedOff'))}
                label={t('settings.allowAnalytics')}
              />
            </div>
            <div className="flex items-start justify-between gap-4 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
              <div>
                <p className="font-bold text-sm">{t('settings.productEmails')}</p>
                <p className="text-sm pw-muted mt-1">{t('settings.productEmailsDesc')}</p>
              </div>
              <Toggle
                checked={b('email_opt_in')}
                disabled={busy === 'email_opt_in'}
                onChange={(v) => patchSettings({ email_opt_in: v }, 'email_opt_in', v ? t('settings.emailOptInSaved') : t('settings.emailOptInRemoved'))}
                label={t('settings.allowProductEmails')}
              />
            </div>
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-lg flex items-center gap-2"><Shield size={17} className="text-[var(--mint)]" /> {t('settings.collectTitle')}</h2>
            <ul className="text-sm pw-muted mt-2 space-y-1.5 leading-relaxed">
              <li>• <strong className="text-[var(--text)]">{t('settings.collectStoredLabel')}</strong> {t('settings.collectStoredText')}</li>
              <li>• <strong className="text-[var(--text)]">{t('settings.collectNeverLabel')}</strong> {t('settings.collectNeverText')}</li>
              <li>• <strong className="text-[var(--text)]">{t('settings.collectExtLabel')}</strong> {t('settings.collectExtText')}</li>
              <li>• {t('settings.collectDataTab')}</li>
            </ul>
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-lg">{t('settings.policiesTitle')}</h2>
            <p className="text-sm pw-muted mt-1">{t('settings.policiesIntro')} <a href="mailto:erdalbirinci@gmail.com" className="underline text-[var(--lav)]">erdalbirinci@gmail.com</a>{t('settings.policiesSuffix')}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3 text-sm">
              <Link to="/privacy" className="underline text-[var(--lav)]">{t('settings.privacyPolicy')}</Link>
              <Link to="/terms" className="underline text-[var(--lav)]">{t('settings.termsOfService')}</Link>
              <Link to="/cookies" className="underline text-[var(--lav)]">{t('settings.cookiePolicy')}</Link>
              <Link to="/accessibility" className="underline text-[var(--lav)]">{t('settings.accessibilityStatement')}</Link>
              <Link to="/contact" className="underline text-[var(--lav)]">{t('settings.contactDsa')}</Link>
            </div>
          </div>
        </div>
      )}

      {/* ── AI companion ────────────────────────────────────────── */}
      {tab === 'ai' && (
        <div className="space-y-5 max-w-3xl">
          <div className="pw-card p-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-semibold text-lg flex items-center gap-2"><Bot size={18} className="text-[var(--lav)]" /> {t('settings.aiChatTitle')}</h2>
              <p className="text-sm pw-muted mt-1">{t('settings.aiChatDesc')}</p>
            </div>
            <Toggle
              checked={b('ai_enabled')}
              disabled={busy === 'ai_enabled'}
              onChange={(v) => patchSettings({ ai_enabled: v }, 'ai_enabled', v ? t('settings.aiEnabledToast') : t('settings.aiDisabledToast'))}
              label={t('settings.enableAi')}
            />
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-lg mb-2">{t('settings.engineStatus')}</h2>
            <div className="space-y-2 text-sm">
              <div className="pw-panel p-3 flex items-center justify-between gap-3">
                <span className="pw-muted">{t('settings.unlockedProvider')}</span>
                <Pill tone={features.aiConfigured ? 'mint' : 'gold'}>{features.aiConfigured ? t('settings.configured') : t('settings.notConfigured')}</Pill>
              </div>
              <div className="pw-panel p-3 flex items-center justify-between gap-3">
                <span className="pw-muted">{t('settings.aiToggle')}</span>
                <Pill tone={features.aiEnabled ? 'mint' : 'default'}>{features.aiEnabled ? t('settings.on') : t('settings.off')}</Pill>
              </div>
              <div className="pw-panel p-3 flex items-center justify-between gap-3">
                <span className="pw-muted">{t('settings.dailyLimit')}</span>
                <Pill tone="lav">{t('settings.messagesPerDay', { count: me.entitlements?.aiDailyLimit ?? 20 })}</Pill>
              </div>
              <div className="pw-panel p-3 flex items-center justify-between gap-3">
                <span className="pw-muted">{t('settings.memoryDepth')}</span>
                <Pill>{t('settings.memoriesCount', { count: me.entitlements?.memoryDepth ?? 2 })}</Pill>
              </div>
            </div>
            <p className="text-xs pw-muted mt-3 leading-relaxed">
              {t('settings.aiFooter1')}<code>AI_API_KEY</code>{t('settings.aiFooter2')}<code>AI_BASE_URL</code>{t('settings.aiFooter3')}<code>AI_MODEL</code>{t('settings.aiFooter4')}
            </p>
            <p className="text-[11px] pw-faint mt-2">{t('settings.premiumLimit', { limit: me.entitlements?.tier === 'premium' ? t('settings.premiumLimitValuePremium') : t('settings.premiumLimitValueFree') })}</p>
          </div>
        </div>
      )}

      {/* ── Voice ───────────────────────────────────────────────── */}
      {tab === 'voice' && (
        <div className="space-y-5 max-w-3xl">
          <div className="pw-card p-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-semibold text-lg flex items-center gap-2"><Volume2 size={18} className="text-[var(--sky)]" /> {t('settings.voiceInteraction')}</h2>
              <p className="text-sm pw-muted mt-1">{t('settings.voiceDesc')}</p>
            </div>
            <Toggle
              checked={b('voice_enabled')}
              disabled={busy === 'voice_enabled'}
              onChange={(v) => patchSettings({ voice_enabled: v }, 'voice_enabled', v ? t('settings.voiceEnabledToast') : t('settings.voiceDisabledToast'))}
              label={t('settings.enableVoice')}
            />
          </div>
          <div className="pw-card p-5 space-y-4">
            <Field label={t('settings.voiceStyle')} htmlFor="voice-style" hint={t('settings.voiceStyleHint')}>
              <select id="voice-style" className="pw-select" value={String(s.voice_style || 'playful')} onChange={(e) => patchSettings({ voice_style: e.target.value }, 'voice_style')}>
                <option value="playful">{t('settings.stylePlayful')}</option>
                <option value="calm">{t('settings.styleCalm')}</option>
                <option value="bright">{t('settings.styleBright')}</option>
                <option value="deep">{t('settings.styleDeep')}</option>
              </select>
            </Field>
            <Field label={t('settings.speakingRate', { rate: Number(s.voice_rate ?? 1).toFixed(1) })} htmlFor="voice-rate">
              <input id="voice-rate" type="range" min={0.5} max={2} step={0.1} value={Number(s.voice_rate ?? 1)} onChange={(e) => setS((p) => ({ ...p, voice_rate: Number(e.target.value) }))} onPointerUp={saveSlider('voice_rate')} onKeyUp={saveSlider('voice_rate')} className="w-full accent-[var(--primary)]" />
            </Field>
            <Field label={t('settings.volume', { percent: Math.round(Number(s.voice_volume ?? 1) * 100) })} htmlFor="voice-volume">
              <input id="voice-volume" type="range" min={0} max={1} step={0.05} value={Number(s.voice_volume ?? 1)} onChange={(e) => setS((p) => ({ ...p, voice_volume: Number(e.target.value) }))} onPointerUp={saveSlider('voice_volume')} onKeyUp={saveSlider('voice_volume')} className="w-full accent-[var(--primary)]" />
            </Field>
            <p className="text-xs pw-muted">{t('settings.voiceSyncNote')}</p>
          </div>
        </div>
      )}

      {/* ── Extension ───────────────────────────────────────────── */}
      {tab === 'extension' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-5 items-start">
          <div className="space-y-5">
            <div className="pw-card p-5 space-y-4">
              <h2 className="font-display font-semibold text-xl flex items-center gap-2"><Puzzle size={18} className="text-[var(--gold)]" /> {t('settings.browserCompanion')}</h2>
              <p className="text-sm pw-muted leading-relaxed">
                {t('settings.browserCompanionDesc1')}<strong>{t('settings.browserCompanionDesc2')}</strong>{t('settings.browserCompanionDesc3')}
              </p>
              <div className="pw-panel p-3 space-y-1 text-xs pw-muted leading-relaxed">
                <p className="font-bold text-[var(--text)] text-sm mb-1">{t('settings.loadLocally')}</p>
                <p>{t('settings.loadStep1a')}<code>npm run build -w @pawbit/extension</code>{t('settings.loadStep1b')}<code>npm run build</code>{t('settings.loadStep1c')}</p>
                <p>{t('settings.loadStep2a')}<code>chrome://extensions</code>{t('settings.loadStep2b')}</p>
                <p>{t('settings.loadStep3a')}<code>apps/extension/dist</code>{t('settings.loadStep3b')}</p>
                <p>{t('settings.loadStep4')}</p>
              </div>
              <div className="flex items-start justify-between gap-4 pt-1">
                <div>
                  <p className="font-bold text-sm">{t('settings.overlayTitle')}</p>
                  <p className="text-xs pw-muted mt-0.5">{t('settings.overlayDesc')}</p>
                </div>
                <Toggle
                  checked={b('extension_overlay_enabled')}
                  disabled={busy === 'extension_overlay_enabled'}
                  onChange={(v) => patchSettings({ extension_overlay_enabled: v }, 'extension_overlay_enabled', t('settings.overlaySaved'))}
                  label={t('settings.showOverlay')}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t('settings.overlaySize')} htmlFor="ext-size">
                  <select id="ext-size" className="pw-select" value={String(s.extension_size || 'medium')} onChange={(e) => patchSettings({ extension_size: e.target.value }, 'extension_size')}>
                    <option value="small">{t('settings.sizeSmall')}</option>
                    <option value="medium">{t('settings.sizeMedium')}</option>
                    <option value="large">{t('settings.sizeLarge')}</option>
                  </select>
                </Field>
                <Field label={t('settings.overlayOpacity', { percent: Math.round(Number(s.extension_opacity ?? 1) * 100) })} htmlFor="ext-opacity">
                  <input id="ext-opacity" type="range" min={0.3} max={1} step={0.05} value={Number(s.extension_opacity ?? 1)} onChange={(e) => setS((p) => ({ ...p, extension_opacity: Number(e.target.value) }))} onPointerUp={saveSlider('extension_opacity')} onKeyUp={saveSlider('extension_opacity')} className="w-full accent-[var(--primary)] mt-2" />
                </Field>
              </div>
              <Field label={t('settings.overlayMovement')} htmlFor="ext-anim">
                <select id="ext-anim" className="pw-select" value={String(s.extension_anim_rate || 'normal')} onChange={(e) => patchSettings({ extension_anim_rate: e.target.value }, 'extension_anim_rate')}>
                  <option value="calm">{t('settings.moveCalm')}</option>
                  <option value="normal">{t('settings.moveNormal')}</option>
                  <option value="lively">{t('settings.moveLively')}</option>
                </select>
              </Field>
              <Field label={t('settings.excludedSites')} htmlFor="ext-sites" hint={t('settings.excludedHint')}>
                <textarea id="ext-sites" className="pw-textarea" rows={4} maxLength={2000} value={extSites} onChange={(e) => { setExtSites(e.target.value); setExtSitesDirty(true); }} placeholder={'mail.google.com\nbank.example.com'} />
              </Field>
              <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={saveExtSites} disabled={busy === 'ext-sites' || !extSitesDirty}>
                {busy === 'ext-sites' ? <Spinner size={14} /> : <Save size={14} />} {t('settings.saveExcluded')}
              </button>
            </div>
          </div>

          <div className="space-y-5">
            <div className="pw-card p-5 space-y-3">
              <h2 className="font-display font-semibold text-lg">{t('settings.progressNotifications')}</h2>
              <p className="text-xs pw-muted">{t('settings.progressDesc')}</p>
              {([
                ['notif_reminders', 'settings.notifRemindersTitle', 'settings.notifRemindersDesc'],
                ['notif_achievements', 'settings.notifAchievementsTitle', 'settings.notifAchievementsDesc'],
                ['notif_events', 'settings.notifEventsTitle', 'settings.notifEventsDesc'],
                ['notif_social', 'settings.notifSocialTitle', 'settings.notifSocialDesc'],
                ['notif_browser_greeting', 'settings.notifGreetingTitle', 'settings.notifGreetingDesc'],
              ] as const).map(([key, titleKey, descKey]) => (
                <div key={key} className="flex items-start justify-between gap-4 pw-panel p-3">
                  <div><p className="font-bold text-sm">{t(titleKey)}</p><p className="text-xs pw-muted mt-0.5">{t(descKey)}</p></div>
                  <Toggle checked={b(key)} disabled={busy === key || (key === 'notif_browser_greeting' && !b('extension_overlay_enabled'))} onChange={(v) => patchSettings({ [key]: v }, key)} label={t(titleKey)} />
                </div>
              ))}
              <p className="text-[11px] pw-faint">{t('settings.notifNote')}</p>
            </div>

            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-lg mb-2 flex items-center gap-2"><Sparkles size={16} className="text-[var(--lav)]" /> {t('settings.permissionsTitle')}</h2>
              <ul className="text-xs pw-muted space-y-1.5 leading-relaxed">
                <li>• <code>storage</code> — {t('settings.permStorage')}</li>
                <li>• <code>sidePanel</code> — {t('settings.permSidePanel')}</li>
                <li>• <code>notifications</code> — {t('settings.permNotifications')}</li>
                <li>• <code>alarms</code> — {t('settings.permAlarms')}</li>
                <li>• <code>activeTab</code> / <code>scripting</code> — {t('settings.permActiveTab')}</li>
                <li>• {t('settings.permSiteAccessBefore')}<code>localhost:8787</code>{t('settings.permSiteAccessAfter')}</li>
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
              <h2 className="font-display font-semibold text-xl flex items-center gap-2"><MonitorSmartphone size={18} className="text-[var(--mint)]" /> {t('settings.devicesTitle')}</h2>
              <p className="text-sm pw-muted mt-1">{t('settings.devicesDesc')}</p>
            </div>
            <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => devices.reload()}><Laptop size={14} /> {t('settings.refresh')}</button>
          </div>
          {devices.loading && !devices.data ? (
            <p className="text-sm pw-muted flex items-center gap-2"><Spinner size={14} /> {t('settings.loadingDevices')}</p>
          ) : devices.error ? (
            <ErrorBox message={devices.error} onRetry={devices.reload} />
          ) : (
            <div className="space-y-2.5">
              {((devices.data?.devices || []) as any[]).map((dv) => (
                <div key={dv.id} className="pw-panel p-3.5 flex flex-wrap items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl grid place-items-center bg-[var(--surface-3)] shrink-0" style={{ color: 'var(--lav)' }}><MonitorSmartphone size={18} /></span>
                  <div className="flex-1 min-w-[160px]">
                    <p className="font-bold text-sm flex items-center gap-2">{dv.name === 'Chrome browser' ? t('settings.deviceChrome') : dv.name === 'Web browser' ? t('settings.deviceWeb') : dv.name === 'Chrome Extension' ? t('settings.deviceExtension') : dv.name || t('settings.unknownDevice')} <span className="pw-chip !text-[10px] capitalize">{dv.kind || t('settings.webFallback')}</span>{dv.current && <Pill tone="mint" className="!text-[10px]"><Check size={10} /> {t('settings.thisDevice')}</Pill>}</p>
                    <p className="text-[11px] pw-faint mt-0.5">{t('settings.signedInAt', { created: new Date(dv.createdAt).toLocaleString(locale), lastUsed: new Date(dv.lastUsedAt).toLocaleString(locale), expires: new Date(dv.expiresAt).toLocaleDateString(locale) })}</p>
                  </div>
                  {dv.current ? (
                    <span className="text-[11px] pw-faint">{t('settings.useSignOut')}</span>
                  ) : (
                    <button className="pw-btn pw-btn-danger pw-btn-sm" onClick={() => revokeDevice(dv.id, dv.name)} disabled={busy === 'dev-' + dv.id}>
                      {busy === 'dev-' + dv.id ? <Spinner size={13} /> : <LogOut size={13} />} {t('settings.signOut')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          <p className="text-[11px] pw-faint mt-3">{t('settings.devicesFooter')}</p>
        </div>
      )}

      {/* ── Data & account ──────────────────────────────────────── */}
      {tab === 'data' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl flex items-center gap-2 mb-2"><Download size={18} className="text-[var(--sky)]" /> {t('settings.exportTitle')}</h2>
            <p className="text-sm pw-muted leading-relaxed">{t('settings.exportDesc')}</p>
            <button className="pw-btn mt-4" onClick={exportData} disabled={busy === 'export'}>
              {busy === 'export' ? <Spinner size={15} /> : <Download size={15} />} {t('settings.downloadData')}
            </button>
            <p className="text-[11px] pw-faint mt-2">{t('settings.exportNote')}</p>
          </div>

          <div className="pw-card p-5" style={{ borderColor: 'rgba(255,120,150,.4)' }}>
            <h2 className="font-display font-semibold text-xl flex items-center gap-2 mb-2 text-[var(--danger)]"><AlertTriangle size={18} /> {t('settings.deleteTitle')}</h2>
            <p className="text-sm pw-muted leading-relaxed">{t('settings.deleteDesc')}</p>
            <form className="space-y-3 mt-4" onSubmit={deleteAccount}>
              <Field label={t('settings.confirmPassword')} htmlFor="del-pw">
                <input id="del-pw" type="password" className="pw-input" autoComplete="current-password" value={delPw} onChange={(e) => setDelPw(e.target.value)} required />
              </Field>
              <Field label={t('settings.typeDelete')} htmlFor="del-confirm">
                <input id="del-confirm" className="pw-input" value={delConfirm} onChange={(e) => setDelConfirm(e.target.value)} placeholder="DELETE" autoComplete="off" required />
              </Field>
              <button type="submit" className="pw-btn pw-btn-danger" disabled={delBusy || delConfirm !== 'DELETE' || !delPw}>
                {delBusy ? <Spinner size={15} /> : <Trash2 size={15} />} {t('settings.deleteButton')}
              </button>
            </form>
            <p className="text-[11px] pw-faint mt-2">{t('settings.deleteTip')}</p>
          </div>
        </div>
      )}
    </div>
  );
}
