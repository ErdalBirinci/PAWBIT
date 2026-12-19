import { Link } from 'react-router-dom';
import { useState } from 'react';
import { ArrowRight, Bell, CheckCircle2, Chrome, Coins, Gamepad2, Gift, Heart, PawPrint, Sparkles, Star, Users } from 'lucide-react';
import { CHARACTERS, GAMES } from '@pawbit/engine';
import { api, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { EmptyState, ErrorBox, PageHeader, PageLoader, Spinner } from '../components/ui';
import { PetCard } from '../components/PetCard';
import { PetCanvas } from '../components/PetCanvas';
import { PixelIcon } from '../components/PixelIcon';
import { AddToChromeButton } from '../components/AddToChrome';

export default function Dashboard() {
  const { me, t, refresh, toast } = useApp();
  const [claiming, setClaiming] = useState<string | null>(null);

  const dashboard = useAsync(async () => {
    const [petsRes, questsRes, notifRes] = await Promise.all([
      api<any>('/pets'),
      api<any>('/quests'),
      api<any>('/notifications'),
    ]);
    return { pets: petsRes.pets || [], slots: petsRes.slots, quests: questsRes.quests || [], eventQuests: questsRes.eventQuests || [], notifications: notifRes.notifications || [] };
  }, []);

  if (dashboard.loading && !dashboard.data) return <PageLoader label={t('dashx.loading')} />;
  if (dashboard.error && !dashboard.data) return <ErrorBox message={dashboard.error} onRetry={dashboard.reload} />;
  const d = dashboard.data!;
  const unread = d.notifications.filter((n: any) => !n.readAt).slice(0, 4);
  const questsDone = d.quests.filter((q: any) => q.complete && !q.claimed).length;
  const displayName = me?.user.displayName || t('dashx.defaultName');

  async function claim(questId: string) {
    setClaiming(questId);
    try {
      const res = await api<any>(`/quests/${questId}/claim`, { body: {} });
      toast(t('dashx.questToast', { coins: res.claimed?.coins ?? 0, xp: res.claimed?.xp ?? 0 }), 'success', t('dashx.rewardClaimed'));
      dashboard.reload();
      void refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setClaiming(null);
    }
  }

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow={t('dash.welcome') + ', ' + displayName}
        title={d.pets.length > 0 ? t('dashx.titleWithPets') : t('dash.title')}
        subtitle={d.pets.length > 0 ? t('dashx.slotsUsed', { count: d.pets.length, slots: d.slots, tier: me?.tier === 'premium' ? t('dashx.premiumMember') : t('dashx.freeMember') }) : t('dashx.subtitleEmpty')}
        actions={
          <>
            <Link to="/arcade" className="pw-btn pw-btn-secondary pw-btn-sm"><Gamepad2 size={15} /> {t('dashx.arcade')}</Link>
            <Link to="/adopt" className="pw-btn pw-btn-sm"><Heart size={15} /> {t('dash.adopt')}</Link>
          </>
        }
      />

      {d.eventQuests.length > 0 && (
        <div className="pw-card p-4 mb-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 justify-between" style={{ background: 'linear-gradient(110deg, rgba(139,108,255,.26), rgba(255,143,184,.16))' }}>
          <div className="flex items-center gap-3">
            <PixelIcon icon="gift" palette={['#FFE066', '#FF8FB8', '#8B6CFF']} size={38} />
            <div>
              <p className="font-bold text-sm flex items-center gap-2">
                <Sparkles size={14} className="text-[var(--gold)]" /> {t('dashx.eventLive', { name: d.eventQuests[0].eventName })}
              </p>
              <p className="pw-muted text-xs mt-0.5">{d.eventQuests[0].description || d.eventQuests[0].title}</p>
            </div>
          </div>
          <Link to="/shop/seasonal" className="pw-btn pw-btn-sm pw-btn-secondary shrink-0">{t('dashx.visitSeasonalShop')} <ArrowRight size={14} /></Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-5 items-start">
        {/* Left: pets */}
        <div className="space-y-5 min-w-0">
          {d.pets.length === 0 ? (
            <div className="pw-card p-6 sm:p-8">
              <EmptyState
                icon={<PawPrint size={26} />}
                title={t('dash.noPets')}
                text={t('dashx.noPetsText')}
                action={<Link to="/adopt" className="pw-btn pw-btn-lg mt-2"><Heart size={17} /> {t('dash.adopt')}</Link>}
              />
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 mt-6 opacity-90">
                {CHARACTERS.map((c) => (
                  <Link key={c.id} to="/adopt" className="pw-panel p-1.5 grid place-items-center hover:border-[var(--lav)] transition-colors" title={t('ui.characterShort', { name: c.name, species: c.species })}>
                    <PetCanvas characterId={c.id} stage="baby" size={62} particles={false} title={c.name} />
                    <span className="text-[10px] font-bold pw-muted mt-0.5">{c.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {d.pets.map((pet: any) => (
                <PetCard key={pet.id} pet={pet} />
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link to="/arcade" className="pw-card pw-card-hover p-4 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl grid place-items-center" style={{ background: 'rgba(139,108,255,.22)', color: 'var(--lav)' }}><Gamepad2 size={19} /></span>
              <span><span className="font-bold text-sm block">{t('dashx.minigameTitle')}</span><span className="text-xs pw-muted">{t('dashx.gamesCount', { count: GAMES.length })}</span></span>
            </Link>
            <Link to="/shop" className="pw-card pw-card-hover p-4 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl grid place-items-center" style={{ background: 'rgba(255,209,102,.2)', color: 'var(--gold)' }}><Gift size={19} /></span>
              <span><span className="font-bold text-sm block">{t('dashx.shopTitle')}</span><span className="text-xs pw-muted">{t('dashx.shopText')}</span></span>
            </Link>
            <Link to="/friends" className="pw-card pw-card-hover p-4 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl grid place-items-center" style={{ background: 'rgba(111,231,200,.18)', color: 'var(--mint)' }}><Users size={19} /></span>
              <span><span className="font-bold text-sm block">{t('dashx.friendsTitle')}</span><span className="text-xs pw-muted">{t('dashx.friendsText')}</span></span>
            </Link>
          </div>

          {d.pets.length > 0 && (
            <div className="pw-card p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <div className="min-w-0">
                <p className="font-bold text-sm flex items-center gap-2"><Chrome size={15} className="text-[var(--lav)] shrink-0" /> {t('chrome.cardTitle')}</p>
                <p className="text-xs pw-muted mt-0.5">{t('chrome.cardText')}</p>
              </div>
              <AddToChromeButton size="sm" className="shrink-0" />
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-4 min-w-0">
          <div className="pw-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-xl">{t('dashx.wallet')}</h2>
              <Link to="/membership" className="text-xs font-extrabold text-[var(--lav)] hover:underline">
                {me?.tier === 'premium' ? t('dashx.premium') : t('dashx.upgrade')}
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="pw-panel p-3">
                <p className="text-[11px] pw-faint font-bold flex items-center gap-1"><Coins size={12} /> {t('common.coins')}</p>
                <p className="font-display font-semibold text-2xl mt-0.5">{me?.wallet.coins ?? 0}</p>
              </div>
              <div className="pw-panel p-3">
                <p className="text-[11px] pw-faint font-bold flex items-center gap-1"><Sparkles size={12} /> {t('common.gems')}</p>
                <p className="font-display font-semibold text-2xl mt-0.5">{me?.wallet.gems ?? 0}</p>
              </div>
            </div>
            <p className="text-xs pw-muted mt-3">{t('dashx.walletTip')}</p>
          </div>

          <div className="pw-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-xl">{t('dashx.dailyQuests')}</h2>
              <Link to="/quests" className="text-xs font-extrabold text-[var(--lav)] hover:underline flex items-center gap-1">
                {t('dashx.all')} {questsDone > 0 ? t('dashx.toClaim', { count: questsDone }) : ''} <ArrowRight size={12} />
              </Link>
            </div>
            <div className="space-y-2.5">
              {d.quests.slice(0, 4).map((q: any) => (
                <div key={q.id} className="flex items-center gap-3">
                  <span className={`w-6 h-6 rounded-lg grid place-items-center shrink-0 ${q.claimed ? 'bg-[rgba(111,231,200,.18)] text-[var(--mint)]' : q.complete ? 'bg-[rgba(255,209,102,.2)] text-[var(--gold)]' : 'bg-[var(--surface-3)] pw-faint'}`}>
                    {q.claimed ? <CheckCircle2 size={14} /> : <Star size={13} />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-2 text-xs">
                      <span className="font-bold truncate">{q.name}</span>
                      <span className="pw-faint shrink-0">{q.progress}/{q.target}</span>
                    </div>
                    <div className="pw-bar mt-1" style={{ height: 5 }}>
                      <div className="pw-bar-fill" style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%`, ['--bar-color' as any]: q.claimed ? 'var(--mint)' : 'var(--gold)' }} />
                    </div>
                  </div>
                  {q.complete && !q.claimed && (
                    <button className="pw-btn pw-btn-gold pw-btn-sm !px-2.5 !py-1 text-[11px]" onClick={() => claim(q.id)} disabled={claiming === q.id}>
                      {claiming === q.id ? <Spinner size={12} /> : `+${q.coins}`}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="pw-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-xl">{t('common.notifications')}</h2>
              <Link to="/notifications" className="text-xs font-extrabold text-[var(--lav)] hover:underline">{t('dashx.seeAll')}</Link>
            </div>
            {unread.length === 0 ? (
              <p className="text-sm pw-muted flex items-center gap-2"><Bell size={15} /> {t('dashx.caughtUp')}</p>
            ) : (
              <div className="space-y-2.5">
                {unread.map((n: any) => (
                  <div key={n.id} className="flex gap-2.5">
                    <span className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: n.kind === 'gift' ? 'var(--pink)' : n.kind === 'social' ? 'var(--mint)' : 'var(--lav)' }} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-snug">{n.title}</p>
                      <p className="text-xs pw-muted leading-snug mt-0.5">{n.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
