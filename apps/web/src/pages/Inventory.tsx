import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Backpack, Check, Coins, History, Shirt, Sparkles, Utensils } from 'lucide-react';
import { api } from '../lib/api';
import { useAsync } from '../lib/store';
import { ErrorBox, PageHeader, PageLoader, Pill, Tabs } from '../components/ui';
import { PixelIcon } from '../components/PixelIcon';

type Tab = 'food' | 'items' | 'outfits' | 'history';

const TRANSACTION_LABEL: Record<string, string> = {
  shop_purchase: 'Shop purchase',
  care: 'Care reward',
  game_reward: 'Mini-game reward',
  game_bonus: 'Gem bonus',
  quest_reward: 'Quest reward',
  achievement: 'Achievement reward',
  adopt: 'Adoption fee',
  premium: 'Premium subscription',
  starter: 'Starter gift',
};

export default function Inventory() {
  const [tab, setTab] = useState<Tab>('food');
  const inv = useAsync<any>(() => api('/inventory'), []);
  const pets = useAsync<any>(() => api('/pets'), []);

  if ((inv.loading && !inv.data) || (pets.loading && !pets.data)) return <PageLoader label="Opening your bag…" />;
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
        eyebrow="Inventory"
        title="Your bag"
        subtitle="Everything you own across all companions: food, furniture, outfits, medicine and collectibles, plus your purchase history."
        actions={
          <>
            <Pill tone="gold"><Coins size={12} /> {d.wallet?.coins ?? 0} coins</Pill>
            <Pill tone="lav"><Sparkles size={12} /> {d.wallet?.gems ?? 0} gems</Pill>
            <Link to="/shop" className="pw-btn pw-btn-sm">Open shop <ArrowRight size={14} /></Link>
          </>
        }
      />

      <Tabs
        className="mb-5"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'food', label: 'Food', icon: <Utensils size={14} />, count: foods.length },
          { id: 'items', label: 'Items', icon: <Backpack size={14} />, count: otherItems.length },
          { id: 'outfits', label: 'Outfits', icon: <Shirt size={14} />, count: outfits.length },
          { id: 'history', label: 'Purchase history', icon: <History size={14} />, count: d.purchases?.length || 0 },
        ]}
      />

      {tab === 'food' && (
        <>
          {feedPet && (
            <div className="pw-card p-4 mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <p className="text-sm pw-muted">
                <Utensils size={14} className="inline mr-1.5" /> Select food in your bag from {feedPet.name}’s feeding page to feed it. Foods are shared by all companions on your account.
              </p>
              <Link to={`/play/${feedPet.id}/feed`} className="pw-btn pw-btn-sm shrink-0">Feed {feedPet.name}</Link>
            </div>
          )}
          {foods.length === 0 ? (
            <EmptyBag text="No food in your bag. Pick up some apples and carrots in the food shop." link="/shop/food" linkText="Food shop" />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
                    <span className="pw-chip !text-[10px]">+{f.hunger} hunger</span>
                    <span className="pw-chip !text-[10px]">+{f.happiness} happy</span>
                    {f.health ? <span className="pw-chip !text-[10px]">{f.health > 0 ? '+' : ''}{f.health} health</span> : null}
                    {f.energy ? <span className="pw-chip !text-[10px]">+{f.energy} energy</span> : null}
                  </div>
                  {feedPet && (
                    <Link to={`/play/${feedPet.id}/feed`} className="pw-btn pw-btn-secondary pw-btn-sm w-full">
                      Feed to {feedPet.name}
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
            <EmptyBag text="No items yet. Furniture, toys, medicine and collectibles show up here after purchase." link="/shop/furniture" linkText="Visit the shop" />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
                        <Pill key={e.petId} tone="pink" className="!text-[10px]"><Check size={10} /> Worn by {e.petName}</Pill>
                      ))}
                    </div>
                  )}
                  {['furniture', 'toy'].includes(it.category) && dressPet && (
                    <Link to={`/play/${dressPet.id}/habitat`} className="pw-btn pw-btn-secondary pw-btn-sm w-full">Place in room</Link>
                  )}
                  {it.category === 'medicine' && feedPet && (
                    <Link to={`/play/${feedPet.id}/health`} className="pw-btn pw-btn-secondary pw-btn-sm w-full">Open health center</Link>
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
            <EmptyBag text="No outfits yet. Hats, glasses, scarves and seasonal looks are in the clothing shop." link="/shop/clothing" linkText="Clothing shop" />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {outfits.map((it) => (
                <article key={it.id} className="pw-card p-4 flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-[56px] h-[56px] rounded-2xl grid place-items-center shrink-0" style={{ background: `radial-gradient(circle, ${it.palette?.[0] || '#C9B8FF'}33, transparent 68%), var(--surface)` }}>
                      <PixelIcon icon={it.icon} palette={it.palette} size={40} title={it.name} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display font-semibold text-lg leading-tight truncate">{it.name}</h2>
                      <p className="text-[11px] pw-muted capitalize">{it.layer || it.subtype || 'accessory'} · {it.rarity}</p>
                    </div>
                  </div>
                  <p className="text-xs pw-muted leading-relaxed flex-1">{it.description}</p>
                  {(it.equippedBy || []).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {it.equippedBy.map((e: any) => (
                        <Pill key={e.petId} tone="pink" className="!text-[10px]"><Check size={10} /> Worn by {e.petName}</Pill>
                      ))}
                    </div>
                  )}
                  {dressPet && (
                    <Link to={`/play/${dressPet.id}/habitat`} className="pw-btn pw-btn-secondary pw-btn-sm w-full"><Shirt size={14} /> Dress up {dressPet.name}</Link>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'history' && (
        <div className="grid lg:grid-cols-2 gap-5 items-start">
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3">Purchases</h2>
            {(d.purchases || []).length === 0 ? (
              <p className="pw-muted text-sm">No purchases yet. Everything you buy in the shop is listed here.</p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {d.purchases.map((p: any) => (
                  <div key={p.id} className="pw-panel p-3 flex items-center gap-3 text-sm">
                    <span className="w-9 h-9 rounded-xl grid place-items-center shrink-0" style={{ background: 'var(--surface-3)', color: 'var(--gold)' }}><History size={16} /></span>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate">{p.meta?.name || p.meta?.itemId || 'Shop purchase'}{p.meta?.quantity > 1 ? ` ×${p.meta.quantity}` : ''}</p>
                      <p className="text-[11px] pw-faint">{new Date(p.createdAt).toLocaleString()}</p>
                    </div>
                    <span className="font-extrabold shrink-0" style={{ color: p.currency === 'gems' ? 'var(--sky)' : 'var(--gold)' }}>-{p.amount} {p.currency}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-1">Wallet activity</h2>
            <p className="pw-muted text-sm mb-3">Every coin and gem change is recorded on the server ledger. The latest 60 entries are shown.</p>
            {(d.transactions || []).length === 0 ? (
              <p className="pw-muted text-sm">No wallet activity yet.</p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {d.transactions.map((t: any) => (
                  <div key={t.id} className="pw-panel p-3 flex items-center gap-3 text-sm">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate">{TRANSACTION_LABEL[t.kind] || t.kind}{t.meta?.name ? ` · ${t.meta.name}` : t.meta?.questId ? ` · ${t.meta.questId}` : t.meta?.action ? ` · ${t.meta.action}` : ''}</p>
                      <p className="text-[11px] pw-faint">{new Date(t.createdAt).toLocaleString()}</p>
                    </div>
                    <span className="font-extrabold shrink-0 tabular-nums" style={{ color: t.amount >= 0 ? 'var(--mint)' : 'var(--pink)' }}>
                      {t.amount >= 0 ? '+' : ''}{t.amount} {t.currency}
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
