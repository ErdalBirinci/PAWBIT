import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, CreditCard, Crown, Info, ShieldCheck, Sparkles, X } from 'lucide-react';
import { ApiError, api, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { ErrorBox, PageHeader, PageLoader, Pill, Spinner } from '../components/ui';
import { paymentLinkUrl } from '../lib/billing';

const ENTITLEMENT_LABELS: { key: string; labelKey: string }[] = [
  { key: 'petSlots', labelKey: 'membership.ent.petSlots' },
  { key: 'aiDailyLimit', labelKey: 'membership.ent.aiDailyLimit' },
  { key: 'memoryDepth', labelKey: 'membership.ent.memoryDepth' },
  { key: 'diaryHistoryDays', labelKey: 'membership.ent.diaryHistoryDays' },
  { key: 'voice', labelKey: 'membership.ent.voice' },
  { key: 'premiumOutfits', labelKey: 'membership.ent.premiumOutfits' },
  { key: 'premiumHabitats', labelKey: 'membership.ent.premiumHabitats' },
  { key: 'advancedStats', labelKey: 'membership.ent.advancedStats' },
  { key: 'exclusiveEvents', labelKey: 'membership.ent.exclusiveEvents' },
];

function renderEntitlement(key: string, v: any, t: (key: string, vars?: Record<string, string | number>) => string): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? t('membership.ent.included') : t('membership.ent.notIncluded');
  if (key === 'diaryHistoryDays') return v >= 36500 ? t('membership.ent.fullHistory') : t('membership.ent.days', { count: v });
  return String(v);
}

export default function Membership() {
  const { refresh, toast, t, locale, me } = useApp();
  const [params, setParams] = useSearchParams();
  const billing = useAsync<any>(() => api('/billing'), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'info' | 'warn'; textKey?: string; text?: string } | null>(null);
  const checkout = params.get('checkout');

  useEffect(() => {
    if (checkout === 'success') {
      setNotice({ tone: 'info', textKey: 'membership.notice.checkoutSuccess' });
      void refresh();
      const id = window.setTimeout(() => billing.reload(), 2500);
      return () => window.clearTimeout(id);
    }
    if (checkout === 'cancelled') {
      setNotice({ tone: 'warn', textKey: 'membership.notice.checkoutCancelled' });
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
      toast(t('membership.toast.devSwitch', { tier }), 'success');
      billing.reload();
      await refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  if (billing.loading && !billing.data) return <PageLoader label={t('membership.loading')} />;
  if (billing.error && !billing.data) return <ErrorBox message={billing.error} onRetry={billing.reload} />;
  const d = billing.data;
  if (!d) return <ErrorBox message={t('membership.unavailable')} onRetry={billing.reload} />;
  const isPremium = d.tier === 'premium';
  const ent = d.entitlements || {};
  const freeEnt = { petSlots: 2, aiDailyLimit: 20, memoryDepth: 6, diaryHistoryDays: 14, voice: false, premiumOutfits: false, premiumHabitats: false, advancedStats: false, exclusiveEvents: false };
  const sub = d.subscription;
  const paymentLink = paymentLinkUrl({ userId: me?.user.id, email: me?.user.email });
  // Older servers do not send portalAvailable; fall back to the Stripe key and provider check.
  const portalAvailable = typeof d.portalAvailable === 'boolean' ? d.portalAvailable : Boolean(d.stripeConfigured && sub?.provider === 'stripe');

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow={t('membership.eyebrow')}
        title={t('membership.title')}
        subtitle={t('membership.subtitle')}
        actions={
          <Pill tone={isPremium ? 'gold' : 'lav'}>{isPremium ? <Crown size={12} /> : <Sparkles size={12} />} {t('membership.currentPlan', { plan: isPremium ? t('membership.premium') : t('membership.free') })}</Pill>
        }
      />

      {notice && (
        <div className="pw-card p-4 mb-5 flex items-start gap-3" style={{ borderColor: notice.tone === 'warn' ? 'rgba(255,209,102,.5)' : 'rgba(127,216,255,.45)' }}>
          <Info size={18} className="shrink-0 mt-0.5" style={{ color: notice.tone === 'warn' ? 'var(--gold)' : 'var(--sky)' }} />
          <div className="flex-1 text-sm">
            <p className="font-bold">{notice.tone === 'warn' ? t('membership.paymentsUnavailable') : t('membership.checkoutUpdate')}</p>
            <p className="pw-muted mt-0.5 leading-relaxed">{notice.textKey ? t(notice.textKey) : notice.text}</p>
            <p className="text-[11px] pw-faint mt-1">{d.stripeConfigured ? t('membership.stripeConfigured') : paymentLink ? t('membership.paymentLinkStatus') : t('membership.stripeNotConfigured')}</p>
          </div>
          <button className="pw-icon-btn !w-8 !h-8 shrink-0" onClick={clearCheckoutParam} aria-label={t('membership.dismissNotice')}><X size={14} /></button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch mb-5">
        {/* Free plan */}
        <section className="pw-card p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-semibold text-2xl">{d.plans?.free?.name || t('membership.free')}</h2>
            {!isPremium && <span className="pw-chip pw-chip-mint"><Check size={12} /> {t('membership.yourPlan')}</span>}
          </div>
          <p className="font-display font-semibold text-4xl mt-2">{d.plans?.free?.price || '0'} <span className="text-sm pw-muted font-normal">{t('membership.coinsNeverRequired')}</span></p>
          <ul className="mt-4 space-y-2 text-sm flex-1">
            {(d.plans?.free?.features || []).map((f: string) => (
              <li key={f} className="flex items-start gap-2"><Check size={15} className="text-[var(--mint)] shrink-0 mt-0.5" /> <span>{f}</span></li>
            ))}
          </ul>
          {!isPremium && <p className="text-xs pw-faint mt-5">{t('membership.freePlanNote')}</p>}
        </section>

        {/* Premium plan */}
        <section className="pw-card p-6 flex flex-col relative overflow-hidden" style={{ borderColor: 'rgba(255,209,102,.5)', background: 'linear-gradient(150deg, rgba(255,209,102,.12), rgba(139,108,255,.10)), var(--card-grad)' }}>
          <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,209,102,.25), transparent 70%)' }} aria-hidden />
          <div className="flex items-center justify-between gap-2 relative">
            <h2 className="font-display font-semibold text-2xl flex items-center gap-2"><Crown size={22} className="text-[var(--gold)]" /> {d.plans?.premium?.name || t('membership.premium')}</h2>
            {isPremium && <span className="pw-chip pw-chip-gold"><Check size={12} /> {t('membership.active')}</span>}
          </div>
          <p className="font-display font-semibold text-4xl mt-2 relative">{d.plans?.premium?.price || ''}</p>
          {d.plans?.premium?.billingNote && (
            <p className="text-xs pw-muted mt-2 relative leading-relaxed">
              {d.plans.premium.billingNote}{' '}
              <Link to="/terms#membership" className="underline text-[var(--lav)]">{t('membership.subscriptionTerms')}</Link>
            </p>
          )}
          <ul className="mt-4 space-y-2 text-sm flex-1 relative">
            {(d.plans?.premium?.features || []).map((f: string) => (
              <li key={f} className="flex items-start gap-2"><Check size={15} className="text-[var(--gold)] shrink-0 mt-0.5" /> <span>{f}</span></li>
            ))}
          </ul>
          <div className="mt-5 space-y-2 relative">
            {!isPremium ? (
              d.stripeConfigured ? (
                <button className="pw-btn pw-btn-gold w-full" onClick={() => startStripeFlow('checkout')} disabled={busy === 'checkout'}>
                  {busy === 'checkout' ? <Spinner size={15} /> : <CreditCard size={15} />} {t('membership.upgradeStripe')}
                </button>
              ) : paymentLink ? (
                <a href={paymentLink} className="pw-btn pw-btn-gold w-full">
                  <CreditCard size={15} /> {t('membership.upgradeStripe')}
                </a>
              ) : (
                <button className="pw-btn pw-btn-gold w-full" disabled>
                  <CreditCard size={15} /> {t('membership.upgradeNoPayments')}
                </button>
              )
            ) : portalAvailable ? (
              <button className="pw-btn pw-btn-secondary w-full" onClick={() => startStripeFlow('portal')} disabled={busy === 'portal'}>
                {busy === 'portal' ? <Spinner size={15} /> : <CreditCard size={15} />} {t('membership.manageBilling')}
              </button>
            ) : (
              <p className="text-xs pw-muted leading-relaxed">{t('membership.portalUnavailable')}</p>
            )}
            {!d.stripeConfigured && !isPremium && (
              <p className="text-xs pw-muted leading-relaxed">
                {paymentLink ? t('membership.paymentLinkNote') : t('membership.stripeUnavailable')}
              </p>
            )}
            {sub && (
              <p className="text-[11px] pw-faint">
                {t('membership.subscriptionLine', { tier: sub.tier, status: sub.status, provider: sub.provider, renewal: sub.currentPeriodEnd ? t('membership.renewal', { date: new Date(sub.currentPeriodEnd).toLocaleDateString(locale) }) : '' })}
              </p>
            )}
          </div>
        </section>
      </div>

      {d.devBilling && (
        <div className="pw-card p-4 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderColor: 'rgba(201,184,255,.5)' }}>
          <div>
            <p className="font-bold text-sm">{t('membership.devTitle')}</p>
            <p className="text-xs pw-muted">{t('membership.devDesc')}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => devSwitch('free')} disabled={!!busy || !isPremium}>
              {busy === 'dev-free' ? <Spinner size={13} /> : null} {t('membership.setFree')}
            </button>
            <button className="pw-btn pw-btn-gold pw-btn-sm" onClick={() => devSwitch('premium')} disabled={!!busy || isPremium}>
              {busy === 'dev-premium' ? <Spinner size={13} /> : <Crown size={13} />} {t('membership.setPremium')}
            </button>
          </div>
        </div>
      )}

      <div className="pw-card p-5">
        <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><ShieldCheck size={18} className="text-[var(--mint)]" /> {t('membership.benefitsTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ENTITLEMENT_LABELS.map(({ key, labelKey }) => {
            const val = ent[key];
            const included = typeof val === 'boolean' ? val : true;
            return (
              <div key={key} className="pw-panel p-3 flex items-center justify-between gap-3">
                <span className="text-sm pw-muted">{t(labelKey)}</span>
                <span className="text-sm font-extrabold flex items-center gap-1.5" style={{ color: included ? 'var(--text)' : 'var(--faint)' }}>
                  {included ? <Check size={14} className="text-[var(--mint)]" /> : <X size={14} />}
                  {renderEntitlement(key, val, t)}
                </span>
              </div>
            );
          })}
        </div>
        <p className="text-xs pw-muted mt-4 leading-relaxed">
          {t('membership.freeComparison', { list: ENTITLEMENT_LABELS.slice(0, 4).map(({ key, labelKey }) => `${t(labelKey)}: ${renderEntitlement(key, (freeEnt as any)[key], t)}`).join(' · ') })}
        </p>
      </div>
    </div>
  );
}
