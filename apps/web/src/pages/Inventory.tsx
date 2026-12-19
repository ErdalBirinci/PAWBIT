import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Backpack, Check, Coins, History, Shirt, Sparkles, Utensils } from 'lucide-react';
import { api } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { ErrorBox, PageHeader, PageLoader, Pill, Tabs } from '../components/ui';
import { PixelIcon } from '../components/PixelIcon';

type Tab = 'food' | 'items' | 'outfits' | 'history';

const TRANSACTION_LABEL: Record<string, string> = {
  shop_purchase: 'inventory.tx.shop_purchase',
  care: 'inventory.tx.care',
  game_reward: 'inventory.tx.game_reward',
  game_bonus: 'inventory.tx.game_bonus',
  quest_reward: 'inventory.tx.quest_reward',
  achievement: 'inventory.tx.achievement',
  adopt: 'inventory.tx.adopt',
  premium: 'inventory.tx.premium',
  starter: 'inventory.tx.starter',
};

export default function Inventory() {
  const { t, locale } = useApp();
  const [tab, setTab] = useState<Tab>('food');
  const inv = useAsync<any>(() => api('/inventory'), []);
  const pets = useAsync<any>(() => api('/pets'), []);

  if ((inv.loading && !inv.data) || (pets.loading && !pets.data)) return <PageLoader label={t('inventory.loading')} />;
  if (inv.error && !inv.data) return <ErrorBox message={inv.error} onRetry={inv.reload} />;

  const d = inv.data;
  const foods: any[] = d.foods || [];
  const items: any[] = d.items || [];
  const outfits = items.filter((i) => i.category === 'clothing');
  const otherItems = items.filter((i) => i.category !== 'clothing');
  const petsList: any[] = pets.data?.pets || [];
  const feedPet = petsList.find((p: any) => p.stage !== 'egg');
  const dressPet = feedPet || petsList[0];

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow={t('inventory.eyebrow')}
        title={t('inventory.title')}
        subtitle={t('inventory.subtitle')}
        actions={
          <>
            <Pill tone="gold"><Coins size={12} /> {t('inventory.coinsCount', { count: d.wallet?.coins ?? 0 })}</Pill>
            <Pill tone="lav"><Sparkles size={12} /> {t('inventory.gemsCount', { count: d.wallet?.gems ?? 0 })}</Pill>
            <Link to="/shop" className="pw-btn pw-btn-sm">{t('inventory.openShop')} <ArrowRight size={14} /></Link>
          </>
        }
      />

      <Tabs
        className="mb-5"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'food', label: t('inventory.tab.food'), icon: <Utensils size={14} />, count: foods.length },
          { id: 'items', label: t('inventory.tab.items'), icon: <Backpack size={14} />, count: otherItems.length },
          { id: 'outfits', label: t('inventory.tab.outfits'), icon: <Shirt size={14} />, count: outfits.length },
          { id: 'history', label: t('inventory.tab.history'), icon: <History size={14} />, count: d.purchases?.length || 0 },
        ]}
      />

      {tab === 'food' && (
        <>
          {feedPet && (
            <div className="pw-card p-4 mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <p className="text-sm pw-muted">
                <Utensils size={14} className="inline mr-1.5" /> {t('inventory.feedHint', { name: feedPet.name })}
              </p>
              <Link to={`/play/${feedPet.id}/feed`} className="pw-btn pw-btn-sm shrink-0">{t('inventory.feedName', { name: feedPet.name })}</Link>
            </div>
          )}
          {foods.length === 0 ? (
            <EmptyBag text={t('inventory.emptyFood')} link="/shop/food" linkText={t('inventory.foodShop')} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {foods.map((f) => (
                <article key={f.id} className="pw-card p-4 flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-[56px] h-[56px] rounded-2xl grid place-items-center shrink-0" style={{ background: `radial-gradient(circle, ${f.palette?.[0] || '#C9B8FF'}33, transparent 68%), var(--surface)` }}>
                      <PixelIcon icon={f.icon} palette={f.palette} size={40} title={f.name} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display font-semibold text-lg leading-tight truncate">{f.name}</h2>
                      <p className="text-[11px] pw-muted capitalize">{f.category} · {f.rarity}</p>
                    </div>
                    <span className="pw-chip pw-chip-gold shrink-0">×{f.quantity}</span>
                  </div>
                  <p className="text-xs pw-muted leading-relaxed flex-1">{f.description}</p>
                  <div className="flex flex-wrap gap-1 text-[11px]">
                    <span className="pw-chip !text-[10px]">{t('inventory.hungerStat', { value: f.hunger })}</span>
                    <span className="pw-chip !text-[10px]">{t('inventory.happyStat', { value: f.happiness })}</span>
                    {f.health ? <span className="pw-chip !text-[10px]">{t('inventory.healthStat', { sign: f.health > 0 ? '+' : '', value: f.health })}</span> : null}
                    {f.energy ? <span className="pw-chip !text-[10px]">{t('inventory.energyStat', { value: f.energy })}</span> : null}
                  </div>
                  {feedPet && (
                    <Link to={`/play/${feedPet.id}/feed`} className="pw-btn pw-btn-secondary pw-btn-sm w-full">
                      {t('inventory.feedTo', { name: feedPet.name })}
                    </Link>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'items' && (
        <>
          {otherItems.length === 0 ? (
            <EmptyBag text={t('inventory.emptyItems')} link="/shop/furniture" linkText={t('inventory.visitShop')} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {otherItems.map((it) => (
                <article key={it.id} className="pw-card p-4 flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-[56px] h-[56px] rounded-2xl grid place-items-center shrink-0" style={{ background: `radial-gradient(circle, ${it.palette?.[0] || '#C9B8FF'}33, transparent 68%), var(--surface)` }}>
                      <PixelIcon icon={it.icon} palette={it.palette} size={40} title={it.name} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display font-semibold text-lg leading-tight truncate">{it.name}</h2>
                      <p className="text-[11px] pw-muted capitalize">{it.category}{it.subtype ? ` · ${it.subtype}` : ''} · {it.rarity}</p>
                    </div>
                    {it.quantity > 1 && <span className="pw-chip shrink-0">×{it.quantity}</span>}
                  </div>
                  <p className="text-xs pw-muted leading-relaxed flex-1">{it.description}</p>
                  {(it.equippedBy || []).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {it.equippedBy.map((e: any) => (
                        <Pill key={e.petId} tone="pink" className="!text-[10px]"><Check size={10} /> {t('inventory.wornBy', { name: e.petName })}</Pill>
                      ))}
                    </div>
                  )}
                  {['furniture', 'toy'].includes(it.category) && dressPet && (
                    <Link to={`/play/${dressPet.id}/habitat`} className="pw-btn pw-btn-secondary pw-btn-sm w-full">{t('inventory.placeInRoom')}</Link>
                  )}
                  {it.category === 'medicine' && feedPet && (
                    <Link to={`/play/${feedPet.id}/health`} className="pw-btn pw-btn-secondary pw-btn-sm w-full">{t('inventory.openHealth')}</Link>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'outfits' && (
        <>
          {outfits.length === 0 ? (
            <EmptyBag text={t('inventory.emptyOutfits')} link="/shop/clothing" linkText={t('inventory.clothingShop')} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {outfits.map((it) => (
                <article key={it.id} className="pw-card p-4 flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-[56px] h-[56px] rounded-2xl grid place-items-center shrink-0" style={{ background: `radial-gradient(circle, ${it.palette?.[0] || '#C9B8FF'}33, transparent 68%), var(--surface)` }}>
                      <PixelIcon icon={it.icon} palette={it.palette} size={40} title={it.name} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display font-semibold text-lg leading-tight truncate">{it.name}</h2>
                      <p className="text-[11px] pw-muted capitalize">{it.layer || it.subtype || t('inventory.accessory')} · {it.rarity}</p>
                    </div>
                  </div>
                  <p className="text-xs pw-muted leading-relaxed flex-1">{it.description}</p>
                  {(it.equippedBy || []).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {it.equippedBy.map((e: any) => (
                        <Pill key={e.petId} tone="pink" className="!text-[10px]"><Check size={10} /> {t('inventory.wornBy', { name: e.petName })}</Pill>
                      ))}
                    </div>
                  )}
                  {dressPet && (
                    <Link to={`/play/${dressPet.id}/habitat`} className="pw-btn pw-btn-secondary pw-btn-sm w-full"><Shirt size={14} /> {t('inventory.dressUp', { name: dressPet.name })}</Link>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3">{t('inventory.purchases')}</h2>
            {(d.purchases || []).length === 0 ? (
              <p className="pw-muted text-sm">{t('inventory.noPurchases')}</p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {d.purchases.map((p: any) => (
                  <div key={p.id} className="pw-panel p-3 flex items-center gap-3 text-sm">
                    <span className="w-9 h-9 rounded-xl grid place-items-center shrink-0" style={{ background: 'var(--surface-3)', color: 'var(--gold)' }}><History size={16} /></span>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate">{p.meta?.name || p.meta?.itemId || t('inventory.shopPurchase')}{p.meta?.quantity > 1 ? ` ×${p.meta.quantity}` : ''}</p>
                      <p className="text-[11px] pw-faint">{new Date(p.createdAt).toLocaleString(locale)}</p>
                    </div>
                    <span className="font-extrabold shrink-0" style={{ color: p.currency === 'gems' ? 'var(--sky)' : 'var(--gold)' }}>-{p.amount} {p.currency}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-1">{t('inventory.walletActivity')}</h2>
            <p className="pw-muted text-sm mb-3">{t('inventory.walletDesc')}</p>
            {(d.transactions || []).length === 0 ? (
              <p className="pw-muted text-sm">{t('inventory.noWallet')}</p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {d.transactions.map((tx: any) => (
                  <div key={tx.id} className="pw-panel p-3 flex items-center gap-3 text-sm">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate">{TRANSACTION_LABEL[tx.kind] ? t(TRANSACTION_LABEL[tx.kind]) : tx.kind}{tx.meta?.name ? ` · ${tx.meta.name}` : tx.meta?.questId ? ` · ${tx.meta.questId}` : tx.meta?.action ? ` · ${tx.meta.action}` : ''}</p>
                      <p className="text-[11px] pw-faint">{new Date(tx.createdAt).toLocaleString(locale)}</p>
                    </div>
                    <span className="font-extrabold shrink-0 tabular-nums" style={{ color: tx.amount >= 0 ? 'var(--mint)' : 'var(--pink)' }}>
                      {tx.amount >= 0 ? '+' : ''}{tx.amount} {tx.currency}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyBag({ text, link, linkText }: { text: string; link: string; linkText: string }) {
  return (
    <div className="pw-card p-10 text-center">
      <Backpack size={30} className="mx-auto text-[var(--lav)] mb-3" />
      <p className="pw-muted text-sm max-w-md mx-auto">{text}</p>
      <Link to={link} className="pw-btn mt-4 pw-btn-sm">{linkText} <ArrowRight size={14} /></Link>
    </div>
  );
}
