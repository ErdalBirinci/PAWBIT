import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Check,
  ClipboardList,
  CreditCard,
  Flag,
  Gamepad2,
  PawPrint,
  RefreshCw,
  Save,
  Search,
  Settings as SettingsIcon,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { ErrorBox, Field, PageHeader, PageLoader, Pill, Spinner, Tabs, Toggle } from '../components/ui';
import { PetCanvas } from '../components/PetCanvas';
import { formatRelative } from '../lib/i18n';

type AdminTab = 'overview' | 'users' | 'catalogue' | 'settings' | 'reports' | 'subscriptions' | 'audit';

export default function Admin() {
  const { me, toast, t } = useApp();
  const [tab, setTab] = useState<AdminTab>('overview');
  const role = me?.user?.role;

  if (role !== 'admin') {
    return (
      <div className="pw-page">
        <div className="pw-card p-8 text-center max-w-lg mx-auto">
          <ShieldAlert size={30} className="mx-auto text-[var(--gold)] mb-3" />
          <h1 className="font-display font-semibold text-2xl">{t('admin.accessTitle')}</h1>
          <p className="pw-muted text-sm mt-2">{t('admin.accessBody')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow={t('admin.eyebrow')}
        title={t('admin.title')}
        subtitle={t('admin.subtitle')}
        actions={<Pill tone="gold"><ShieldAlert size={12} /> {t('admin.signedIn')}</Pill>}
      />

      <Tabs
        className="mb-5"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: t('admin.tabOverview'), icon: <BarChart3 size={14} /> },
          { id: 'users', label: t('admin.tabUsers'), icon: <Users size={14} /> },
          { id: 'catalogue', label: t('admin.tabCatalogue'), icon: <BookOpen size={14} /> },
          { id: 'settings', label: t('admin.tabSettings'), icon: <SettingsIcon size={14} /> },
          { id: 'reports', label: t('admin.tabReports'), icon: <Flag size={14} /> },
          { id: 'subscriptions', label: t('admin.tabSubscriptions'), icon: <CreditCard size={14} /> },
          { id: 'audit', label: t('admin.tabAudit'), icon: <ClipboardList size={14} /> },
        ]}
      />

      {tab === 'overview' && <OverviewTab />}
      {tab === 'users' && <UsersTab onToast={toast} />}
      {tab === 'catalogue' && <CatalogueTab />}
      {tab === 'settings' && <SettingsTab onToast={toast} />}
      {tab === 'reports' && <ReportsTab onToast={toast} />}
      {tab === 'subscriptions' && <SubscriptionsTab />}
      {tab === 'audit' && <AuditTab />}
    </div>
  );
}

// ── Overview ────────────────────────────────────────────────────────────
function OverviewTab() {
  const { t, locale } = useApp();
  const q = useAsync<any>(() => api('/admin/overview'), []);
  if (q.loading && !q.data) return <PageLoader label={t('admin.loadingOverview')} />;
  if (q.error && !q.data) return <ErrorBox message={q.error} onRetry={q.reload} />;
  const d = q.data;
  const u = d.users || {};
  const p = d.pets || {};
  const g = d.gameplay || {};
  const byChar: [string, number][] = Array.isArray(p.byCharacter)
    ? p.byCharacter.map((r: any) => [String(r.character_id ?? r.id ?? 'unknown'), Number(r.c ?? r.count ?? 0)] as [string, number])
    : Object.entries(p.byCharacter || {}).map(([k, v]: [string, any]) => [k, typeof v === 'number' ? v : Number(v?.c ?? 0)] as [string, number]);
  const analytics: any[] = d.analytics || [];
  const topGames: any[] = g.topGames || [];
  const evolutionsCount = Array.isArray(g.evolutions)
    ? g.evolutions.reduce((sum: number, x: any) => sum + Number(x?.c ?? x?.count ?? 0), 0)
    : Number(g.evolutions || 0);
  const byCharSorted = [...byChar].sort((a, b) => b[1] - a[1]);
  const byCharMax = Math.max(...byCharSorted.map(([, c]) => c), 1);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<Users size={18} />} color="var(--lav)" label={t('admin.totalUsers')} value={u.total ?? 0} sub={t('admin.verifiedDisabled', { verified: u.verified ?? 0, disabled: u.disabled ?? 0 })} />
        <StatCard icon={<Activity size={18} />} color="var(--mint)" label={t('admin.activeUsers7d')} value={u.active7d ?? 0} sub={t('admin.new7d', { n: u.new7d ?? 0 })} />
        <StatCard icon={<PawPrint size={18} />} color="var(--pink)" label={t('admin.pets')} value={p.total ?? 0} sub={t('admin.eggsAdults', { eggs: p.eggs ?? 0, adults: p.adults ?? 0 })} />
        <StatCard icon={<Gamepad2 size={18} />} color="var(--gold)" label={t('admin.gamesPlayed')} value={g.gamesPlayed ?? 0} sub={t('admin.careActions', { n: g.careActions ?? 0 })} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<CreditCard size={18} />} color="var(--sky)" label={t('admin.activeSubscriptions')} value={g.activeSubscriptions ?? 0} sub={t('admin.premiumMembers')} />
        <StatCard icon={<PawPrint size={18} />} color="var(--primary)" label={t('admin.evolutions')} value={evolutionsCount} sub={t('admin.stageChanges')} />
        <StatCard icon={<Activity size={18} />} color="var(--lav)" label={t('admin.aiChats30d')} value={g.aiChats30d ?? 0} sub={t('admin.aiMessages')} />
        <StatCard icon={<Flag size={18} />} color="var(--danger)" label={t('admin.openReports')} value={g.openReports ?? 0} sub={t('admin.waitingReview')} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="pw-card p-5">
          <h2 className="font-display font-semibold text-lg mb-3">{t('admin.companionsBySpecies')}</h2>
          {byCharSorted.length === 0 ? <p className="pw-muted text-sm">{t('admin.noCompanions')}</p> : (
            <div className="space-y-2">
              {byCharSorted.map(([id, count]) => (
                <div key={id}>
                  <div className="flex justify-between text-xs font-bold mb-1"><span className="capitalize">{id.replace(/-/g, ' ')}</span><span>{count}</span></div>
                  <div className="pw-bar" style={{ height: 7 }}><div className="pw-bar-fill" style={{ width: `${(count / byCharMax) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pw-card p-5">
          <h2 className="font-display font-semibold text-lg mb-3">{t('admin.mostPlayedGames')}</h2>
          {topGames.length === 0 ? <p className="pw-muted text-sm">{t('admin.noGameSessions')}</p> : (
            <div className="space-y-2">
              {topGames.map((row: any, i: number) => {
                const id = row.game_id || row.id || row.gameId || row.game || row[0] || `game-${i}`;
                const count = row.plays ?? row.count ?? row.c ?? row[1] ?? 0;
                return (
                  <div key={String(id)} className="pw-panel p-2.5 flex items-center justify-between text-sm">
                    <span className="font-bold capitalize">#{i + 1} {String(id).replace(/-/g, ' ')}</span>
                    <span className="pw-chip">{Number(count) === 1 ? t('admin.gamePlays', { n: count }) : t('admin.gamePlaysPlural', { n: count })}{row.best != null ? ` · ${t('admin.gameBest', { n: row.best })}` : ''}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="pw-card p-5">
          <h2 className="font-display font-semibold text-lg mb-3">{t('admin.trackedAnalytics')}</h2>
          {analytics.length === 0 ? <p className="pw-muted text-sm">{t('admin.noAnalytics')}</p> : (
            <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
              {analytics.map((a: any) => (
                <div key={a.name} className="pw-panel p-2 flex items-center justify-between text-sm">
                  <span className="truncate mr-2">{a.name}</span>
                  <span className="pw-chip shrink-0">{a.c}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {Array.isArray(d.registrations) && d.registrations.length > 0 && (
        <div className="pw-card p-5">
          <h2 className="font-display font-semibold text-lg mb-3">{t('admin.recentRegistrations')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {d.registrations.slice(-14).map((r: any, i: number) => {
              const dayNum = Number(r.day ?? r.date);
              const label = Number.isFinite(dayNum) && dayNum > 1_000_000_000 ? new Date(dayNum < 1e12 ? dayNum * 1000 : dayNum).toLocaleDateString(locale) : String(r.day ?? r.date ?? r.label ?? i);
              return <div key={i} className="pw-panel p-2 text-xs flex justify-between"><span className="pw-muted">{label}</span><span className="font-bold">{r.c ?? r.count ?? r.users ?? 0}</span></div>;
            })}
          </div>
        </div>
      )}

      <div className="pw-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs pw-muted">
        <span>{t('admin.environment', { env: d.server?.nodeEnv || t('admin.unknown'), ai: d.server?.aiConfigured ? t('admin.configured') : t('admin.localPersonaOnly'), stripe: d.server?.stripeConfigured ? t('admin.configured') : t('admin.notConfigured'), email: d.server?.emailMode || 'console' })}</span>
        <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => q.reload()} disabled={q.loading}><RefreshCw size={13} className={q.loading ? 'animate-spin' : ''} /> {t('admin.refreshData')}</button>
      </div>
    </div>
  );
}

function StatCard({ icon, color, label, value, sub }: { icon: React.ReactNode; color: string; label: string; value: any; sub?: string }) {
  return (
    <div className="pw-card p-4">
      <div className="flex items-center justify-between">
        <p className="pw-eyebrow !text-[10px]">{label}</p>
        <span className="w-8 h-8 rounded-xl grid place-items-center" style={{ background: 'var(--surface-3)', color }}>{icon}</span>
      </div>
      <p className="font-display font-semibold text-3xl mt-1.5">{value}</p>
      {sub && <p className="text-[11px] pw-faint mt-0.5">{sub}</p>}
    </div>
  );
}

// ── Users ───────────────────────────────────────────────────────────────
function UsersTab({ onToast }: { onToast: (m: string, t?: any) => void }) {
  const { t, locale } = useApp();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim()), 300);
    return () => window.clearTimeout(id);
  }, [query]);
  const q = useAsync<any>(() => api(`/admin/users?q=${encodeURIComponent(debounced)}`), [debounced]);

  async function update(id: string, body: Record<string, any>, label: string) {
    setBusy(id);
    try {
      await api(`/admin/users/${id}`, { method: 'PATCH', body });
      onToast(label, 'success');
      q.reload();
    } catch (err) {
      onToast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  const users: any[] = q.data?.users || [];

  return (
    <div className="pw-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display font-semibold text-xl">{t('admin.usersTitle')}</h2>
          <p className="text-sm pw-muted">{t('admin.usersSub')}</p>
        </div>
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 pw-faint" />
          <input className="pw-input !pl-9 !w-64" placeholder={t('admin.searchUsersPh')} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t('admin.searchUsers')} />
        </div>
      </div>
      {q.loading && !q.data ? <p className="text-sm pw-muted flex items-center gap-2"><Spinner size={14} /> {t('admin.loadingUsers')}</p> : q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide pw-faint border-b" style={{ borderColor: 'var(--border)' }}>
                <th className="py-2 pr-3">{t('admin.colUser')}</th>
                <th className="py-2 pr-3">{t('admin.colJoined')}</th>
                <th className="py-2 pr-3">{t('admin.colPets')}</th>
                <th className="py-2 pr-3">{t('admin.colRole')}</th>
                <th className="py-2 pr-3">{t('admin.colTier')}</th>
                <th className="py-2 pr-3">{t('admin.colStatus')}</th>
                <th className="py-2">{t('admin.colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b last:border-0 align-middle" style={{ borderColor: 'var(--border)' }}>
                  <td className="py-2.5 pr-3">
                    <p className="font-bold">{u.displayName}</p>
                    <p className="text-[11px] pw-muted">{u.email} {u.emailVerified ? <span className="text-[var(--mint)]">{t('admin.verified')}</span> : <span className="pw-faint">{t('admin.unverified')}</span>}</p>
                  </td>
                  <td className="py-2.5 pr-3 text-xs pw-muted whitespace-nowrap">{new Date(u.createdAt).toLocaleDateString(locale)}<br /><span className="pw-faint">{u.activeSessions === 1 ? t('admin.sessions', { n: u.activeSessions }) : t('admin.sessionsPlural', { n: u.activeSessions })}</span></td>
                  <td className="py-2.5 pr-3 font-bold">{u.petCount}</td>
                  <td className="py-2.5 pr-3">
                    <select className="pw-select !py-1 !px-2 !pr-7 !w-auto text-xs" value={u.role} disabled={!!busy} onChange={(e) => update(u.id, { role: e.target.value }, t('admin.toastRole', { name: u.displayName, role: e.target.value === 'admin' ? t('admin.roleAdmin') : e.target.value === 'moderator' ? t('admin.roleModerator') : t('admin.roleUser') }))} aria-label={t('admin.roleFor', { name: u.displayName })}>
                      <option value="user">{t('admin.roleUser')}</option>
                      <option value="moderator">{t('admin.roleModerator')}</option>
                      <option value="admin">{t('admin.roleAdmin')}</option>
                    </select>
                  </td>
                  <td className="py-2.5 pr-3">
                    <select className="pw-select !py-1 !px-2 !pr-7 !w-auto text-xs" value={u.tier || 'free'} disabled={!!busy} onChange={(e) => update(u.id, { tier: e.target.value }, t('admin.toastTier', { name: u.displayName, tier: e.target.value === 'premium' ? t('admin.tierPremium') : t('admin.tierFree') }))} aria-label={t('admin.planFor', { name: u.displayName })}>
                      <option value="free">{t('admin.tierFree')}</option>
                      <option value="premium">{t('admin.tierPremium')}</option>
                    </select>
                  </td>
                  <td className="py-2.5 pr-3">{u.disabled ? <Pill tone="gold">{t('admin.disabled')}</Pill> : <Pill tone="mint">{t('admin.active')}</Pill>}</td>
                  <td className="py-2.5">
                    <button className={`pw-btn pw-btn-sm ${u.disabled ? 'pw-btn-mint' : 'pw-btn-danger'}`} disabled={!!busy} onClick={() => update(u.id, { disabled: !u.disabled }, u.disabled ? t('admin.toastEnabled', { name: u.displayName }) : t('admin.toastDisabled', { name: u.displayName }))}>
                      {busy === u.id ? <Spinner size={13} /> : null} {u.disabled ? t('admin.enable') : t('admin.disable')}
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr><td colSpan={7} className="py-6 text-center pw-muted">{t('admin.noUsersMatch', { query: debounced })}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Catalogue ───────────────────────────────────────────────────────────
function CatalogueTab() {
  const { t } = useApp();
  const q = useAsync<any>(() => api('/admin/catalogue'), []);
  if (q.loading && !q.data) return <PageLoader label={t('admin.loadingCatalogue')} />;
  if (q.error && !q.data) return <ErrorBox message={q.error} onRetry={q.reload} />;
  const d = q.data;
  const characters: any[] = d.characters || [];
  const foods: any[] = d.foods || [];
  const items: any[] = d.items || [];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<PawPrint size={18} />} color="var(--pink)" label={t('admin.characters')} value={d.counts?.characters ?? characters.length} />
        <StatCard icon={<BookOpen size={18} />} color="var(--mint)" label={t('admin.foods')} value={d.counts?.foods ?? foods.length} />
        <StatCard icon={<BookOpen size={18} />} color="var(--lav)" label={t('admin.items')} value={d.counts?.items ?? items.length} />
        <StatCard icon={<Gamepad2 size={18} />} color="var(--gold)" label={t('admin.miniGames')} value={d.counts?.games ?? 10} />
      </div>
      <div className="pw-card p-5">
        <h2 className="font-display font-semibold text-xl mb-1">{t('admin.companionSpecies')}</h2>
        <p className="text-sm pw-muted mb-4">{t('admin.catalogueNote')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {characters.map((c: any) => (
            <div key={c.id} className="pw-panel p-3 flex items-center gap-3">
              <div className="w-16 h-16 rounded-2xl grid place-items-center shrink-0 bg-[var(--surface)]">
                <PetCanvas characterId={c.id} stage="adult" branchId="care" size={56} particles={false} title={c.name} />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm">{c.name} <span className="pw-faint font-normal">· {c.id}</span></p>
                <p className="text-[11px] pw-muted mt-0.5">{c.species} · {c.title || c.rarity}</p>
                <p className="text-[11px] pw-faint mt-0.5 line-clamp-2" title={typeof c.ability === 'string' ? c.ability : c.ability?.description}>{typeof c.ability === 'string' ? c.ability : c.ability?.name}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="pw-card p-5">
          <h2 className="font-display font-semibold text-lg mb-2">{t('admin.foodsCount', { n: foods.length })}</h2>
          <div className="flex flex-wrap gap-1.5 max-h-[260px] overflow-y-auto pr-1">
            {foods.map((f: any) => <span key={f.id} className="pw-chip !text-[11px]">{f.name} <span className="pw-faint">· {f.category}</span></span>)}
          </div>
        </div>
        <div className="pw-card p-5">
          <h2 className="font-display font-semibold text-lg mb-2">{t('admin.itemsCount', { n: items.length })}</h2>
          <div className="flex flex-wrap gap-1.5 max-h-[260px] overflow-y-auto pr-1">
            {items.map((it: any) => <span key={it.id} className="pw-chip !text-[11px]">{it.name} <span className="pw-faint">· {it.category}</span></span>)}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Platform settings ───────────────────────────────────────────────────
function SettingsTab({ onToast }: { onToast: (m: string, t?: any) => void }) {
  const { t } = useApp();
  const q = useAsync<any>(() => api('/admin/settings'), []);
  const [vals, setVals] = useState<Record<string, any>>({});
  const [original, setOriginal] = useState<Record<string, any>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (q.data?.settings) {
      const next: Record<string, any> = {};
      Object.entries(q.data.settings).forEach(([k, v]: [string, any]) => { next[k] = v?.value ?? ''; });
      setVals(next);
      setOriginal(next);
    }
  }, [q.data]);

  if (q.loading && !q.data) return <PageLoader label={t('admin.loadingSettings')} />;
  if (q.error && !q.data) return <ErrorBox message={q.error} onRetry={q.reload} />;
  const settings: Record<string, any> = q.data?.settings || {};
  const isBoolDef = (def: any) => def?.type === 'boolean';
  const isNumDef = (def: any) => def?.type === 'number' || typeof def?.value === 'number';
  const changed: Record<string, any> = {};
  Object.keys(settings).forEach((k) => {
    const v = vals[k];
    const o = original[k];
    if (isBoolDef(settings[k]) ? v !== o : String(v ?? '') !== String(o ?? '')) changed[k] = v;
  });
  const hasChanges = Object.keys(changed).length > 0;

  async function save() {
    if (!hasChanges) return;
    setBusy(true);
    try {
      const body: Record<string, any> = {};
      Object.entries(changed).forEach(([k, v]) => {
        const def = settings[k];
        if (isBoolDef(def)) body[k] = !!v;
        else if (isNumDef(def)) body[k] = Number(v);
        else body[k] = String(v);
      });
      const res = await api<any>('/admin/settings', { method: 'PATCH', body });
      const saved = res?.changed && typeof res.changed === 'object' ? Object.keys(res.changed).length : typeof res?.changed === 'number' ? res.changed : null;
      onToast(saved != null ? (saved === 1 ? t('admin.toastSettingsCount', { n: saved }) : t('admin.toastSettingsCountPlural', { n: saved })) : t('admin.toastSettingsSaved'), 'success');
      setVals((p) => ({ ...p, ...body }));
      setOriginal((o) => ({ ...o, ...body }));
      q.reload();
    } catch (err) {
      onToast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pw-card p-5 max-w-2xl">
      <h2 className="font-display font-semibold text-xl mb-1">{t('admin.tabSettings')}</h2>
      <p className="text-sm pw-muted mb-4">{q.data?.note || t('admin.settingsFallback')}</p>
      <div className="space-y-4">
        {Object.entries(settings).map(([key, def]: [string, any]) => {
          if (isBoolDef(def)) {
            return (
              <div key={key} className="flex items-start justify-between gap-4 pw-panel p-3">
                <div><p className="font-bold text-sm">{def.label || key}</p><p className="text-[11px] pw-faint">{t('admin.toggleHint', { key })}</p></div>
                <Toggle checked={!!vals[key]} disabled={busy} onChange={(v) => setVals((p) => ({ ...p, [key]: v }))} label={def.label || key} />
              </div>
            );
          }
          const num = isNumDef(def);
          return (
            <Field key={key} label={def?.label || key} htmlFor={`adm-${key}`} hint={`${key}${def?.min != null ? ` · ${t('admin.min', { n: def.min })}` : ''}${def?.max != null ? ` · ${t('admin.max', { n: def.max })}` : ''}`}>
              <input
                id={`adm-${key}`}
                className="pw-input"
                type={num ? 'number' : key.includes('url') ? 'url' : 'text'}
                min={def?.min}
                max={def?.max}
                step={num && typeof def?.min === 'number' && def.min < 1 ? 'any' : undefined}
                value={vals[key] ?? ''}
                onChange={(e) => setVals((p) => ({ ...p, [key]: e.target.value }))}
              />
            </Field>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-5">
        <button className="pw-btn" onClick={save} disabled={busy || !hasChanges}>{busy ? <Spinner size={15} /> : <Save size={15} />} {t('admin.saveChanges')}{hasChanges ? ` (${Object.keys(changed).length})` : ''}</button>
        <button className="pw-btn pw-btn-secondary" onClick={() => setVals({ ...original })} disabled={busy || !hasChanges}>{t('admin.resetForm')}</button>
        {hasChanges && <span className="text-xs pw-faint">{t('admin.unsaved')}</span>}
      </div>
    </div>
  );
}

// ── Reports ─────────────────────────────────────────────────────────────
function ReportsTab({ onToast }: { onToast: (m: string, t?: any) => void }) {
  const { t, locale } = useApp();
  const q = useAsync<any>(() => api('/admin/reports'), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved' | 'dismissed'>('all');

  async function setStatus(id: string, status: string) {
    setBusy(id);
    try {
      await api(`/admin/reports/${id}`, { method: 'PATCH', body: { status } });
      const statusKey = status === 'resolved' ? 'admin.statusResolved' : status === 'dismissed' ? 'admin.statusDismissed' : 'admin.statusOpen';
      onToast(t('admin.toastReportMarked', { status: t(statusKey) }), 'success');
      q.reload();
    } catch (err) {
      onToast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  if (q.loading && !q.data) return <PageLoader label={t('admin.loadingReports')} />;
  if (q.error && !q.data) return <ErrorBox message={q.error} onRetry={q.reload} />;
  const reports: any[] = q.data?.reports || [];
  const openCount = reports.filter((r) => r.status === 'open').length;
  const shown = reports.filter((r) => filter === 'all' || r.status === filter);

  return (
    <div className="pw-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display font-semibold text-xl">{t('admin.userReports')}</h2>
          <p className="text-sm pw-muted">{t('admin.reportsSub')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Pill tone={openCount ? 'gold' : 'mint'}>{t('admin.openCount', { n: openCount })}</Pill>
          <select className="pw-select !w-auto !py-1.5 text-xs" value={filter} onChange={(e) => setFilter(e.target.value as any)} aria-label={t('admin.filterReports')}>
            <option value="all">{t('admin.filterAll')}</option>
            <option value="open">{t('admin.filterOpen')}</option>
            <option value="resolved">{t('admin.filterResolved')}</option>
            <option value="dismissed">{t('admin.filterDismissed')}</option>
          </select>
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="pw-muted text-sm">{t('admin.noReportsView')}</p>
      ) : (
        <div className="space-y-3">
          {shown.map((r) => (
            <div key={r.id} className="pw-panel p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="pw-chip">{r.targetType}</span>
                  <Pill tone={r.status === 'open' ? 'gold' : r.status === 'resolved' ? 'mint' : 'default'}>{r.status === 'resolved' ? t('admin.statusResolved') : r.status === 'dismissed' ? t('admin.statusDismissed') : t('admin.statusOpen')}</Pill>
                  <span className="pw-faint">{formatRelative(r.createdAt, locale)}</span>
                </div>
                <div className="flex gap-2">
                  {r.status !== 'resolved' && <button className="pw-btn pw-btn-mint pw-btn-sm" onClick={() => setStatus(r.id, 'resolved')} disabled={busy === r.id}><Check size={13} /> {t('admin.resolve')}</button>}
                  {r.status !== 'dismissed' && <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => setStatus(r.id, 'dismissed')} disabled={busy === r.id}>{t('admin.dismiss')}</button>}
                  {r.status !== 'open' && <button className="pw-btn pw-btn-ghost pw-btn-sm" onClick={() => setStatus(r.id, 'open')} disabled={busy === r.id}>{t('admin.reopen')}</button>}
                </div>
              </div>
              <p className="text-sm">{r.reason}</p>
              <p className="text-[11px] pw-faint mt-1.5">{t('admin.reporterTarget', { reporter: r.reporterName || r.reporterUserId || '—', target: r.targetName || r.targetUserId || (r.targetId ? `${r.targetType} ${r.targetId}` : '—') })}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Subscriptions ───────────────────────────────────────────────────────
function SubscriptionsTab() {
  const { t, locale } = useApp();
  const q = useAsync<any>(() => api('/admin/subscriptions'), []);
  if (q.loading && !q.data) return <PageLoader label={t('admin.loadingSubscriptions')} />;
  if (q.error && !q.data) return <ErrorBox message={q.error} onRetry={q.reload} />;
  const rows: any[] = q.data?.subscriptions || [];
  return (
    <div className="pw-card p-5">
      <h2 className="font-display font-semibold text-xl mb-1">{t('admin.tabSubscriptions')}</h2>
      <p className="text-sm pw-muted mb-4">{t('admin.subsSub')}</p>
      {rows.length === 0 ? <p className="pw-muted text-sm">{t('admin.noSubscriptions')}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide pw-faint border-b" style={{ borderColor: 'var(--border)' }}>
                <th className="py-2 pr-3">{t('admin.colUser')}</th>
                <th className="py-2 pr-3">{t('admin.colTier')}</th>
                <th className="py-2 pr-3">{t('admin.colStatus')}</th>
                <th className="py-2 pr-3">{t('admin.colProvider')}</th>
                <th className="py-2 pr-3">{t('admin.colPeriodEnd')}</th>
                <th className="py-2">{t('admin.colUpdated')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.userId} className="border-b last:border-0" style={{ borderColor: 'var(--border)' }}>
                  <td className="py-2.5 pr-3"><p className="font-bold">{s.displayName}</p><p className="text-[11px] pw-muted">{s.email}</p></td>
                  <td className="py-2.5 pr-3"><Pill tone={s.tier === 'premium' ? 'gold' : 'default'}>{s.tier === 'premium' ? t('admin.tierPremium') : t('admin.tierFree')}</Pill></td>
                  <td className="py-2.5 pr-3 text-xs">{s.status}</td>
                  <td className="py-2.5 pr-3 text-xs pw-muted">{s.provider}</td>
                  <td className="py-2.5 pr-3 text-xs pw-muted">{s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toLocaleDateString(locale) : '—'}</td>
                  <td className="py-2.5 text-xs pw-faint">{formatRelative(s.updatedAt, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Audit log ───────────────────────────────────────────────────────────
function AuditTab() {
  const { t, locale } = useApp();
  const q = useAsync<any>(() => api('/admin/audit'), []);
  if (q.loading && !q.data) return <PageLoader label={t('admin.loadingAudit')} />;
  if (q.error && !q.data) return <ErrorBox message={q.error} onRetry={q.reload} />;
  const rows: any[] = q.data?.audit || [];
  return (
    <div className="pw-card p-5">
      <h2 className="font-display font-semibold text-xl mb-1">{t('admin.auditTitle')}</h2>
      <p className="text-sm pw-muted mb-4">{t('admin.auditSub')}</p>
      {rows.length === 0 ? <p className="pw-muted text-sm">{t('admin.noAudit')}</p> : (
        <div className="space-y-2">
          {rows.map((a) => (
            <div key={a.id} className="pw-panel p-3 flex flex-wrap items-center gap-3 text-sm">
              <span className="pw-chip pw-chip-lav">{a.action}</span>
              <span className="font-bold text-xs">{a.target || '—'}</span>
              <code className="text-[11px] pw-muted flex-1 min-w-[140px] truncate" title={JSON.stringify(a.meta)}>{JSON.stringify(a.meta)}</code>
              <span className="text-[11px] pw-faint">{formatRelative(a.createdAt, locale)} · {new Date(a.createdAt).toLocaleString(locale)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
