import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Flag,
  Gift,
  Heart,
  HeartHandshake,
  HelpCircle,
  PartyPopper,
  Search,
  Send,
  Sparkles,
  Star,
  UserMinus,
  UserPlus,
  Users,
  Hand,
} from 'lucide-react';
import { getCharacter } from '@pawbit/engine';
import { api, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { EmptyState, ErrorBox, Field, Modal, PageHeader, PageLoader, Pill, Spinner, StatBar } from '../components/ui';
import { PetCanvas } from '../components/PetCanvas';
import { PixelIcon } from '../components/PixelIcon';
import { HabitatRoom } from '../components/HabitatRoom';
import { formatDate, formatRelative } from '../lib/i18n';
import { MOOD_LABEL, petMoodKey } from '../components/PetCard';
import PostcardStudio from '../components/PostcardStudio';

const REACTIONS: { id: string; labelKey: string; sentKey: string; icon: any; color: string }[] = [
  { id: 'wave', labelKey: 'social.react.wave', sentKey: 'social.react.waveSent', icon: Hand, color: 'var(--sky)' },
  { id: 'heart', labelKey: 'social.react.heart', sentKey: 'social.react.heartSent', icon: Heart, color: 'var(--pink)' },
  { id: 'star', labelKey: 'social.react.star', sentKey: 'social.react.starSent', icon: Star, color: 'var(--gold)' },
  { id: 'party', labelKey: 'social.react.party', sentKey: 'social.react.partySent', icon: PartyPopper, color: 'var(--mint)' },
];

export default function Social({ profileView = false }: { profileView?: boolean }) {
  if (profileView) return <FriendProfile />;
  return <SocialHome />;
}

// ════════════════════════════════════════════════════════════════════
//  Social home: friends, requests, search, gifts, feed
// ════════════════════════════════════════════════════════════════════
function SocialHome() {
  const { toast, locale, t } = useApp();
  const navigate = useNavigate();
  const overview = useAsync<any>(() => api('/social/overview'), []);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [posting, setPosting] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const id = window.setTimeout(async () => {
      try {
        const res = await api<any>(`/social/search?q=${encodeURIComponent(q)}`);
        if (!cancelled) setResults(res.results || []);
      } catch (err) {
        if (!cancelled) toast(errorMessage(err), 'error');
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [query, toast]);

  const reload = overview.reload;

  async function sendRequest(userId: string, name: string) {
    setBusy('req-' + userId);
    try {
      await api('/social/requests', { body: { toUserId: userId } });
      toast(t('social.toast.requestSent', { name }), 'success');
      reload();
      if (results) setResults(results.map((r) => (r.id === userId ? { ...r, relation: 'outgoing' } : r)));
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function respond(id: string, accept: boolean) {
    setBusy('respond-' + id);
    try {
      await api(`/social/requests/${id}/respond`, { body: { accept } });
      toast(accept ? t('social.toast.requestAccepted') : t('social.toast.requestDeclined'), accept ? 'success' : 'info');
      reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function removeFriend(id: string, name: string) {
    setBusy('remove-' + id);
    try {
      await api(`/social/friends/${id}`, { method: 'DELETE' });
      toast(t('social.toast.removed', { name }), 'info');
      reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function visit(userId: string, name: string) {
    setBusy('visit-' + userId);
    try {
      const res = await api<any>(`/social/visit/${userId}`, { body: {} });
      toast(res.message, 'success', t('social.toast.visited', { name }));
      reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function claimGift(giftId: string) {
    setBusy('gift-' + giftId);
    try {
      const res = await api<any>(`/social/gifts/${giftId}/claim`, { body: {} });
      toast(res.message || t('social.toast.giftClaimed'), 'success');
      reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function post() {
    if (posting) return;
    setPosting(true);
    try {
      await api('/social/posts', { body: { caption: caption.trim() || undefined } });
      setCaption('');
      toast(t('social.toast.postcardShared'), 'success');
      reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setPosting(false);
    }
  }

  if (overview.loading && !overview.data) return <PageLoader label={t('social.loading')} />;
  if (overview.error && !overview.data) return <ErrorBox message={overview.error} onRetry={overview.reload} />;
  const d = overview.data;
  const friends: any[] = d.friends || [];
  const incoming: any[] = d.incoming || [];
  const outgoing: any[] = d.outgoing || [];
  const suggestions: any[] = d.suggestions || [];
  const feed: any[] = d.feed || [];
  const giftsReceived: any[] = d.giftsReceived || [];
  const giftsSent: any[] = d.giftsSent || [];

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow={t('social.eyebrow')}
        title={t('social.title')}
        subtitle={t('social.subtitle')}
        actions={
          <>
            <Pill tone="mint"><Users size={12} /> {friends.length === 1 ? t('social.friendsOne', { count: friends.length }) : t('social.friendsOther', { count: friends.length })}</Pill>
            <Pill tone="lav"><Gift size={12} /> {giftsReceived.length === 1 ? t('social.giftsOne', { count: giftsReceived.length }) : t('social.giftsOther', { count: giftsReceived.length })}</Pill>
            <Link to="/settings?tab=privacy" className="pw-btn pw-btn-secondary pw-btn-sm">{t('social.privacySettings')}</Link>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-5 items-start">
        {/* Left column */}
        <div className="space-y-4">
          {/* Search */}
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><Search size={18} className="text-[var(--lav)]" /> {t('social.findPlayers')}</h2>
            <label className="sr-only" htmlFor="friend-search">{t('social.searchLabel')}</label>
            <input id="friend-search" className="pw-input" placeholder={t('social.searchPlaceholder')} value={query} onChange={(e) => setQuery(e.target.value)} maxLength={30} />
            {searching && <p className="text-xs pw-faint mt-2 flex items-center gap-1.5"><Spinner size={12} /> {t('social.searching')}</p>}
            {results !== null && !searching && (
              <div className="mt-3 space-y-2">
                {results.length === 0 ? (
                  <p className="text-sm pw-muted">{t('social.noResults', { query: query.trim() })}</p>
                ) : (
                  results.map((r) => (
                    <div key={r.id} className="pw-panel p-3 flex items-center gap-3">
                      {r.pet ? (
                        <PetCanvas characterId={r.pet.characterId} stage={r.pet.stage} branchId={r.pet.branch} size={44} particles={false} title={r.pet.name} />
                      ) : (
                        <div className="w-11 h-11 rounded-2xl grid place-items-center bg-[var(--surface-3)] shrink-0"><Users size={18} /></div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm truncate">{r.displayName}</p>
                        <p className="text-[11px] pw-muted truncate">{r.pet ? t('social.petLine', { name: r.pet.name, character: r.pet.characterName, level: r.pet.level }) : t('social.noCompanion')}{r.bio ? ` · ${r.bio}` : ''}</p>
                      </div>
                      {r.relation === 'friend' ? (
                        <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => navigate(`/friends/${r.id}`)}>{t('social.view')}</button>
                      ) : r.relation === 'outgoing' ? (
                        <span className="pw-chip">{t('social.pending')}</span>
                      ) : r.relation === 'incoming' ? (
                        <span className="pw-chip pw-chip-gold">{t('social.wantsFriends')}</span>
                      ) : (
                        <button className="pw-btn pw-btn-sm" onClick={() => sendRequest(r.id, r.displayName)} disabled={busy === 'req-' + r.id}>
                          {busy === 'req-' + r.id ? <Spinner size={13} /> : <UserPlus size={14} />} {t('social.addFriend')}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
            {suggestions.length > 0 && results === null && (
              <div className="mt-4">
                <p className="pw-eyebrow mb-2">{t('social.suggestedPlayers')}</p>
                <div className="space-y-2">
                  {suggestions.slice(0, 5).map((s) => (
                    <div key={s.id} className="pw-panel p-2.5 flex items-center gap-3">
                      {s.pet ? (
                        <PetCanvas characterId={s.pet.characterId} stage={s.pet.stage} branchId={s.pet.branch} size={40} particles={false} title={s.pet.name} />
                      ) : (
                        <div className="w-10 h-10 rounded-xl grid place-items-center bg-[var(--surface-3)] shrink-0"><Users size={16} /></div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm truncate">{s.displayName}</p>
                        <p className="text-[11px] pw-muted truncate">{s.pet ? t('social.petLineShort', { name: s.pet.name, character: s.pet.characterName }) : t('social.newPlayer')}</p>
                      </div>
                      <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => sendRequest(s.id, s.displayName)} disabled={busy === 'req-' + s.id}>
                        {busy === 'req-' + s.id ? <Spinner size={13} /> : <UserPlus size={13} />} {t('social.add')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Requests */}
          {(incoming.length > 0 || outgoing.length > 0) && (
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><HeartHandshake size={18} className="text-[var(--pink)]" /> {t('social.friendRequests')}</h2>
              {incoming.length > 0 && (
                <div className="space-y-2 mb-3">
                  {incoming.map((r) => (
                    <div key={r.id} className="pw-panel p-3 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm truncate">{r.displayName}</p>
                        <p className="text-[11px] pw-faint">{t('social.sentTime', { time: formatRelative(r.createdAt, locale) })}</p>
                      </div>
                      <button className="pw-btn pw-btn-mint pw-btn-sm" onClick={() => respond(r.id, true)} disabled={busy === 'respond-' + r.id}>
                        {busy === 'respond-' + r.id ? <Spinner size={13} /> : <Check size={13} />} {t('social.accept')}
                      </button>
                      <button className="pw-btn pw-btn-ghost pw-btn-sm" onClick={() => respond(r.id, false)} disabled={busy === 'respond-' + r.id}>{t('social.decline')}</button>
                    </div>
                  ))}
                </div>
              )}
              {outgoing.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {outgoing.map((r) => (
                    <span key={r.id} className="pw-chip">{t('social.waitingFor', { name: r.displayName })}</span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Friends */}
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3">{t('social.friends')}</h2>
            {friends.length === 0 ? (
              <p className="pw-muted text-sm">{t('social.noFriends')}</p>
            ) : (
              <div className="space-y-2.5">
                {friends.map((f) => (
                  <div key={f.id} className="pw-panel p-3 flex flex-wrap items-center gap-3">
                    {f.pet ? (
                      <PetCanvas characterId={f.pet.characterId} stage={f.pet.stage} branchId={f.pet.branch} size={52} particles={false} title={f.pet.name} />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl grid place-items-center bg-[var(--surface-3)] shrink-0"><Users size={18} /></div>
                    )}
                    <div className="flex-1 min-w-[120px]">
                      <p className="font-bold text-sm truncate">{f.displayName}</p>
                      <p className="text-[11px] pw-muted truncate">{f.pet ? t('social.petLine', { name: f.pet.name, character: f.pet.characterName, level: f.pet.level }) : t('social.noCompanion')}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Link to={`/friends/${f.id}`} className="pw-btn pw-btn-secondary pw-btn-sm">{t('social.profile')}</Link>
                      <button className="pw-btn pw-btn-sm" onClick={() => visit(f.id, f.displayName)} disabled={!!busy || !f.pet}>
                        {busy === 'visit-' + f.id ? <Spinner size={13} /> : <HeartHandshake size={13} />} {t('social.visit')}
                      </button>
                      <button className="pw-icon-btn !w-8 !h-8" onClick={() => removeFriend(f.id, f.displayName)} disabled={busy === 'remove-' + f.id} aria-label={t('social.removeAria', { name: f.displayName })} title={t('social.removeTitle')}>
                        <UserMinus size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="text-[11px] pw-faint mt-3">{t('social.visitHint')}</p>
          </div>

          {/* Gifts */}
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><Gift size={18} className="text-[var(--pink)]" /> {t('social.gifts')}</h2>
            {giftsReceived.length === 0 && giftsSent.length === 0 ? (
              <p className="pw-muted text-sm">{t('social.noGifts')}</p>
            ) : (
              <>
                {giftsReceived.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {giftsReceived.map((g) => (
                      <div key={g.id} className="pw-panel p-3 flex items-center gap-3">
                        <PixelIcon icon={g.def?.icon || 'gift'} palette={g.def?.palette || ['#FFD166', '#FF8FB8', '#8B6CFF']} size={36} title={g.def?.name || t('social.gift')} />
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm">{t('social.giftReceived', { from: g.from_name, item: `${g.quantity > 1 ? `${g.quantity}× ` : ''}${g.def?.name || t('social.aGift')}` })}</p>
                          {g.message && <p className="text-xs pw-muted italic truncate">“{g.message}”</p>}
                          <p className="text-[10px] pw-faint">{formatRelative(g.created_at, locale)}</p>
                        </div>
                        <button className="pw-btn pw-btn-gold pw-btn-sm" onClick={() => claimGift(g.id)} disabled={busy === 'gift-' + g.id}>
                          {busy === 'gift-' + g.id ? <Spinner size={13} /> : <Gift size={13} />} {t('social.open')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {giftsSent.length > 0 && (
                  <div>
                    <p className="text-xs pw-muted mb-1.5">{t('social.giftsOpened')}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {giftsSent.map((g) => (
                        <span key={g.id} className="pw-chip">{g.quantity}× {g.def?.name || g.item_id}{g.to_name ? t('social.giftTo', { name: g.to_name }) : ''}</span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right column: postcards */}
        <div className="space-y-4">
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-1 flex items-center gap-2"><Sparkles size={18} className="text-[var(--gold)]" /> {t('social.sharePostcard')}</h2>
            <p className="pw-muted text-xs mb-3">{t('social.postcardHint')}</p>
            <textarea
              className="pw-textarea"
              rows={2}
              maxLength={140}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={t('social.postcardPlaceholder')}
              aria-label={t('social.postcardAria')}
            />
            <div className="flex items-center justify-between mt-2">
              <span className="text-[11px] pw-faint">{caption.length}/140</span>
              <button className="pw-btn pw-btn-sm" onClick={post} disabled={posting}>
                {posting ? <Spinner size={14} /> : <Send size={14} />} {t('social.sharePostcardBtn')}
              </button>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-3 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
              <p className="text-[11px] pw-faint">{t('social.studioHint')}</p>
              <button type="button" className="pw-btn pw-btn-secondary pw-btn-sm shrink-0" onClick={() => setStudioOpen(true)}>
                <Sparkles size={14} /> {t('social.openStudio')}
              </button>
            </div>
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3">{t('social.feed')}</h2>
            {feed.length === 0 ? (
              <EmptyState icon={<Sparkles size={22} />} title={t('social.feedQuietTitle')} text={t('social.feedQuietText')} />
            ) : (
              <div className="space-y-3">
                {feed.map((p) => (
                  <article key={p.id} className="pw-panel p-4">
                    <div className="flex items-center gap-3">
                      {p.pet ? (
                        <PetCanvas characterId={p.pet.characterId} stage={p.pet.stage} branchId={p.pet.branch} size={44} particles={false} title={p.pet.name} />
                      ) : (
                        <div className="w-11 h-11 rounded-2xl grid place-items-center bg-[var(--surface-3)] shrink-0"><Users size={17} /></div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm truncate">{p.authorName}</p>
                        <p className="text-[11px] pw-faint">{p.pet ? t('social.petLine', { name: p.pet.name, character: p.pet.characterName, level: p.pet.level }) : t('social.player')} · {formatRelative(p.createdAt, locale)}</p>
                      </div>
                      <span className="pw-chip !text-[10px]">{t('social.postcard')}</span>
                    </div>
                    <p className="text-sm mt-2.5 leading-relaxed">{p.text}</p>
                    {p.pet && (
                      <div className="flex justify-end mt-2">
                        <Link to={`/friends/${p.userId}`} className="text-xs font-extrabold text-[var(--lav)] hover:underline inline-flex items-center gap-1">
                          {t('social.viewProfile', { name: p.authorName })} <ArrowRight size={12} />
                        </Link>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <PostcardStudio
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        initialCaption={caption}
        onShared={() => overview.reload()}
      />
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
//  Friend profile: visit, reactions, gifting, report
// ════════════════════════════════════════════════════════════════════
function FriendProfile() {
  const { userId = '' } = useParams();
  const navigate = useNavigate();
  const { toast, refresh, t, locale } = useApp();
  const profile = useAsync<any>(() => api(`/social/users/${userId}`), [userId]);
  const [inventory, setInventory] = useState<any[] | null>(null);
  const [inventoryError, setInventoryError] = useState(false);
  const [giftItem, setGiftItem] = useState('');
  const [giftQty, setGiftQty] = useState(1);
  const [giftMsg, setGiftMsg] = useState('');
  const [visiting, setVisiting] = useState(false);
  const [visitResult, setVisitResult] = useState<any | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportBusy, setReportBusy] = useState(false);

  const p = profile.data?.profile;

  async function loadGiftFoods() {
    setInventoryError(false);
    try {
      const inv = await api<any>('/inventory');
      const foods = (inv.foods || []).filter((f: any) => f.quantity > 0);
      setInventory(foods);
      if (!foods.some((f: any) => f.id === giftItem)) {
        setGiftItem(foods[0]?.id || '');
        setGiftQty(1);
      }
    } catch (err) {
      toast(errorMessage(err), 'error');
      setInventory(null);
      setInventoryError(true);
    }
  }

  useEffect(() => {
    if (p?.relation === 'friend' && inventory === null && !inventoryError) void loadGiftFoods();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.relation]);

  async function doVisit() {
    if (!p) return;
    setVisiting(true);
    try {
      const res = await api<any>(`/social/visit/${p.id}`, { body: {} });
      setVisitResult(res);
      toast(res.message, 'success', t('social.toast.visited', { name: p.displayName }));
      void refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setVisiting(false);
    }
  }

  async function react(reaction: string, sent: string) {
    setBusy('react-' + reaction);
    try {
      await api('/social/reactions', { body: { toUserId: userId, reaction } });
      toast(t('social.toast.reactionSent', { sent, name: p?.displayName }), 'success');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function sendGift() {
    if (!giftItem) return;
    setBusy('gift');
    try {
      await api('/social/gifts', { body: { toUserId: userId, itemId: giftItem, quantity: giftQty, message: giftMsg.trim() || undefined } });
      toast(t('social.toast.giftSent'), 'success');
      setGiftMsg('');
      setGiftQty(1);
      void loadGiftFoods();
      void refresh();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function sendRequest() {
    setBusy('request');
    try {
      await api('/social/requests', { body: { toUserId: userId } });
      toast(t('social.toast.requestSentShort'), 'success');
      profile.reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    if (reportReason.trim().length < 3) return;
    setReportBusy(true);
    try {
      const res = await api<any>('/social/reports', { body: { targetType: 'user', targetUserId: userId, reason: reportReason.trim() } });
      toast(res.message || t('social.toast.reportSent'), 'success');
      setReportOpen(false);
      setReportReason('');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setReportBusy(false);
    }
  }

  if (profile.loading && !profile.data) return <PageLoader label={t('social.loadingProfile')} />;
  if (profile.error && !profile.data) {
    return (
      <div className="pw-page">
        <ErrorBox message={profile.error} onRetry={profile.reload} />
        <button className="pw-btn pw-btn-secondary pw-btn-sm mt-4" onClick={() => navigate('/friends')}><ArrowLeft size={14} /> {t('social.backToFriends')}</button>
      </div>
    );
  }
  if (!p) {
    return (
      <div className="pw-page">
        <ErrorBox message={t('social.profileUnavailable')} onRetry={profile.reload} />
        <button className="pw-btn pw-btn-secondary pw-btn-sm mt-4" onClick={() => navigate('/friends')}><ArrowLeft size={14} /> {t('social.backToFriends')}</button>
      </div>
    );
  }
  const isFriend = p.relation === 'friend';
  const pets: any[] = p.pets || [];
  const selectedFood = (inventory || []).find((f) => f.id === giftItem);

  return (
    <div className="pw-page">
      <button className="pw-btn pw-btn-ghost pw-btn-sm mb-3" onClick={() => navigate('/friends')}><ArrowLeft size={15} /> {t('social.backToFriends')}</button>

      <div className="pw-card p-5 sm:p-6 mb-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl grid place-items-center font-display font-semibold text-2xl text-white shrink-0" style={{ background: 'linear-gradient(135deg, var(--primary), var(--primary-2))' }}>
              {p.displayName.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display font-semibold text-3xl">{p.displayName}</h1>
                <Pill tone={isFriend ? 'mint' : p.relation === 'self' ? 'lav' : 'default'}>
                  {isFriend ? t('social.friend') : p.relation === 'self' ? t('social.thatYou') : p.relation === 'outgoing' ? t('social.requestSent') : p.relation === 'incoming' ? t('social.wantsFriends') : t('social.notFriends')}
                </Pill>
              </div>
              <p className="pw-muted text-sm mt-1">{t('social.joined', { date: formatDate(p.joinedAt, locale, { month: 'long', year: 'numeric' }) })}</p>
              {p.bio && <p className="text-sm mt-1.5 max-w-xl">{p.bio}</p>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isFriend && (
              <button className="pw-btn" onClick={doVisit} disabled={visiting}>
                {visiting ? <Spinner size={15} /> : <HeartHandshake size={15} />} {visiting ? t('social.visiting') : t('social.visitHome', { name: p.displayName })}
              </button>
            )}
            {p.relation === 'none' && (
              <button className="pw-btn" onClick={sendRequest} disabled={busy === 'request'}>
                {busy === 'request' ? <Spinner size={15} /> : <UserPlus size={15} />} {t('social.sendRequest')}
              </button>
            )}
            {p.relation !== 'self' && (
              <button className="pw-btn pw-btn-secondary" onClick={() => setReportOpen(true)}><Flag size={14} /> {t('social.report')}</button>
            )}
          </div>
        </div>
        {isFriend && (
          <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
            <span className="text-xs font-bold pw-muted mr-1">{t('social.sendReaction')}</span>
            {REACTIONS.map((r) => (
              <button key={r.id} className="pw-chip hover:border-[var(--lav)] !py-1.5" style={{ color: r.color }} onClick={() => react(r.id, t(r.sentKey))} disabled={busy === 'react-' + r.id}>
                <r.icon size={13} /> {t(r.labelKey)}
              </button>
            ))}
          </div>
        )}
      </div>

      {!isFriend ? (
        <div className="pw-card p-6 text-center">
          <HelpCircle size={28} className="mx-auto text-[var(--lav)] mb-2" />
          <p className="font-bold">{t('social.friendsOnlyTitle')}</p>
          <p className="pw-muted text-sm mt-1 max-w-md mx-auto">
            {p.relation === 'outgoing' ? t('social.friendsOnlyPending') : p.relation === 'incoming' ? t('social.friendsOnlyIncoming') : t('social.friendsOnlyNone')}
          </p>
          {p.relation === 'incoming' && <Link to="/friends" className="pw-btn mt-4 pw-btn-sm">{t('social.reviewRequests')}</Link>}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5 items-start">
          <div className="space-y-4">
            {pets.length === 0 ? (
              <div className="pw-card p-8 text-center"><p className="pw-muted">{t('social.friendNoPet')}</p></div>
            ) : (
              pets.map((pet) => {
                const character = getCharacter(pet.characterId);
                const mood = MOOD_LABEL[petMoodKey(pet)] || { label: pet.mood };
                return (
                  <div key={pet.id} className="pw-card p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div>
                        <h2 className="font-display font-semibold text-2xl">{pet.name}</h2>
                        <p className="text-xs pw-muted">{t('social.petLine', { name: character.name, character: character.species, level: pet.level })} · <span className="capitalize">{pet.stage}</span></p>
                      </div>
                      <div className="flex gap-1.5">
                        <Pill tone="pink"><Heart size={11} /> {t('social.friendshipCount', { count: pet.friendship })}</Pill>
                        <Pill tone="mint">{mood.label}</Pill>
                      </div>
                    </div>
                    {pet.habitat ? (
                      <HabitatRoom habitat={pet.habitat} pet={{ characterId: pet.characterId, stage: pet.stage, branch: pet.branch, equipped: pet.equipped, sleeping: pet.sleeping, animation: pet.sleeping ? 'sleep' : 'happy' }} petSize={170} />
                    ) : (
                      <div className="pw-panel p-6 grid place-items-center">
                        <PetCanvas characterId={pet.characterId} stage={pet.stage} branchId={pet.branch} equipped={pet.equipped} size={150} title={pet.name} />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-4">
            {/* Gifts */}
            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-xl mb-1 flex items-center gap-2"><Gift size={18} className="text-[var(--pink)]" /> {t('social.sendGift')}</h2>
              <p className="pw-muted text-xs mb-3">{t('social.sendGiftHint', { name: p.displayName })}</p>
              {inventoryError ? (
                <div className="text-center pw-panel p-4">
                  <p className="text-sm pw-muted">{t('social.bagLoadError')}</p>
                  <button className="pw-btn pw-btn-sm mt-2" onClick={() => void loadGiftFoods()}>{t('social.tryAgain')}</button>
                </div>
              ) : inventory === null ? (
                <p className="text-sm pw-faint flex items-center gap-1.5"><Spinner size={13} /> {t('social.openingBag')}</p>
              ) : inventory.length === 0 ? (
                <div className="text-center pw-panel p-4">
                  <p className="text-sm pw-muted">{t('social.noFoodToGive')}</p>
                  <Link to="/shop/food" className="pw-btn pw-btn-sm mt-2">{t('social.buyFood')}</Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <Field label={t('social.food')} htmlFor="gift-item">
                    <select id="gift-item" className="pw-select" value={giftItem} onChange={(e) => { setGiftItem(e.target.value); setGiftQty(1); }}>
                      {inventory.map((f) => (
                        <option key={f.id} value={f.id}>{t('social.haveCount', { name: f.name, count: f.quantity })}</option>
                      ))}
                    </select>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t('social.quantity')} htmlFor="gift-qty">
                      <select id="gift-qty" className="pw-select" value={giftQty} onChange={(e) => setGiftQty(Number(e.target.value))}>
                        {[1, 2, 3, 4, 5].filter((n) => n <= (selectedFood?.quantity || 1)).map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </Field>
                    <div className="flex items-end pb-2">
                      {selectedFood && (
                        <div className="flex items-center gap-2">
                          <PixelIcon icon={selectedFood.icon} palette={selectedFood.palette} size={32} title={selectedFood.name} />
                          <span className="text-[11px] pw-muted leading-tight">{selectedFood.name}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <Field label={t('social.noteOptional')} htmlFor="gift-msg">
                    <input id="gift-msg" className="pw-input" maxLength={140} value={giftMsg} onChange={(e) => setGiftMsg(e.target.value)} placeholder={t('social.giftPlaceholder')} />
                  </Field>
                  <button className="pw-btn w-full" onClick={sendGift} disabled={busy === 'gift' || !giftItem}>
                    {busy === 'gift' ? <Spinner size={15} /> : <Gift size={15} />} {t('social.sendGift')}
                  </button>
                </div>
              )}
            </div>

            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-lg mb-1">{t('social.visitReminder')}</h2>
              <p className="text-xs pw-muted leading-relaxed">{t('social.visitReminderText', { name: p.displayName })}</p>
            </div>
          </div>
        </div>
      )}

      {/* Visit result */}
      <Modal
        open={!!visitResult}
        onClose={() => setVisitResult(null)}
        title={t('social.lovelyVisit')}
        wide
        footer={<button className="pw-btn pw-btn-sm" onClick={() => setVisitResult(null)}>{t('social.close')}</button>}
      >
        {visitResult && (
          <div>
            <p className="text-sm font-bold mb-1">{visitResult.message}</p>
            {visitResult.host?.pet && (
              <>
                <div className="flex items-center gap-2 text-xs pw-muted mb-2">
                  <Sparkles size={13} className="text-[var(--gold)]" /> {t('social.homeOf', { name: visitResult.host.ownerName })}
                </div>
                <HabitatRoom
                  habitat={visitResult.host.habitat || { wallpaper: 'wall-starlight', flooring: 'floor-wood', placed: [] }}
                  pet={{ characterId: visitResult.host.pet.characterId, stage: visitResult.host.pet.stage, branch: visitResult.host.pet.branch, equipped: visitResult.host.equipped || [], sleeping: visitResult.host.pet.sleeping }}
                  petSize={180}
                />
              </>
            )}
            {(visitResult.unlocked || []).length > 0 && (
              <div className="mt-3 space-y-1">
                {visitResult.unlocked.map((a: any) => (
                  <p key={a.id} className="pw-chip pw-chip-gold"><Star size={11} /> {t('social.achievementUnlocked', { name: a.name })}</p>
                ))}
              </div>
            )}
            {visitResult.pet && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="pw-panel p-2.5"><StatBar compact label={t('social.happiness')} value={visitResult.pet.stats.happiness} color="var(--pink)" /></div>
                <div className="pw-panel p-2.5"><StatBar compact label={t('social.socialAffinity')} value={visitResult.pet.affinity?.social ?? 0} color="var(--mint)" /></div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Report modal */}
      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title={t('social.reportTitle', { name: p.displayName })}>
        <form onSubmit={submitReport} className="space-y-4">
          <p className="text-sm pw-muted">{t('social.reportIntro')}</p>
          <Field label={t('social.reason')} htmlFor="report-reason">
            <textarea id="report-reason" className="pw-textarea" rows={4} maxLength={300} value={reportReason} onChange={(e) => setReportReason(e.target.value)} placeholder={t('social.reportPlaceholder')} required />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => setReportOpen(false)}>{t('social.cancel')}</button>
            <button type="submit" className="pw-btn pw-btn-danger pw-btn-sm" disabled={reportBusy || reportReason.trim().length < 3}>
              {reportBusy ? <Spinner size={14} /> : <Flag size={14} />} {t('social.submitReport')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
