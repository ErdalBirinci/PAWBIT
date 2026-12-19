import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Coins, CalendarDays, Check, Lock, ShoppingBag, Sparkles, Star } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { ErrorBox, PageHeader, PageLoader, Pill, Spinner, Tabs } from '../components/ui';
import { PixelIcon } from '../components/PixelIcon';

type TabId = 'food' | 'furniture' | 'clothing' | 'toys' | 'medicine' | 'special' | 'seasonal';
const TAB_IDS: TabId[] = ['food', 'furniture', 'clothing', 'toys', 'medicine', 'special', 'seasonal'];
const RARITY_CHIP: Record<string, string> = { common: '', uncommon: 'pw-chip-mint', rare: 'pw-chip-lav', epic: 'pw-chip-pink', legendary: 'pw-chip-gold' };

export default function Shop() {
  const { tab: tabParam } = useParams();
  const navigate = useNavigate();
  const { refresh, toast, t } = useApp();
  const tab: TabId = TAB_IDS.includes(tabParam as TabId) ? (tabParam as TabId) : 'food';
  const shop = useAsync<any>(() => api('/shop'), []);
  const [wallet, setWallet] = useState<{ coins: number; gems: number } | null>(null);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [bought, setBought] = useState<string | null>(null);

  const data = shop.data;
  const w = wallet || data?.wallet || { coins: 0, gems: 0 };

  const activeEvents: any[] = data?.events || [];
  const allEvents: any[] = data?.allEvents || [];
  const eventIds = new Set(activeEvents.map((e) => e.id));

  const seasonalFoods = (data?.foods || []).filter((f: any) => f.category === 'seasonal' || f.event);
  const seasonalItems = (data?.items || []).filter((i: any) => i.event || eventIds.has(i.eventId) || i.subtype === 'seasonal');

  const lists: Record<TabId, any[]> = {
    food: (data?.foods || []).filter((f: any) => f.category !== 'seasonal' && !f.event),
    furniture: (data?.items || []).filter((i: any) => i.category === 'furniture' && !i.event),
    clothing: (data?.items || []).filter((i: any) => i.category === 'clothing' && !i.event),
    toys: (data?.items || []).filter((i: any) => i.category === 'toy'),
    medicine: (data?.items || []).filter((i: any) => i.category === 'medicine'),
    special: (data?.items || []).filter((i: any) => ['collectible', 'special'].includes(i.category)),
    seasonal: [...seasonalFoods, ...seasonalItems],
  };

  async function buy(item: any, quantity: number) {
    if (busy) return;
    setBusy(item.id);
    try {
      const res = await api<any>('/shop/buy', { body: { itemId: item.id, quantity } });
      setWallet(res.wallet);
      setBought(item.id);
      window.setTimeout(() => setBought((cur) => (cur === item.id ? null : cur)), 1400);
      toast(t('shop.toast.bought', { item: `${quantity > 1 ? `${quantity}× ` : ''}${item.name}` }), 'success');
      void refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  if (shop.loading && !data) return <PageLoader label={t('shop.loading')} />;
  if (shop.error && !data) return <ErrorBox message={shop.error} onRetry={shop.reload} />;

  const tabs = [
    { id: 'food' as TabId, label: t('shop.tab.food'), count: lists.food.length },
    { id: 'furniture' as TabId, label: t('shop.tab.furniture'), count: lists.furniture.length },
    { id: 'clothing' as TabId, label: t('shop.tab.clothing'), count: lists.clothing.length },
    { id: 'toys' as TabId, label: t('shop.tab.toys'), count: lists.toys.length },
    { id: 'medicine' as TabId, label: t('shop.tab.medicine'), count: lists.medicine.length },
    { id: 'special' as TabId, label: t('shop.tab.special'), count: lists.special.length },
    { id: 'seasonal' as TabId, label: t('shop.tab.seasonal'), count: lists.seasonal.length },
  ];

  const items = lists[tab];
  const isFood = (it: any) => 'hunger' in it;
  const maxQty = (it: any) => (isFood(it) ? 20 : ['medicine', 'vitamins'].includes(it.id) ? 5 : 1);

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow={t('shop.eyebrow')}
        title={t('shop.title')}
        subtitle={t('shop.subtitle')}
        actions={
          <>
            <Pill tone="gold"><Coins size={12} /> {t('shop.coinsCount', { count: w.coins })}</Pill>
            <Pill tone="lav"><Sparkles size={12} /> {t('shop.gemsCount', { count: w.gems })}</Pill>
          </>
        }
      />

      {tab === 'seasonal' && activeEvents.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
          {activeEvents.map((e: any) => (
            <div key={e.id} className="pw-card p-5 relative overflow-hidden" style={{ background: `linear-gradient(120deg, ${e.accent}33, ${e.accent2}22), var(--card-grad)`, borderColor: `${e.accent}66` }}>
              <p className="pw-eyebrow mb-1 flex items-center gap-1.5"><CalendarDays size={12} /> {t('shop.liveEvent')}</p>
              <h2 className="font-display font-semibold text-2xl">{e.name}</h2>
              <p className="pw-muted text-sm mt-1.5">{e.description || e.tagline}</p>
              {e.quest && (
                <div className="pw-panel p-3 mt-3 text-sm">
                  <p className="font-bold">{e.quest.title || e.quest.name || t('shop.seasonalChallenge')}</p>
                  <p className="pw-muted text-xs mt-0.5">{e.quest.description}</p>
                  {e.quest.coins || e.quest.xp ? <p className="text-[11px] pw-faint mt-1">{t('shop.rewardLabel')}{' '}{e.quest.coins ? t('shop.coinsAmount', { count: e.quest.coins }) : ''}{e.quest.coins && e.quest.xp ? ' · ' : ''}{e.quest.xp ? t('shop.xpAmount', { count: e.quest.xp }) : ''}</p> : null}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Tabs tabs={tabs} active={tab} onChange={(id) => navigate(`/shop/${id}`)} className="mb-5" />

      {tab === 'seasonal' && (
        <div className="pw-card p-4 mb-5">
          <p className="pw-eyebrow mb-2">{t('shop.eventCalendar')}</p>
          <div className="flex flex-wrap gap-2">
            {allEvents.map((e: any) => (
              <span key={e.id} className={`pw-chip ${e.active ? 'pw-chip-gold' : ''}`}>
                {e.active ? <Star size={11} /> : <Lock size={11} />} {e.name} <span className="pw-faint">· {e.start} → {e.end}</span>
              </span>
            ))}
          </div>
          <p className="text-xs pw-muted mt-2">{t('shop.eventCalendarHint')}</p>
        </div>
      )}

      {items.length === 0 ? (
        <div className="pw-card p-10 text-center">
          <ShoppingBag size={30} className="mx-auto text-[var(--lav)] mb-3" />
          <p className="font-bold text-lg">{tab === 'seasonal' ? t('shop.noneSeasonalTitle') : t('shop.noneCategoryTitle')}</p>
          <p className="pw-muted text-sm mt-1">{tab === 'seasonal' ? t('shop.noneSeasonalText') : t('shop.noneCategoryText')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((it: any) => {
            const quantity = qty[it.id] || 1;
            const available = it.available !== false;
            const canAfford = w[it.currency as 'coins' | 'gems'] >= it.price * quantity;
            const isToken = it.id === 'pet-slot-token';
            const currencyLabel = it.currency === 'gems' ? t('shop.gemsUnit') : t('shop.coinsUnit');
            return (
              <article key={it.id} className={`pw-card p-4 flex flex-col gap-3 ${available ? 'pw-card-hover' : ''}`}>
                <div className="flex items-start gap-3">
                  <div className="w-[62px] h-[62px] rounded-2xl grid place-items-center shrink-0" style={{ background: `radial-gradient(circle at 50% 55%, ${(it.palette?.[0] || '#C9B8FF')}33, transparent 68%), var(--surface)`, border: '1px solid var(--border)' }}>
                    <PixelIcon icon={it.icon} palette={it.palette} size={42} title={it.name} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-display font-semibold text-lg leading-tight">{it.name}</h2>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      <span className={`pw-chip !text-[10px] capitalize ${RARITY_CHIP[it.rarity] || ''}`}>{it.rarity}</span>
                      <span className="pw-chip !text-[10px] capitalize">{it.category}{it.subtype ? ` · ${it.subtype}` : ''}</span>
                    </div>
                  </div>
                </div>
                <p className="pw-muted text-sm leading-relaxed flex-1">{it.description}</p>
                {isFood(it) && (
                  <div className="flex flex-wrap gap-1 text-[11px] pw-muted">
                    <span className="pw-chip !text-[10px]">{t('shop.hungerStat', { value: it.hunger })}</span>
                    <span className="pw-chip !text-[10px]">{t('shop.happyStat', { value: it.happiness })}</span>
                    {it.health ? <span className="pw-chip !text-[10px]">{t('shop.healthStat', { sign: it.health > 0 ? '+' : '', value: it.health })}</span> : null}
                    {it.energy ? <span className="pw-chip !text-[10px]">{t('shop.energyStat', { value: it.energy })}</span> : null}
                  </div>
                )}
                {isToken && <p className="text-[11px] pw-chip pw-chip-pink w-max">{t('shop.tokenNote')}</p>}
                {it.event && <p className="text-[11px] pw-faint">{t('shop.eventLimited')}</p>}
                <div className="flex items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
                  <span className="font-display font-semibold text-xl flex items-center gap-1.5">
                    <span aria-hidden style={{ width: 14, height: 14, borderRadius: 999, background: it.currency === 'gems' ? 'linear-gradient(135deg,#7FD8FF,#C9A7FF)' : 'linear-gradient(135deg,#FFE066,#FFB84D)', display: 'inline-block' }} />
                    {it.price * quantity}
                    <span className="text-[11px] pw-faint font-normal">{currencyLabel}</span>
                  </span>
                  {maxQty(it) > 1 && (
                    <select className="pw-select !w-auto !py-1 !px-2 !pr-7 text-xs" value={quantity} onChange={(e) => setQty((p) => ({ ...p, [it.id]: Number(e.target.value) }))} aria-label={t('shop.quantityAria', { name: it.name })}>
                      {[1, 2, 5, 10].filter((n) => n <= maxQty(it)).map((n) => (
                        <option key={n} value={n}>{n}×</option>
                      ))}
                    </select>
                  )}
                </div>
                <button className={`pw-btn w-full ${bought === it.id ? 'pw-btn-mint' : canAfford ? '' : 'pw-btn-secondary'}`} disabled={!available || !!busy} onClick={() => buy(it, quantity)}>
                  {busy === it.id ? <Spinner size={16} /> : bought === it.id ? <Check size={16} /> : <ShoppingBag size={16} />}
                  {!available ? t('shop.availableDuringEvent') : bought === it.id ? t('shop.addedToBag') : canAfford ? t('shop.buyNow') : t('shop.notEnough', { currency: currencyLabel })}
                </button>
                {isToken && <p className="text-[10px] pw-faint text-center -mt-1">{t('shop.tokenBuyNote')}</p>}
              </article>
            );
          })}
        </div>
      )}

      <div className="pw-card mt-6 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="text-sm pw-muted">{t('shop.footerHint')}</p>
        <button className="pw-btn pw-btn-secondary pw-btn-sm shrink-0" onClick={() => navigate('/inventory')}>
          {t('shop.openInventory')} <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}
