import { useState } from 'react';
import { Check, CheckCircle2, Gift, Lock, Sparkles, Star, Trophy } from 'lucide-react';
import { getCharacter } from '@pawbit/engine';
import { api, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { ErrorBox, PageHeader, PageLoader, Pill, Spinner, Tabs } from '../components/ui';
import { PixelIcon } from '../components/PixelIcon';

const QUEST_ICON: Record<string, string> = { feed: 'bowl', water: 'drop', game: 'game', clean: 'broom', affection: 'heart', learn: 'book', social: 'friends' };
const QUEST_PALETTE: Record<string, [string, string, string]> = {
  bowl: ['#FF9B6B', '#E86A4A', '#FFE066'],
  game: ['#C9B8FF', '#8B6CFF', '#FF8FB8'],
  drop: ['#7FD8FF', '#4A9EE8', '#FFFFFF'],
  broom: ['#FFD166', '#C98A5B', '#FF8FB8'],
  heart: ['#FF8FB3', '#E8506A', '#FFC2D6'],
  book: ['#FFD166', '#8B6CFF', '#7FD8FF'],
  friends: ['#6FE7C8', '#2BB0A0', '#FF8FB8'],
  star: ['#FFE066', '#FFB84D', '#FFF7E0'],
};

export default function Quests() {
  const { refresh, toast } = useApp();
  const [tab, setTab] = useState<'quests' | 'achievements'>('quests');
  const [achFilter, setAchFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [busy, setBusy] = useState<string | null>(null);

  const quests = useAsync<any>(() => api('/quests'), []);
  const achievements = useAsync<any>(() => api('/achievements'), []);

  const eventQuests: any[] = quests.data?.eventQuests || [];
  const questList: any[] = quests.data?.quests || [];
  const list: any[] = achievements.data?.achievements || [];
  const filtered = list.filter((a) => (achFilter === 'all' ? true : achFilter === 'unlocked' ? a.unlockedAt : !a.unlockedAt));

  async function claim(id: string) {
    if (busy) return;
    setBusy(id);
    try {
      const res = await api<any>(`/quests/${id}/claim`, { body: {} });
      toast(`+${res.claimed?.coins ?? 0} coins, +${res.claimed?.xp ?? 0} XP`, 'success', 'Quest reward claimed');
      quests.reload();
      achievements.reload();
      void refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  if ((quests.loading && !quests.data) || (achievements.loading && !achievements.data)) return <PageLoader label="Checking today's quests…" />;
  if (quests.error && !quests.data) return <ErrorBox message={quests.error} onRetry={quests.reload} />;
  if (achievements.error && !achievements.data) return <ErrorBox message={achievements.error} onRetry={achievements.reload} />;

  const completedToday = questList.filter((q) => q.claimed).length;
  const unlocked = achievements.data?.unlocked ?? 0;
  const total = achievements.data?.total ?? 0;

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow="Quests & Achievements"
        title="Small goals, real rewards"
        subtitle="Daily quests reset each day in your local time zone. Achievements unlock once per account and celebrate real milestones. No pressure, no punishment for missing a day."
        actions={
          <>
            <Pill tone="gold"><Star size={12} /> {completedToday}/{questList.length} quests claimed today</Pill>
            <Pill tone="lav"><Trophy size={12} /> {unlocked}/{total} achievements</Pill>
          </>
        }
      />

      <Tabs
        className="mb-5"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'quests', label: 'Daily quests', icon: <CheckCircle2 size={14} />, count: questList.length },
          { id: 'achievements', label: 'Achievements', icon: <Trophy size={14} />, count: total },
        ]}
      />

      {tab === 'quests' ? (
        <div className="space-y-5">
          {quests.data?.dateKey && (
            <div className="pw-card p-4 flex items-center justify-between gap-3">
              <p className="text-sm pw-muted">
                <span className="font-bold text-[var(--text)]">Today · {quests.data.dateKey}</span> — quests refresh automatically each new day.
              </p>
              <span className="pw-chip pw-chip-mint hidden sm:inline-flex"><Check size={12} /> {completedToday} of {questList.length} claimed</span>
            </div>
          )}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {questList.map((q) => {
              const pct = Math.min(100, (q.progress / Math.max(1, q.target)) * 100);
              return (
                <article key={q.id} className={`pw-card p-4 flex flex-col gap-3 ${q.claimed ? 'opacity-85' : ''}`} style={{ borderColor: q.complete && !q.claimed ? 'rgba(255,209,102,.5)' : undefined }}>
                  <div className="flex items-start gap-3">
                    <div className="w-[52px] h-[52px] rounded-2xl grid place-items-center shrink-0" style={{ background: 'radial-gradient(circle, rgba(139,108,255,.28), transparent 70%)', border: '1px solid var(--border)' }}>
                      <PixelIcon icon={QUEST_ICON[q.id] || 'star'} palette={QUEST_PALETTE[QUEST_ICON[q.id] || 'star'] || QUEST_PALETTE.star} size={34} title={q.name} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display font-semibold text-lg leading-tight">{q.name}</h2>
                      <p className="pw-muted text-xs mt-0.5 leading-snug">{q.description}</p>
                    </div>
                    {q.claimed && <span className="w-7 h-7 rounded-xl grid place-items-center bg-[rgba(111,231,200,.2)] text-[var(--mint)] shrink-0"><Check size={16} /></span>}
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="pw-muted">Progress</span>
                      <span>{q.progress}/{q.target}</span>
                    </div>
                    <div className="pw-bar" style={{ height: 9 }}>
                      <div className="pw-bar-fill" style={{ width: `${pct}%`, ['--bar-color' as any]: q.claimed ? 'var(--mint)' : q.complete ? 'var(--gold)' : 'var(--primary)' }} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex gap-1.5">
                      <Pill tone="gold" className="!text-[11px]">+{q.coins} coins</Pill>
                      <Pill tone="lav" className="!text-[11px]">+{q.xp} XP</Pill>
                    </div>
                    {q.claimed ? (
                      <span className="pw-chip pw-chip-mint">Claimed</span>
                    ) : q.complete ? (
                      <button className="pw-btn pw-btn-gold pw-btn-sm" onClick={() => claim(q.id)} disabled={!!busy}>
                        {busy === q.id ? <Spinner size={14} /> : <Gift size={14} />} Claim reward
                      </button>
                    ) : (
                      <span className="text-[11px] pw-faint">Keep going</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {eventQuests.length > 0 && (
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-1 flex items-center gap-2"><Sparkles size={18} className="text-[var(--gold)]" /> Seasonal challenges</h2>
              <p className="pw-muted text-sm mb-4">Limited-time event goals. Seasonal foods, outfits and decorations are available in the shop while the event runs.</p>
              <div className="grid sm:grid-cols-2 gap-3">
                {eventQuests.map((eq: any, i: number) => (
                  <div key={`${eq.eventId}-${i}`} className="pw-panel p-4" style={{ borderColor: `${eq.accent || '#8B6CFF'}55` }}>
                    <p className="pw-eyebrow !text-[10px] mb-1" style={{ color: eq.accent }}>{eq.eventName}</p>
                    <p className="font-bold">{eq.title || eq.name || 'Seasonal challenge'}</p>
                    <p className="pw-muted text-sm mt-1">{eq.description}</p>
                    {(eq.coins || eq.xp) && (
                      <div className="flex gap-1.5 mt-2">
                        {eq.coins ? <Pill tone="gold" className="!text-[11px]">+{eq.coins} coins</Pill> : null}
                        {eq.xp ? <Pill tone="lav" className="!text-[11px]">+{eq.xp} XP</Pill> : null}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="pw-card p-4 mb-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
              <p className="text-sm font-bold flex items-center gap-2"><Trophy size={16} className="text-[var(--gold)]" /> Collection progress</p>
              <span className="pw-chip pw-chip-lav">{unlocked}/{total} unlocked</span>
            </div>
            <div className="pw-bar" style={{ height: 10 }}>
              <div className="pw-bar-fill" style={{ width: `${total ? (unlocked / total) * 100 : 0}%`, ['--bar-color' as any]: 'var(--gold)' }} />
            </div>
            <div className="mt-3">
              <Tabs
                active={achFilter}
                onChange={setAchFilter}
                tabs={[
                  { id: 'all', label: 'All', count: total },
                  { id: 'unlocked', label: 'Unlocked', count: unlocked },
                  { id: 'locked', label: 'Locked', count: total - unlocked },
                ]}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((a) => {
              const unlockedAch = !!a.unlockedAt;
              return (
                <article key={a.id} className={`pw-card p-4 flex flex-col gap-2.5 ${unlockedAch ? '' : 'opacity-75'}`} style={{ borderColor: unlockedAch ? 'rgba(255,209,102,.45)' : undefined }}>
                  <div className="flex items-start gap-3">
                    <div className="w-[54px] h-[54px] rounded-2xl grid place-items-center shrink-0 relative" style={{ background: unlockedAch ? 'radial-gradient(circle, rgba(255,209,102,.32), transparent 70%)' : 'var(--surface)', border: '1px solid var(--border)' }}>
                      <PixelIcon icon={a.icon || 'trophy'} palette={unlockedAch ? ['#FFE066', '#FFB84D', '#FF8FB8'] : ['#8D82B5', '#65578A', '#3A3260']} size={36} title={a.name} dim={!unlockedAch} />
                      {!unlockedAch && <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-lg grid place-items-center bg-[var(--surface-2)] border" style={{ borderColor: 'var(--border)' }}><Lock size={11} /></span>}
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display font-semibold text-lg leading-tight">{a.name}</h2>
                      <p className="pw-muted text-xs mt-0.5 leading-snug">{a.description}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-auto pt-1">
                    {a.coins > 0 && <Pill tone="gold" className="!text-[10px]">+{a.coins} coins</Pill>}
                    {a.gems > 0 && <Pill tone="lav" className="!text-[10px]">+{a.gems} gems</Pill>}
                    {a.xp > 0 && <Pill className="!text-[10px]">+{a.xp} XP</Pill>}
                    {a.scope === 'character' && a.characterId && <Pill tone="pink" className="!text-[10px]">{getCharacter(a.characterId).name} personal</Pill>}
                  </div>
                  {unlockedAch ? (
                    <p className="text-[11px] font-bold text-[var(--mint)] flex items-center gap-1.5"><Check size={12} /> Unlocked {new Date(a.unlockedAt).toLocaleDateString()}</p>
                  ) : (
                    <p className="text-[11px] pw-faint">Locked — keep playing to earn it.</p>
                  )}
                </article>
              );
            })}
            {filtered.length === 0 && (
              <div className="pw-card p-8 text-center col-span-full">
                <p className="pw-muted text-sm">
                  {achFilter === 'unlocked'
                    ? 'No achievements unlocked yet. Try feeding a pet or playing a game!'
                    : achFilter === 'locked'
                      ? 'Everything is unlocked. Amazing!'
                      : 'No achievements to show.'}
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
