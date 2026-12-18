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

const REACTIONS: { id: string; label: string; sent: string; icon: any; color: string }[] = [
  { id: 'wave', label: 'Wave', sent: 'a friendly wave', icon: Hand, color: 'var(--sky)' },
  { id: 'heart', label: 'Heart', sent: 'a warm heart', icon: Heart, color: 'var(--pink)' },
  { id: 'star', label: 'Star', sent: 'a shiny star', icon: Star, color: 'var(--gold)' },
  { id: 'party', label: 'Celebrate', sent: 'a tiny celebration', icon: PartyPopper, color: 'var(--mint)' },
];

export default function Social({ profileView = false }: { profileView?: boolean }) {
  if (profileView) return <FriendProfile />;
  return <SocialHome />;
}

// ════════════════════════════════════════════════════════════════════
//  Social home: friends, requests, search, gifts, feed
// ════════════════════════════════════════════════════════════════════
function SocialHome() {
  const { toast, locale } = useApp();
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
      toast(`Friend request sent to ${name}.`, 'success');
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
      toast(accept ? 'Friend request accepted!' : 'Request declined.', accept ? 'success' : 'info');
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
      toast(`${name} was removed from your friends.`, 'info');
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
      toast(res.message, 'success', `Visited ${name}`);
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
      toast(res.message || 'Gift claimed!', 'success');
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
      toast('Postcard shared with your friends!', 'success');
      reload();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setPosting(false);
    }
  }

  if (overview.loading && !overview.data) return <PageLoader label="Finding your friends…" />;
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
        eyebrow="Friends & Visits"
        title="Your little social world"
        subtitle="Add friends, visit their companions, exchange gifts and share postcards. Only friends can visit and see each other’s postcards."
        actions={
          <>
            <Pill tone="mint"><Users size={12} /> {friends.length} friend{friends.length === 1 ? '' : 's'}</Pill>
            <Pill tone="lav"><Gift size={12} /> {giftsReceived.length} gift{giftsReceived.length === 1 ? '' : 's'} to open</Pill>
            <Link to="/settings?tab=privacy" className="pw-btn pw-btn-secondary pw-btn-sm">Privacy settings</Link>
          </>
        }
      />

      <div className="grid lg:grid-cols-[1.05fr_1fr] gap-5 items-start">
        {/* Left column */}
        <div className="space-y-4">
          {/* Search */}
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><Search size={18} className="text-[var(--lav)]" /> Find players</h2>
            <label className="sr-only" htmlFor="friend-search">Search players by display name</label>
            <input id="friend-search" className="pw-input" placeholder="Search by display name (at least 2 characters)…" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={30} />
            {searching && <p className="text-xs pw-faint mt-2 flex items-center gap-1.5"><Spinner size={12} /> Searching…</p>}
            {results !== null && !searching && (
              <div className="mt-3 space-y-2">
                {results.length === 0 ? (
                  <p className="text-sm pw-muted">No discoverable players match “{query.trim()}”. Display names only — emails are never shown.</p>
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
                        <p className="text-[11px] pw-muted truncate">{r.pet ? `${r.pet.name} the ${r.pet.characterName} · Lv ${r.pet.level}` : 'No companion yet'}{r.bio ? ` · ${r.bio}` : ''}</p>
                      </div>
                      {r.relation === 'friend' ? (
                        <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => navigate(`/friends/${r.id}`)}>View</button>
                      ) : r.relation === 'outgoing' ? (
                        <span className="pw-chip">Pending</span>
                      ) : r.relation === 'incoming' ? (
                        <span className="pw-chip pw-chip-gold">Wants to be friends</span>
                      ) : (
                        <button className="pw-btn pw-btn-sm" onClick={() => sendRequest(r.id, r.displayName)} disabled={busy === 'req-' + r.id}>
                          {busy === 'req-' + r.id ? <Spinner size={13} /> : <UserPlus size={14} />} Add friend
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
            {suggestions.length > 0 && results === null && (
              <div className="mt-4">
                <p className="pw-eyebrow mb-2">Suggested players</p>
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
                        <p className="text-[11px] pw-muted truncate">{s.pet ? `${s.pet.name} the ${s.pet.characterName}` : 'New player'}</p>
                      </div>
                      <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => sendRequest(s.id, s.displayName)} disabled={busy === 'req-' + s.id}>
                        {busy === 'req-' + s.id ? <Spinner size={13} /> : <UserPlus size={13} />} Add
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
              <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><HeartHandshake size={18} className="text-[var(--pink)]" /> Friend requests</h2>
              {incoming.length > 0 && (
                <div className="space-y-2 mb-3">
                  {incoming.map((r) => (
                    <div key={r.id} className="pw-panel p-3 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm truncate">{r.displayName}</p>
                        <p className="text-[11px] pw-faint">Sent {formatRelative(r.createdAt, locale)}</p>
                      </div>
                      <button className="pw-btn pw-btn-mint pw-btn-sm" onClick={() => respond(r.id, true)} disabled={busy === 'respond-' + r.id}>
                        {busy === 'respond-' + r.id ? <Spinner size={13} /> : <Check size={13} />} Accept
                      </button>
                      <button className="pw-btn pw-btn-ghost pw-btn-sm" onClick={() => respond(r.id, false)} disabled={busy === 'respond-' + r.id}>Decline</button>
                    </div>
                  ))}
                </div>
              )}
              {outgoing.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {outgoing.map((r) => (
                    <span key={r.id} className="pw-chip">Waiting for {r.displayName}…</span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Friends */}
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3">Friends</h2>
            {friends.length === 0 ? (
              <p className="pw-muted text-sm">No friends yet. Search for a player above or send a request to a suggested player. Once they accept, you can visit, gift and share postcards.</p>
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
                      <p className="text-[11px] pw-muted truncate">{f.pet ? `${f.pet.name} the ${f.pet.characterName} · Lv ${f.pet.level}` : 'No companion yet'}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Link to={`/friends/${f.id}`} className="pw-btn pw-btn-secondary pw-btn-sm">Profile</Link>
                      <button className="pw-btn pw-btn-sm" onClick={() => visit(f.id, f.displayName)} disabled={!!busy || !f.pet}>
                        {busy === 'visit-' + f.id ? <Spinner size={13} /> : <HeartHandshake size={13} />} Visit
                      </button>
                      <button className="pw-icon-btn !w-8 !h-8" onClick={() => removeFriend(f.id, f.displayName)} disabled={busy === 'remove-' + f.id} aria-label={`Remove ${f.displayName} from friends`} title="Remove friend">
                        <UserMinus size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="text-[11px] pw-faint mt-3">Visits apply real happiness and social affinity to your companion and notify your friend. There is a 5-minute cooldown between visits to the same home.</p>
          </div>

          {/* Gifts */}
          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><Gift size={18} className="text-[var(--pink)]" /> Gifts</h2>
            {giftsReceived.length === 0 && giftsSent.length === 0 ? (
              <p className="pw-muted text-sm">No gifts yet. Open a friend’s profile to send them a snack from your bag.</p>
            ) : (
              <>
                {giftsReceived.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {giftsReceived.map((g) => (
                      <div key={g.id} className="pw-panel p-3 flex items-center gap-3">
                        <PixelIcon icon={g.def?.icon || 'gift'} palette={g.def?.palette || ['#FFD166', '#FF8FB8', '#8B6CFF']} size={36} title={g.def?.name || 'Gift'} />
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm">{g.from_name} sent you {g.quantity > 1 ? `${g.quantity}× ` : ''}{g.def?.name || 'a gift'}</p>
                          {g.message && <p className="text-xs pw-muted italic truncate">“{g.message}”</p>}
                          <p className="text-[10px] pw-faint">{formatRelative(g.created_at, locale)}</p>
                        </div>
                        <button className="pw-btn pw-btn-gold pw-btn-sm" onClick={() => claimGift(g.id)} disabled={busy === 'gift-' + g.id}>
                          {busy === 'gift-' + g.id ? <Spinner size={13} /> : <Gift size={13} />} Open
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {giftsSent.length > 0 && (
                  <div>
                    <p className="text-xs pw-muted mb-1.5">Gifts your friends opened:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {giftsSent.map((g) => (
                        <span key={g.id} className="pw-chip">{g.quantity}× {g.def?.name || g.item_id}{g.to_name ? ` to ${g.to_name}` : ''}</span>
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
            <h2 className="font-display font-semibold text-xl mb-1 flex items-center gap-2"><Sparkles size={18} className="text-[var(--gold)]" /> Share a postcard</h2>
            <p className="pw-muted text-xs mb-3">Postcards are visible only to you and your friends. Write a short caption or leave it empty for an automatic greeting.</p>
            <textarea
              className="pw-textarea"
              rows={2}
              maxLength={140}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Foxy just learned a new trick today!"
              aria-label="Postcard caption"
            />
            <div className="flex items-center justify-between mt-2">
              <span className="text-[11px] pw-faint">{caption.length}/140</span>
              <button className="pw-btn pw-btn-sm" onClick={post} disabled={posting}>
                {posting ? <Spinner size={14} /> : <Send size={14} />} Share postcard
              </button>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-3 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
              <p className="text-[11px] pw-faint">Choose a seasonal frame and download a 1200×800 PNG keepsake made from your companion’s room.</p>
              <button type="button" className="pw-btn pw-btn-secondary pw-btn-sm shrink-0" onClick={() => setStudioOpen(true)}>
                <Sparkles size={14} /> Open postcard studio
              </button>
            </div>
          </div>

          <div className="pw-card p-5">
            <h2 className="font-display font-semibold text-xl mb-3">Friends’ feed</h2>
            {feed.length === 0 ? (
              <EmptyState icon={<Sparkles size={22} />} title="The feed is quiet" text="Share a postcard or add friends to see their moments here." />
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
                        <p className="text-[11px] pw-faint">{p.pet ? `${p.pet.name} the ${p.pet.characterName} · Lv ${p.pet.level}` : 'Player'} · {formatRelative(p.createdAt, locale)}</p>
                      </div>
                      <span className="pw-chip !text-[10px]">Postcard</span>
                    </div>
                    <p className="text-sm mt-2.5 leading-relaxed">{p.text}</p>
                    {p.pet && (
                      <div className="flex justify-end mt-2">
                        <Link to={`/friends/${p.userId}`} className="text-xs font-extrabold text-[var(--lav)] hover:underline inline-flex items-center gap-1">
                          View {p.authorName}’s profile <ArrowRight size={12} />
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
  const { toast, refresh } = useApp();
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
      toast(res.message, 'success', `Visited ${p.displayName}`);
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
      toast(`You sent ${sent} to ${p?.displayName}.`, 'success');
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
      toast('Gift sent!', 'success');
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
      toast('Friend request sent.', 'success');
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
      toast(res.message || 'Report sent to moderators.', 'success');
      setReportOpen(false);
      setReportReason('');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setReportBusy(false);
    }
  }

  if (profile.loading && !profile.data) return <PageLoader label="Opening profile…" />;
  if (profile.error && !profile.data) {
    return (
      <div className="pw-page">
        <ErrorBox message={profile.error} onRetry={profile.reload} />
        <button className="pw-btn pw-btn-secondary pw-btn-sm mt-4" onClick={() => navigate('/friends')}><ArrowLeft size={14} /> Back to friends</button>
      </div>
    );
  }
  if (!p) {
    return (
      <div className="pw-page">
        <ErrorBox message="This profile is not available." onRetry={profile.reload} />
        <button className="pw-btn pw-btn-secondary pw-btn-sm mt-4" onClick={() => navigate('/friends')}><ArrowLeft size={14} /> Back to friends</button>
      </div>
    );
  }
  const isFriend = p.relation === 'friend';
  const pets: any[] = p.pets || [];
  const selectedFood = (inventory || []).find((f) => f.id === giftItem);

  return (
    <div className="pw-page">
      <button className="pw-btn pw-btn-ghost pw-btn-sm mb-3" onClick={() => navigate('/friends')}><ArrowLeft size={15} /> Back to friends</button>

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
                  {isFriend ? 'Friend' : p.relation === 'self' ? 'That’s you' : p.relation === 'outgoing' ? 'Request sent' : p.relation === 'incoming' ? 'Wants to be friends' : 'Not friends yet'}
                </Pill>
              </div>
              <p className="pw-muted text-sm mt-1">Joined {formatDate(p.joinedAt, 'en', { month: 'long', year: 'numeric' })}</p>
              {p.bio && <p className="text-sm mt-1.5 max-w-xl">{p.bio}</p>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isFriend && (
              <button className="pw-btn" onClick={doVisit} disabled={visiting}>
                {visiting ? <Spinner size={15} /> : <HeartHandshake size={15} />} {visiting ? 'Visiting…' : `Visit ${p.displayName}’s home`}
              </button>
            )}
            {p.relation === 'none' && (
              <button className="pw-btn" onClick={sendRequest} disabled={busy === 'request'}>
                {busy === 'request' ? <Spinner size={15} /> : <UserPlus size={15} />} Send friend request
              </button>
            )}
            {p.relation !== 'self' && (
              <button className="pw-btn pw-btn-secondary" onClick={() => setReportOpen(true)}><Flag size={14} /> Report</button>
            )}
          </div>
        </div>
        {isFriend && (
          <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
            <span className="text-xs font-bold pw-muted mr-1">Send a reaction:</span>
            {REACTIONS.map((r) => (
              <button key={r.id} className="pw-chip hover:border-[var(--lav)] !py-1.5" style={{ color: r.color }} onClick={() => react(r.id, r.sent)} disabled={busy === 'react-' + r.id}>
                <r.icon size={13} /> {r.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {!isFriend ? (
        <div className="pw-card p-6 text-center">
          <HelpCircle size={28} className="mx-auto text-[var(--lav)] mb-2" />
          <p className="font-bold">Habitats are visible to friends only</p>
          <p className="pw-muted text-sm mt-1 max-w-md mx-auto">
            {p.relation === 'outgoing' ? 'Your friend request is pending. Once it is accepted you can visit, send gifts and see each other’s postcards.' : p.relation === 'incoming' ? 'This player sent you a friend request. Accept it on the Friends page to visit.' : 'Send a friend request. When it is accepted, you can visit and see each other’s companions and rooms.'}
          </p>
          {p.relation === 'incoming' && <Link to="/friends" className="pw-btn mt-4 pw-btn-sm">Review friend requests</Link>}
        </div>
      ) : (
        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5 items-start">
          <div className="space-y-4">
            {pets.length === 0 ? (
              <div className="pw-card p-8 text-center"><p className="pw-muted">This player has not adopted a companion yet.</p></div>
            ) : (
              pets.map((pet) => {
                const character = getCharacter(pet.characterId);
                const mood = MOOD_LABEL[petMoodKey(pet)] || { label: pet.mood };
                return (
                  <div key={pet.id} className="pw-card p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div>
                        <h2 className="font-display font-semibold text-2xl">{pet.name}</h2>
                        <p className="text-xs pw-muted">{character.name} the {character.species} · Lv {pet.level} · <span className="capitalize">{pet.stage}</span></p>
                      </div>
                      <div className="flex gap-1.5">
                        <Pill tone="pink"><Heart size={11} /> {pet.friendship} friendship</Pill>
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
              <h2 className="font-display font-semibold text-xl mb-1 flex items-center gap-2"><Gift size={18} className="text-[var(--pink)]" /> Send a gift</h2>
              <p className="pw-muted text-xs mb-3">Share food from your bag. The gift leaves your inventory now and waits for {p.displayName} to open it.</p>
              {inventoryError ? (
                <div className="text-center pw-panel p-4">
                  <p className="text-sm pw-muted">Could not load your bag.</p>
                  <button className="pw-btn pw-btn-sm mt-2" onClick={() => void loadGiftFoods()}>Try again</button>
                </div>
              ) : inventory === null ? (
                <p className="text-sm pw-faint flex items-center gap-1.5"><Spinner size={13} /> Opening your bag…</p>
              ) : inventory.length === 0 ? (
                <div className="text-center pw-panel p-4">
                  <p className="text-sm pw-muted">You have no food to give right now.</p>
                  <Link to="/shop/food" className="pw-btn pw-btn-sm mt-2">Buy food</Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <Field label="Food" htmlFor="gift-item">
                    <select id="gift-item" className="pw-select" value={giftItem} onChange={(e) => { setGiftItem(e.target.value); setGiftQty(1); }}>
                      {inventory.map((f) => (
                        <option key={f.id} value={f.id}>{f.name} (you have {f.quantity})</option>
                      ))}
                    </select>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Quantity" htmlFor="gift-qty">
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
                  <Field label="Note (optional)" htmlFor="gift-msg">
                    <input id="gift-msg" className="pw-input" maxLength={140} value={giftMsg} onChange={(e) => setGiftMsg(e.target.value)} placeholder="A little treat for your friend!" />
                  </Field>
                  <button className="pw-btn w-full" onClick={sendGift} disabled={busy === 'gift' || !giftItem}>
                    {busy === 'gift' ? <Spinner size={15} /> : <Gift size={15} />} Send gift
                  </button>
                </div>
              )}
            </div>

            <div className="pw-card p-5">
              <h2 className="font-display font-semibold text-lg mb-1">Visit reminder</h2>
              <p className="text-xs pw-muted leading-relaxed">Your companion and {p.displayName}’s companion both get a happiness boost from a visit, and social affinity grows. Visits have a 5-minute cooldown per friend. Your own companion must be hatched and awake to travel.</p>
            </div>
          </div>
        </div>
      )}

      {/* Visit result */}
      <Modal
        open={!!visitResult}
        onClose={() => setVisitResult(null)}
        title="A lovely visit!"
        wide
        footer={<button className="pw-btn pw-btn-sm" onClick={() => setVisitResult(null)}>Close</button>}
      >
        {visitResult && (
          <div>
            <p className="text-sm font-bold mb-1">{visitResult.message}</p>
            {visitResult.host?.pet && (
              <>
                <div className="flex items-center gap-2 text-xs pw-muted mb-2">
                  <Sparkles size={13} className="text-[var(--gold)]" /> {visitResult.host.ownerName}’s home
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
                  <p key={a.id} className="pw-chip pw-chip-gold"><Star size={11} /> Achievement unlocked: {a.name}</p>
                ))}
              </div>
            )}
            {visitResult.pet && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="pw-panel p-2.5"><StatBar compact label="Happiness" value={visitResult.pet.stats.happiness} color="var(--pink)" /></div>
                <div className="pw-panel p-2.5"><StatBar compact label="Social affinity" value={visitResult.pet.affinity?.social ?? 0} color="var(--mint)" /></div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Report modal */}
      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title={`Report ${p.displayName}`}>
        <form onSubmit={submitReport} className="space-y-4">
          <p className="text-sm pw-muted">Tell the moderators what happened. Reports are private and go to the admin panel for review.</p>
          <Field label="Reason" htmlFor="report-reason">
            <textarea id="report-reason" className="pw-textarea" rows={4} maxLength={300} value={reportReason} onChange={(e) => setReportReason(e.target.value)} placeholder="Describe the problem (at least 3 characters)…" required />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="pw-btn pw-btn-secondary pw-btn-sm" onClick={() => setReportOpen(false)}>Cancel</button>
            <button type="submit" className="pw-btn pw-btn-danger pw-btn-sm" disabled={reportBusy || reportReason.trim().length < 3}>
              {reportBusy ? <Spinner size={14} /> : <Flag size={14} />} Submit report
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
