import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, CreditCard, Crown, Info, ShieldCheck, Sparkles, X } from 'lucide-react';
import { ApiError, api, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { ErrorBox, PageHeader, PageLoader, Pill, Spinner } from '../components/ui';

const ENTITLEMENT_LABELS: { key: string; label: string }[] = [
  { key: 'petSlots', label: 'Pet slots' },
  { key: 'aiDailyLimit', label: 'AI chats per day' },
  { key: 'memoryDepth', label: 'Memories used per AI reply' },
  { key: 'diaryHistoryDays', label: 'Diary history' },
  { key: 'voice', label: 'Voice interaction' },
  { key: 'premiumOutfits', label: 'Exclusive outfits' },
  { key: 'premiumHabitats', label: 'Exclusive habitats' },
  { key: 'advancedStats', label: 'Advanced statistics' },
  { key: 'exclusiveEvents', label: 'Exclusive seasonal rewards' },
];

function renderEntitlement(key: string, v: any): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Included' : 'Not included';
  if (key === 'diaryHistoryDays') return v >= 36500 ? 'Full history' : `${v} days`;
  return String(v);
}

export default function Membership() {
  const { refresh, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const billing = useAsync<any>(() => api('/billing'), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'info' | 'warn'; text: string } | null>(null);
  const checkout = params.get('checkout');

  useEffect(() => {
    if (checkout === 'success') {
      setNotice({ tone: 'info', text: 'Checkout complete. Your plan updates as soon as Stripe confirms the payment (usually a few seconds). Reload this page to see the latest status.' });
      void refresh();
      const id = window.setTimeout(() => billing.reload(), 2500);
      return () => window.clearTimeout(id);
    }
    if (checkout === 'cancelled') {
      setNotice({ tone: 'warn', text: 'Checkout was cancelled. Nothing was charged — your current plan stays the same.' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkout]);

  function clearCheckoutParam() {
    if (checkout) {
      const next = new URLSearchParams(params);
      next.delete('checkout');
      setParams(next, { replace: true });
    }
    setNotice(null);
  }

  async function startStripeFlow(kind: 'checkout' | 'portal') {
    setBusy(kind);
    setNotice(null);
    try {
      const res = await api<any>(`/billing/${kind}`, { body: {} });
      if (res.url) window.location.href = res.url;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'stripe_not_configured') {
        setNotice({ tone: 'warn', text: err.message });
      } else {
        toast(errorMessage(err), 'error');
      }
    } finally {
      setBusy(null);
    }
  }

  async function devSwitch(tier: 'free' | 'premium') {
    setBusy('dev-' + tier);
    try {
      await api('/billing/dev-set-tier', { body: { tier } });
      toast(`Developer billing switch: plan set to ${tier}.`, 'success');
      billing.reload();
      await refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  if (billing.loading && !billing.data) return <PageLoader label="Loading membership…" />;
  if (billing.error && !billing.data) return <ErrorBox message={billing.error} onRetry={billing.reload} />;
  const d = billing.data;
  if (!d) return <ErrorBox message="Membership details are unavailable." onRetry={billing.reload} />;
  const isPremium = d.tier === 'premium';
  const ent = d.entitlements || {};
  const freeEnt = { petSlots: 2, aiDailyLimit: 20, memoryDepth: 6, diaryHistoryDays: 14, voice: false, premiumOutfits: false, premiumHabitats: false, advancedStats: false, exclusiveEvents: false };
  const sub = d.subscription;

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow="Membership"
        title="Free to enjoy. Premium when you want more."
        subtitle="Core care, all 10 mini-games and evolution are always free. Premium adds more space, deeper memory and extras — it never gates feeding, health or recovery."
        actions={
          <Pill tone={isPremium ? 'gold' : 'lav'}>{isPremium ? <Crown size={12} /> : <Sparkles size={12} />} Current plan: {isPremium ? 'Premium' : 'Free'}</Pill>
        }
      />

      {notice && (
        <div className="pw-card p-4 mb-5 flex items-start gap-3" style={{ borderColor: notice.tone === 'warn' ? 'rgba(255,209,102,.5)' : 'rgba(127,216,255,.45)' }}>
          <Info size={18} className="shrink-0 mt-0.5" style={{ color: notice.tone === 'warn' ? 'var(--gold)' : 'var(--sky)' }} />
          <div className="flex-1 text-sm">
            <p className="font-bold">{notice.tone === 'warn' ? 'Payments unavailable' : 'Checkout update'}</p>
            <p className="pw-muted mt-0.5 leading-relaxed">{notice.text}</p>
            <p className="text-[11px] pw-faint mt-1">Server status: Stripe {d.stripeConfigured ? 'is configured' : 'is not configured (STRIPE_SECRET_KEY / STRIPE_PRICE_ID missing)'}.</p>
          </div>
          <button className="pw-icon-btn !w-8 !h-8 shrink-0" onClick={clearCheckoutParam} aria-label="Dismiss notice"><X size={14} /></button>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-5 items-stretch mb-5">
        {/* Free plan */}
        <section className="pw-card p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-semibold text-2xl">{d.plans?.free?.name || 'Free'}</h2>
            {!isPremium && <span className="pw-chip pw-chip-mint"><Check size={12} /> Your plan</span>}
          </div>
          <p className="font-display font-semibold text-4xl mt-2">{d.plans?.free?.price || '0'} <span className="text-sm pw-muted font-normal">coins never required</span></p>
          <ul className="mt-4 space-y-2 text-sm flex-1">
            {(d.plans?.free?.features || []).map((f: string) => (
              <li key={f} className="flex items-start gap-2"><Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> <span>{f}</span></li>
            ))}
          </ul>
          {!isPremium && <p className="text-xs pw-faint mt-5">You are on the Free plan. No payment method is stored.</p>}
        </section>

        {/* Premium plan */}
        <section className="pw-card p-6 flex flex-col relative overflow-hidden" style={{ borderColor: 'rgba(255,209,102,.5)', background: 'linear-gradient(150deg, rgba(255,209,102,.12), rgba(139,108,255,.10)), var(--card-grad)' }}>
          <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,209,102,.25), transparent 70%)' }} aria-hidden />
          <div className="flex items-center justify-between gap-2 relative">
            <h2 className="font-display font-semibold text-2xl flex items-center gap-2"><Crown size={22} className="text-[var(--gold)]" /> {d.plans?.premium?.name || 'Premium'}</h2>
            {isPremium && <span className="pw-chip pw-chip-gold"><Check size={12} /> Active</span>}
          </div>
          <p className="font-display font-semibold text-4xl mt-2 relative">{d.plans?.premium?.price || ''}</p>
          {d.plans?.premium?.billingNote && (
            <p className="text-xs pw-muted mt-2 relative leading-relaxed">
              {d.plans.premium.billingNote}{' '}
              <a href="/terms#membership" className="underline text-[var(--lav)]">Subscription and withdrawal terms</a>
            </p>
          )}
          <ul className="mt-4 space-y-2 text-sm flex-1 relative">
            {(d.plans?.premium?.features || []).map((f: string) => (
              <li key={f} className="flex items-start gap-2"><Check size={15} className="text-[var(--gold)] shrink-0 mt-0.5" /> <span>{f}</span></li>
            ))}
          </ul>
          <div className="mt-5 space-y-2 relative">
            {!isPremium ? (
              <button className="pw-btn pw-btn-gold w-full" onClick={() => startStripeFlow('checkout')} disabled={busy === 'checkout'}>
                {busy === 'checkout' ? <Spinner size={15} /> : <CreditCard size={15} />} {d.stripeConfigured ? 'Upgrade with Stripe Checkout' : 'Upgrade — payments not configured'}
              </button>
            ) : (
              <button className="pw-btn pw-btn-secondary w-full" onClick={() => startStripeFlow('portal')} disabled={busy === 'portal'}>
                {busy === 'portal' ? <Spinner size={15} /> : <CreditCard size={15} />} Manage billing in Stripe portal
              </button>
            )}
            {!d.stripeConfigured && !isPremium && (
              <p className="text-xs pw-muted leading-relaxed">
                Stripe payments are unavailable on this server: <code>STRIPE_SECRET_KEY</code>, <code>STRIPE_PRICE_ID</code> and <code>STRIPE_WEBHOOK_SECRET</code> are not set. No charge is made and no upgrade happens. See the deployment docs to enable real payments.
              </p>
            )}
            {sub && (
              <p className="text-[11px] pw-faint">
                Subscription: {sub.tier} · {sub.status} · via {sub.provider}{sub.currentPeriodEnd ? ` · renews/ends ${new Date(sub.currentPeriodEnd).toLocaleDateString()}` : ''}
              </p>
            )}
          </div>
        </section>
      </div>

      {d.devBilling && (
        <div className="pw-card p-4 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderColor: 'rgba(201,184,255,.5)' }}>
          <div>
            <p className="font-bold text-sm">Developer billing switch</p>
            <p className="text-xs pw-muted">This server has PAWBIT_DEV_BILLING enabled (never in production). Use it to test Premium features without a payment provider.</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => devSwitch('free')} disabled={!!busy || !isPremium}>
              {busy === 'dev-free' ? <Spinner size={13} /> : null} Set Free
            </button>
            <button className="pw-btn pw-btn-gold pw-btn-sm" onClick={() => devSwitch('premium')} disabled={!!busy || isPremium}>
              {busy === 'dev-premium' ? <Spinner size={13} /> : <Crown size={13} />} Set Premium
            </button>
          </div>
        </div>
      )}

      <div className="pw-card p-5">
        <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><ShieldCheck size={18} className="text-[var(--mint)]" /> Your current benefits</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ENTITLEMENT_LABELS.map(({ key, label }) => {
            const val = ent[key];
            const included = typeof val === 'boolean' ? val : true;
            return (
              <div key={key} className="pw-panel p-3 flex items-center justify-between gap-3">
                <span className="text-sm pw-muted">{label}</span>
                <span className="text-sm font-extrabold flex items-center gap-1.5" style={{ color: included ? 'var(--text)' : 'var(--faint)' }}>
                  {included ? <Check size={14} className="text-[var(--mint)]" /> : <X size={14} />}
                  {renderEntitlement(key, val)}
                </span>
              </div>
            );
          })}
        </div>
        <p className="text-xs pw-muted mt-4 leading-relaxed">
          Free plan for comparison: {ENTITLEMENT_LABELS.slice(0, 4).map(({ key, label }) => `${label}: ${renderEntitlement(key, (freeEnt as any)[key])}`).join(' · ')}. Voice, exclusive outfits, exclusive habitats, advanced statistics and exclusive seasonal rewards are Premium only. Entitlements are calculated on the server from your subscription, so they stay correct across devices.
        </p>
      </div>
    </div>
  );
}
