import { Link } from 'react-router-dom';
import { Bell, Check, CheckCheck, Gift, HeartHandshake, PartyPopper, Sparkles, Star } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { EmptyState, ErrorBox, PageHeader, PageLoader, Pill, Spinner } from '../components/ui';
import { formatRelative } from '../lib/i18n';
import { useState } from 'react';

const KIND_META: Record<string, { icon: any; color: string; label: string }> = {
  system: { icon: Sparkles, color: 'var(--lav)', label: 'System' },
  social: { icon: HeartHandshake, color: 'var(--mint)', label: 'Social' },
  gift: { icon: Gift, color: 'var(--pink)', label: 'Gift' },
  friend: { icon: HeartHandshake, color: 'var(--mint)', label: 'Friends' },
  achievement: { icon: Star, color: 'var(--gold)', label: 'Achievement' },
  event: { icon: PartyPopper, color: 'var(--pink)', label: 'Event' },
  evolution: { icon: Sparkles, color: 'var(--lav)', label: 'Evolution' },
};

export default function Notifications() {
  const { refresh, toast, locale } = useApp();
  const list = useAsync<any>(() => api('/notifications'), []);
  const [busy, setBusy] = useState<string | null>(null);

  const items: any[] = list.data?.notifications || [];
  const unread = items.filter((n) => !n.readAt).length;

  async function markRead(id: number) {
    if (busy) return;
    setBusy('one-' + id);
    try {
      await api(`/notifications/${id}/read`, { body: {} });
      list.reload();
      void refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function markAll() {
    if (busy || unread === 0) return;
    setBusy('all');
    try {
      await api('/notifications/read-all', { body: {} });
      toast('All notifications marked as read.', 'success');
      list.reload();
      void refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  if (list.loading && !list.data) return <PageLoader label="Loading notifications…" />;
  if (list.error && !list.data) return <ErrorBox message={list.error} onRetry={list.reload} />;

  return (
    <div className="pw-page max-w-3xl">
      <PageHeader
        eyebrow="Notifications"
        title="What’s happened lately"
        subtitle="Care reminders, evolutions, achievements, gifts, visits and friend activity. No spam, no guilt — just useful updates."
        actions={
          <>
            <Pill tone={unread ? 'pink' : 'mint'}>{unread} unread</Pill>
            <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={markAll} disabled={unread === 0 || !!busy}>
              {busy === 'all' ? <Spinner size={14} /> : <CheckCheck size={14} />} Mark all as read
            </button>
          </>
        }
      />

      {items.length === 0 ? (
        <EmptyState icon={<Bell size={24} />} title="No notifications yet" text="When your companion hatches, evolves, gets a gift or a friend visits, it shows up here." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const meta = KIND_META[n.kind] || { icon: Bell, color: 'var(--lav)', label: n.kind };
            const Icon = meta.icon;
            const petId = n.data?.petId as string | undefined;
            const userId = n.data?.userId as string | undefined;
            const isUnread = !n.readAt;
            const showGallery = !!petId && (n.kind === 'evolution' || n.kind === 'event');
            return (
              <article
                key={n.id}
                className={`pw-card p-4 flex items-start gap-3.5 transition-colors ${isUnread ? '' : 'opacity-75'}`}
                style={{ borderColor: isUnread ? 'var(--border-strong)' : undefined }}
              >
                <span className="w-10 h-10 rounded-2xl grid place-items-center shrink-0 mt-0.5" style={{ background: 'var(--surface-3)', color: meta.color }}>
                  <Icon size={18} />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-bold text-sm leading-snug">{n.title}</h2>
                    {isUnread && <span className="w-2 h-2 rounded-full" style={{ background: 'var(--pink)' }} aria-label="Unread" />}
                    <span className="pw-chip !text-[10px]">{meta.label}</span>
                  </div>
                  <p className="pw-muted text-sm mt-1 leading-relaxed">{n.body}</p>
                  <p className="text-[11px] pw-faint mt-1.5">{formatRelative(n.createdAt, locale)} · {new Date(n.createdAt).toLocaleString()}</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {petId && (
                      <Link to={showGallery ? `/play/${petId}/evolution` : `/play/${petId}`} className="pw-chip hover:border-[var(--lav)]">
                        {showGallery ? 'Open evolution gallery' : 'Open companion'}
                      </Link>
                    )}
                    {n.kind === 'gift' && (
                      <Link to="/friends" className="pw-chip hover:border-[var(--lav)]">Open gifts</Link>
                    )}
                    {n.kind === 'friend' && (
                      <Link to={userId ? `/friends/${userId}` : '/friends'} className="pw-chip hover:border-[var(--lav)]">
                        {userId ? 'View player' : 'Open friends'}
                      </Link>
                    )}
                  </div>
                </div>
                {isUnread && (
                  <button className="pw-btn pw-btn-secondary pw-btn-sm shrink-0" onClick={() => markRead(n.id)} disabled={!!busy} aria-label={`Mark “${n.title}” as read`}>
                    {busy === 'one-' + n.id ? <Spinner size={13} /> : <Check size={13} />} <span className="hidden sm:inline">Mark read</span>
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
