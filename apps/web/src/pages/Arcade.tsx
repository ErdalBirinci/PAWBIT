import { Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock, Coins, Gamepad2, Heart, Play, RotateCcw, Sparkles, Star, Trophy, Zap } from 'lucide-react';
import { GAME_MAP, GAMES, getCharacter, type GameMeta } from '@pawbit/engine';
import { api, ApiError, errorMessage } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { ErrorBox, Modal, PageLoader, Pill, Spinner, Tabs } from '../components/ui';
import { PetCanvas } from '../components/PetCanvas';
import { PixelIcon } from '../components/PixelIcon';
import { GAME_COMPONENTS } from '../games';
import type { GameProps } from '../games';

const GAME_PALETTE: Record<string, [string, string, string]> = {
  'catch-ball': ['#FF8FB3', '#FFD166', '#8B6CFF'],
  'memory-match': ['#C9B8FF', '#8B6CFF', '#FFE066'],
  'whack-a-mole': ['#FFB07A', '#8B5A2B', '#FFE066'],
  'fruit-catcher': ['#FF8A3C', '#E8504A', '#7CC576'],
  'bubble-pop': ['#7FD8FF', '#FF9AD5', '#FFFFFF'],
  'jump-challenge': ['#6FE7C8', '#2BB0A0', '#FFE066'],
  'pet-racing': ['#FFD166', '#FF8FB3', '#8B6CFF'],
  'treasure-hunt': ['#FFE066', '#C98A5B', '#FF8FB3'],
  'puzzle-quest': ['#FF9AD5', '#8B6CFF', '#7FD8FF'],
  'rhythm-dance': ['#FF8FB3', '#7FD8FF', '#FFE066'],
};

const CATEGORY_LABEL: Record<string, string> = { active: 'Active', puzzle: 'Puzzle', social: 'Social', creative: 'Creative' };

interface ActiveRun {
  key: number;
  sessionId: string;
  petId: string;
  gameId: string;
}

export default function Arcade() {
  const { toast, refresh, track } = useApp();
  const data = useAsync(async () => {
    const [petsRes, hsRes, histRes] = await Promise.all([api<any>('/pets'), api<any>('/games/highscores'), api<any>('/games/history')]);
    return { pets: petsRes.pets || [], highscores: hsRes.highscores || [], history: histRes.history || [] };
  }, []);
  const [category, setCategory] = useState<string>('all');
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [petId, setPetId] = useState<string>('');
  const [run, setRun] = useState<ActiveRun | null>(null);
  const [liveScore, setLiveScore] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  const reducedMotion = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;

  const pets: any[] = data.data?.pets || [];
  const playablePets = pets.filter((p) => p.stage !== 'egg');
  const chosenPet = playablePets.find((p) => p.id === petId) || playablePets.find((p) => !p.sleeping && (p.stats?.energy ?? 0) >= 8) || playablePets[0] || null;
  const selectedMeta: GameMeta | undefined = selectedGameId ? GAME_MAP[selectedGameId] : undefined;
  const character = chosenPet ? getCharacter(chosenPet.characterId) : null;

  const bestByGame = useMemo(() => {
    const map: Record<string, number | null> = {};
    for (const h of data.data?.highscores || []) map[h.gameId] = h.best;
    return map;
  }, [data.data]);

  const filteredGames = useMemo(() => (category === 'all' ? GAMES : GAMES.filter((g) => g.category === category)), [category]);

  /** Starts a server session. Returns an error message, or null when the session is ready. */
  async function beginSession(gameId: string, targetPetId: string, replaceRun: boolean): Promise<string | null> {
    setStartError(null);
    setStarting(true);
    try {
      const res = await api<any>('/games/sessions', { body: { petId: targetPetId, gameId } });
      setRun({ key: replaceRun && run ? run.key + 1 : Date.now(), sessionId: res.sessionId, petId: targetPetId, gameId });
      setLiveScore(0);
      track('game_started', { gameId });
      return null;
    } catch (err) {
      const msg = errorMessage(err);
      setStartError(msg);
      toast(msg, 'error');
      return msg;
    } finally {
      setStarting(false);
    }
  }

  async function playGame(meta: GameMeta) {
    if (starting) return;
    if (!chosenPet) {
      toast('Adopt a companion first — you need a friend to play with!', 'info');
      return;
    }
    if (!(await beginSession(meta.id, chosenPet.id, false))) setSelectedGameId(meta.id);
  }

  async function submitScore(score: number) {
    if (!run || submitting) return;
    setSubmitting(true);
    const clean = Math.max(0, Math.min(GAME_MAP[run.gameId]?.scoreCap ?? 500, Math.round(score || 0)));
    try {
      let res: any;
      try {
        res = await api<any>(`/games/sessions/${run.sessionId}/complete`, { body: { score: clean } });
      } catch (err) {
        if (err instanceof ApiError && err.code === 'already_completed') {
          // The game's own "Play again" restarted the run locally. Start a fresh server session for this score.
          const fresh = await api<any>('/games/sessions', { body: { petId: run.petId, gameId: run.gameId } });
          // Respect the server's minimum session time before submitting.
          await new Promise((r) => setTimeout(r, 1700));
          setRun((prev) => (prev ? { ...prev, sessionId: fresh.sessionId } : prev));
          res = await api<any>(`/games/sessions/${fresh.sessionId}/complete`, { body: { score: clean } });
        } else {
          throw err;
        }
      }
      setResult(res);
      if (res.ok) {
        for (const a of res.achievements || []) toast(`${a.name} — +${a.coins || 0} coins, +${a.xp || 0} XP${a.gems ? `, +${a.gems} gems` : ''}`, 'achievement', 'Achievement unlocked');
        if (res.evolvedTo) toast(`Your companion evolved into the ${res.evolvedTo} stage!`, 'achievement', 'Evolution!');
        void refresh();
        data.reload();
      }
    } catch (err) {
      const msg = errorMessage(err);
      toast(msg, 'error');
      setResult({ ok: false, message: msg, score: clean, gameId: run.gameId });
    } finally {
      setSubmitting(false);
    }
  }

  function exitGame() {
    setRun(null);
    setSelectedGameId(null);
    setResult(null);
    setLiveScore(0);
  }

  async function playAgain() {
    if (!run || starting) return;
    setResult(null);
    const err = await beginSession(run.gameId, run.petId, true);
    if (err) setResult({ ok: false, message: err, score: 0, gameId: run.gameId });
  }

  // ── Active game view ───────────────────────────────────────────
  if (run && selectedMeta) {
    const Game = GAME_COMPONENTS[run.gameId];
    const runPet = pets.find((p) => p.id === run.petId) || chosenPet;
    const runChar = runPet ? getCharacter(runPet.characterId) : character;
    if (!Game || !runChar) {
      return (
        <div className="pw-page">
          <ErrorBox message="This game could not be loaded." onRetry={exitGame} />
        </div>
      );
    }
    const gameProps: GameProps = {
      meta: selectedMeta,
      characterId: runChar.id,
      characterName: runChar.name,
      petName: runPet?.name || runChar.name,
      palette: runChar.palette,
      scoreCap: selectedMeta.scoreCap,
      onScore: setLiveScore,
      onFinish: submitScore,
      submitting,
      reducedMotion,
    };
    return (
      <div className="pw-page max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={exitGame}>
            <ArrowLeft size={15} /> All games
          </button>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="pw-chip pw-chip-lav"><Gamepad2 size={12} /> {selectedMeta.name}</span>
            {runPet && (
              <span className="pw-chip">
                <PetCanvas characterId={runPet.characterId} stage={runPet.stage} branchId={runPet.branch} equipped={runPet.equipped} sleeping={runPet.sleeping} size={22} particles={false} title={runPet.name} /> {runPet.name}
              </span>
            )}
            <span className="pw-chip pw-chip-gold"><Star size={12} /> Live score {liveScore}</span>
          </div>
        </div>
        <Suspense
          fallback={
            <div className="pw-card p-10 flex flex-col items-center gap-3">
              <Spinner size={26} className="text-[var(--lav)]" />
              <p className="pw-muted text-sm font-bold">Loading {selectedMeta.name}…</p>
            </div>
          }
        >
          <Game key={run.key} {...gameProps} />
        </Suspense>
        <p className="text-[11px] pw-faint mt-3 text-center">
          Rewards are validated on the server. {runChar.name} gets bonuses for favorite games and special abilities. Scores above {selectedMeta.scoreCap} are not accepted.
        </p>

        {/* Result modal */}
        <Modal
          open={!!result}
          onClose={exitGame}
          title={result?.ok ? 'Round complete!' : 'Round not counted'}
          footer={
            <>
              <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={exitGame}>Back to arcade</button>
              <button className="pw-btn pw-btn-sm" onClick={playAgain} disabled={starting}>
                {starting ? <Spinner size={14} /> : <RotateCcw size={14} />} {result?.ok ? 'Play again' : 'Try again'}
              </button>
            </>
          }
        >
          {result?.ok ? (
            <div className="text-center">
              <div className="flex justify-center mb-2">
                <div className="w-24 h-24 rounded-3xl grid place-items-center" style={{ background: 'radial-gradient(circle, rgba(255,209,102,.35), transparent 70%)' }}>
                  <Trophy size={44} className="text-[var(--gold)]" />
                </div>
              </div>
              <p className="pw-eyebrow mb-1">{result.gameName}</p>
              <p className="font-display font-semibold text-5xl pw-gradient-text">{result.score}</p>
              <p className="pw-muted text-sm mt-1">{result.message}</p>
              <div className="grid grid-cols-3 gap-2 mt-5">
                <div className="pw-panel p-3">
                  <p className="text-[10px] pw-faint font-bold">COINS</p>
                  <p className="font-display font-semibold text-xl text-[var(--gold)]">+{result.coins}</p>
                </div>
                <div className="pw-panel p-3">
                  <p className="text-[10px] pw-faint font-bold">XP</p>
                  <p className="font-display font-semibold text-xl text-[var(--lav)]">+{result.xp}</p>
                </div>
                <div className="pw-panel p-3">
                  <p className="text-[10px] pw-faint font-bold">GEMS</p>
                  <p className="font-display font-semibold text-xl text-[var(--sky)]">+{result.gems || 0}</p>
                </div>
              </div>
              {result.personalBest !== null && result.personalBest !== undefined && (
                <p className="text-xs pw-muted mt-3 flex items-center justify-center gap-1.5"><Star size={13} className="text-[var(--gold)]" /> Personal best for {result.gameName}: {result.personalBest}</p>
              )}
              {(result.achievements || []).length > 0 && (
                <div className="pw-panel p-3 mt-4 text-left">
                  <p className="pw-eyebrow mb-1.5">Achievements unlocked</p>
                  {result.achievements.map((a: any) => (
                    <p key={a.id} className="text-sm font-bold flex items-center gap-2"><Sparkles size={13} className="text-[var(--gold)]" /> {a.name} <span className="pw-faint font-normal text-xs">+{a.coins} coins, +{a.xp} XP</span></p>
                  ))}
                </div>
              )}
              {result.evolvedTo && <p className="pw-chip pw-chip-pink mt-3">Your companion evolved into the {result.evolvedTo} stage!</p>}
              {result.wallet && <p className="text-xs pw-faint mt-3">Wallet: {result.wallet.coins} coins · {result.wallet.gems} gems</p>}
            </div>
          ) : (
            <div className="text-center py-2">
              <p className="text-sm font-bold text-[var(--danger)]" role="alert">{result?.message || 'The score could not be submitted.'}</p>
              <p className="pw-muted text-sm mt-2">No rewards were changed. You can play again in a moment.</p>
            </div>
          )}
        </Modal>
      </div>
    );
  }

  // ── Arcade lobby ───────────────────────────────────────────────
  if (data.loading && !data.data) return <PageLoader label="Loading the arcade…" />;
  if (data.error && !data.data) return <ErrorBox message={data.error} onRetry={data.reload} />;

  return (
    <div className="pw-page">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
        <div>
          <p className="pw-eyebrow mb-2">Mini-Game Arcade · {GAMES.length} playable games</p>
          <h1 className="text-3xl md:text-4xl font-semibold">Play with your companion</h1>
          <p className="pw-muted mt-2 max-w-2xl">Every game is fully playable with keyboard and touch controls. Finishing a round earns coins, XP and happiness for your companion — validated by the server.</p>
        </div>
      </div>

      {playablePets.length === 0 ? (
        <div className="pw-card p-8 text-center mb-6">
          <Gamepad2 size={34} className="mx-auto text-[var(--lav)] mb-3" />
          <h2 className="font-display font-semibold text-2xl">{pets.length === 0 ? 'You need a companion to play' : 'Your companion is still an egg'}</h2>
          <p className="pw-muted text-sm mt-2 max-w-md mx-auto">
            {pets.length === 0 ? 'Adopt your free first companion, then come back to play any of the ten mini-games together.' : 'Eggs hatch about 20 seconds after adoption. Open the room to watch it hatch, then return here.'}
          </p>
          <Link to={pets.length === 0 ? '/adopt' : `/play/${pets[0].id}`} className="pw-btn mt-4">
            <Heart size={15} /> {pets.length === 0 ? 'Adopt a companion' : 'Open the room'}
          </Link>
        </div>
      ) : (
        <div className="pw-card p-4 mb-5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="flex items-center gap-3">
            {chosenPet && (
              <div className="w-16 h-16 rounded-2xl grid place-items-center shrink-0" style={{ background: 'radial-gradient(circle, rgba(139,108,255,.35), transparent 70%)' }}>
                <PetCanvas characterId={chosenPet.characterId} stage={chosenPet.stage} branchId={chosenPet.branch} equipped={chosenPet.equipped} sleeping={chosenPet.sleeping} size={58} title={chosenPet.name} />
              </div>
            )}
            <div>
              <p className="font-bold">Playing as {chosenPet?.name} {character && <span className="pw-muted font-normal text-sm">· {character.name}</span>}</p>
              <p className="text-xs pw-muted">
                {chosenPet?.sleeping ? 'Sleeping — wake them up before playing.' : (chosenPet?.stats?.energy ?? 0) < 8 ? 'Too tired to play. A nap restores energy.' : `Energy ${Math.round(chosenPet?.stats?.energy ?? 0)}/100 · games cost about ${Math.min(...GAMES.map((g) => g.energyCost))}–${Math.max(...GAMES.map((g) => g.energyCost))} energy`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {playablePets.length > 1 && (
              <>
                <label className="text-xs font-bold pw-muted" htmlFor="arcade-pet">Companion</label>
                <select id="arcade-pet" className="pw-select !w-auto !py-1.5 text-sm" value={chosenPet?.id || ''} onChange={(e) => setPetId(e.target.value)}>
                  {playablePets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Lv {p.level}{p.sleeping ? ' · sleeping' : ''})
                    </option>
                  ))}
                </select>
              </>
            )}
            {chosenPet?.sleeping && (
              <Link to={`/play/${chosenPet.id}/sleep`} className="pw-btn pw-btn-secondary pw-btn-sm">Wake {chosenPet.name}</Link>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <Tabs
          active={category}
          onChange={setCategory}
          tabs={[
            { id: 'all', label: 'All games', icon: <Gamepad2 size={14} />, count: GAMES.length },
            { id: 'active', label: 'Active', count: GAMES.filter((g) => g.category === 'active').length },
            { id: 'puzzle', label: 'Puzzle', count: GAMES.filter((g) => g.category === 'puzzle').length },
            { id: 'social', label: 'Social', count: GAMES.filter((g) => g.category === 'social').length },
            { id: 'creative', label: 'Creative', count: GAMES.filter((g) => g.category === 'creative').length },
          ]}
        />
        {startError && <span className="text-xs text-[var(--danger)] font-bold" role="alert">{startError}</span>}
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredGames.map((g) => {
          const favorite = !!character?.favoriteGames?.includes?.(g.id);
          const best = bestByGame[g.id];
          const canPlay = !!chosenPet;
          return (
            <div key={g.id} className="pw-card pw-card-hover p-4 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="w-[62px] h-[62px] rounded-2xl grid place-items-center shrink-0" style={{ background: `radial-gradient(circle at 50% 55%, ${GAME_PALETTE[g.id]?.[0] || '#C9B8FF'}38, transparent 68%)`, border: '1px solid var(--border)' }}>
                  <PixelIcon icon={g.icon} palette={GAME_PALETTE[g.id]} size={44} title={g.name} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display font-semibold text-xl leading-tight">{g.name}</h2>
                    <span className="pw-chip !text-[10px] shrink-0">{CATEGORY_LABEL[g.category] || g.category}</span>
                  </div>
                  <p className="pw-muted text-sm mt-1 leading-snug">{g.tagline}</p>
                </div>
              </div>
              <p className="text-xs pw-muted leading-relaxed flex-1 line-clamp-2">{g.instructions}</p>
              <div className="flex flex-wrap gap-1.5">
                <Pill className="!text-[11px]"><Zap size={11} className="text-[var(--gold)]" /> {g.energyCost} energy</Pill>
                <Pill tone="lav" className="!text-[11px]"><Sparkles size={11} /> up to {g.maxCoins} coins</Pill>
                {favorite && chosenPet && <Pill tone="pink" className="!text-[11px]"><Star size={11} /> {character?.name} favorite</Pill>}
                {best !== null && best !== undefined && <Pill tone="gold" className="!text-[11px]"><Trophy size={11} /> best {best}</Pill>}
              </div>
              <button className="pw-btn w-full" disabled={!canPlay || starting} onClick={() => playGame(g)}>
                {starting && selectedGameId === g.id ? <Spinner size={16} /> : <Play size={16} />} Play {g.name}
              </button>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-2 gap-5 mt-8">
        <div className="pw-card p-5">
          <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><Trophy size={18} className="text-[var(--gold)]" /> High scores</h2>
          <div className="space-y-2">
            {(data.data?.highscores || []).map((h: any) => (
              <div key={h.gameId} className="flex items-center gap-3 text-sm">
                <PixelIcon icon={GAME_MAP[h.gameId]?.icon || 'star'} palette={GAME_PALETTE[h.gameId]} size={24} />
                <span className="flex-1 font-bold">{h.name}</span>
                <span className="pw-faint text-xs">{h.plays} play{h.plays === 1 ? '' : 's'}</span>
                <span className="font-extrabold tabular-nums w-14 text-right">{h.best ?? '—'}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="pw-card p-5">
          <h2 className="font-display font-semibold text-xl mb-3 flex items-center gap-2"><Clock size={18} className="text-[var(--lav)]" /> Recent rounds</h2>
          {(data.data?.history || []).length === 0 ? (
            <p className="pw-muted text-sm">No games played yet. Pick a game above and start your first round!</p>
          ) : (
            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
              {(data.data?.history || []).map((h: any) => (
                <div key={h.id} className="flex items-center gap-3 text-sm pw-panel px-3 py-2">
                  <PixelIcon icon={GAME_MAP[h.gameId]?.icon || 'star'} palette={GAME_PALETTE[h.gameId]} size={24} />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold truncate">{h.gameName} <span className="pw-faint font-normal">· {h.petName}</span></p>
                    <p className="text-[11px] pw-faint">{new Date(h.playedAt).toLocaleString()}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-extrabold tabular-nums">{h.score}</p>
                    <p className="text-[10px] pw-faint"><Coins size={10} className="inline" /> +{h.coins} · +{h.xp} XP</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
