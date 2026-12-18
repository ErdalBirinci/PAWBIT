import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { GameMeta } from '@pawbit/engine';
import { Clock, RotateCcw, Star, Trophy } from 'lucide-react';

export interface Palette5 {
  body: string;
  shade: string;
  light: string;
  accent: string;
  extra: string;
}

export function clampScore(n: number, cap: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(cap, Math.round(n)));
}

/** Track a local best score per game (display only; the server is the real score authority). */
export function useBest(gameId: string): [number, (score: number) => void] {
  const key = `pawbit-local-best-${gameId}`;
  const [best, setBest] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(key) || 0) || 0;
    } catch {
      return 0;
    }
  });
  const updateBest = useCallback(
    (score: number) => {
      setBest((prev) => {
        if (score <= prev) return prev;
        try {
          localStorage.setItem(key, String(score));
        } catch {
          /* storage may be unavailable */
        }
        return score;
      });
    },
    [key],
  );
  return [best, updateBest];
}

/** setInterval with a ref-backed callback so closures never go stale. Pass null to pause. */
export function useInterval(callback: () => void, delay: number | null): void {
  const ref = useRef(callback);
  ref.current = callback;
  useEffect(() => {
    if (delay === null) return;
    const id = window.setInterval(() => ref.current(), delay);
    return () => window.clearInterval(id);
  }, [delay]);
}

/** requestAnimationFrame loop with delta seconds (capped) while active. */
export function useRafLoop(callback: (dt: number, elapsedMs: number) => void, active: boolean): void {
  const ref = useRef(callback);
  ref.current = callback;
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = performance.now();
    const start = last;
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      ref.current(dt, now - start);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
}

/** Tracks currently held keys (keydown/keyup/blur) for smooth held-key movement. */
export function useHeldKeys(active: boolean) {
  const held = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!active) {
      held.current.clear();
      return;
    }
    const down = (e: KeyboardEvent) => held.current.add(e.key.toLowerCase());
    const up = (e: KeyboardEvent) => held.current.delete(e.key.toLowerCase());
    const blur = () => held.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      held.current.clear();
    };
  }, [active]);
  return held;
}

export function useKeys(handler: (e: KeyboardEvent) => void, active = true): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const fn = (e: KeyboardEvent) => ref.current(e);
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [active]);
}

/** Once-per-run finish guard: clamps the score, reports it live and calls onFinish exactly once. */
export function useGameFinish(onFinish: (score: number) => void, onScore: (score: number) => void, scoreCap: number) {
  const ended = useRef(false);
  const cb = useRef({ onFinish, onScore, scoreCap });
  cb.current = { onFinish, onScore, scoreCap };

  const push = useCallback((n: number) => {
    cb.current.onScore(clampScore(n, cb.current.scoreCap));
  }, []);

  const finish = useCallback((n: number) => {
    const s = clampScore(n, cb.current.scoreCap);
    cb.current.onScore(s);
    if (!ended.current) {
      ended.current = true;
      cb.current.onFinish(s);
    }
    return s;
  }, []);

  const reset = useCallback(() => {
    ended.current = false;
  }, []);

  return { push, finish, reset };
}

// ── Shared UI pieces ──────────────────────────────────────────────────

export function GameHud({
  timeLeft,
  totalTime,
  score,
  scoreCap,
  accent,
  right,
  extra,
}: {
  timeLeft: number;
  totalTime: number;
  score: number;
  scoreCap: number;
  accent: string;
  right?: ReactNode;
  extra?: ReactNode;
}) {
  const pct = Math.max(0, Math.min(100, (timeLeft / totalTime) * 100));
  return (
    <div className="gm-hud">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="gm-hud-pill" aria-label="Score">
          <Star size={14} color={accent} />
          {Math.round(score)}
          <span style={{ opacity: 0.55, fontWeight: 600 }}>/ {scoreCap}</span>
        </span>
        {extra}
      </div>
      <div className="flex items-center gap-2" style={{ flex: '1 1 150px', justifyContent: 'flex-end' }}>
        <span className="gm-hud-pill" aria-label="Time left">
          <Clock size={14} color={accent} />
          {Math.max(0, Math.ceil(timeLeft))}s
        </span>
        <div className={`gm-timebar ${pct < 22 ? 'gm-low' : ''}`} role="progressbar" aria-label="Time left" aria-valuenow={Math.round(timeLeft)} aria-valuemin={0} aria-valuemax={totalTime}>
          <span style={{ width: `${pct}%` }} />
        </div>
        {right}
      </div>
    </div>
  );
}

export function GameIntro({
  meta,
  characterName,
  petName,
  accent,
  best,
  onStart,
  howTo,
  children,
}: {
  meta: GameMeta;
  characterName: string;
  petName: string;
  accent: string;
  best: number;
  onStart: () => void;
  howTo?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="gm-overlay" style={{ background: 'linear-gradient(180deg, rgba(14,9,42,0.88), rgba(20,12,56,0.82))' }}>
      <div className="gm-intro-card">
        <span className="gm-label" style={{ color: accent }}>
          {meta.category} mini-game
        </span>
        <h3 className="gm-title">{meta.name}</h3>
        <p className="gm-sub">{meta.tagline}</p>
        <p style={{ fontSize: 13.5, margin: '4px 0 0', maxWidth: 470, color: 'rgba(255,255,255,0.92)' }}>{meta.instructions}</p>
        {children}
        {howTo && <div className="gm-howto">{howTo}</div>}
        <div className="gm-chiprow" style={{ marginTop: 2 }}>
          <span className="gm-chip">
            <Trophy size={12} /> Local best: {best}
          </span>
          <span className="gm-chip">
            <Star size={12} /> Max score: {meta.scoreCap}
          </span>
          <span className="gm-chip">Playing as {petName} the {characterName}</span>
        </div>
        <button className="pw-btn pw-btn-lg" style={{ marginTop: 8, background: `linear-gradient(120deg, ${accent}, var(--primary-2, #ff8fb8))`, color: '#160f33' }} onClick={onStart} autoFocus>
          Start game
        </button>
        <p style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.62)', margin: '2px 0 0' }}>Controls: {meta.controls}</p>
      </div>
    </div>
  );
}

export function GameOver({
  meta,
  score,
  scoreCap,
  palette,
  best,
  submitting,
  onRestart,
  note,
  detail,
  label = "Time's up",
}: {
  meta: GameMeta;
  score: number;
  scoreCap: number;
  palette: Palette5;
  best: number;
  submitting?: boolean;
  onRestart: () => void;
  note?: string;
  detail?: ReactNode;
  /** Short heading above the game name. Defaults to "Time's up". */
  label?: string;
}) {
  const pct = scoreCap > 0 ? score / scoreCap : 0;
  const rating = pct >= 0.8 ? 'Legendary!' : pct >= 0.55 ? 'Great job!' : pct >= 0.3 ? 'Nice one!' : 'Good try!';
  const stars = pct >= 0.8 ? 3 : pct >= 0.5 ? 2 : pct >= 0.2 ? 1 : 0;
  return (
    <div className="gm-overlay">
      <div className="gm-intro-card">
        <span className="gm-label">{label}</span>
        <h3 className="gm-title">{meta.name} finished</h3>
        <div className="gm-score-big" aria-label={`Final score ${score}`}>
          {score}
        </div>
        <div style={{ display: 'flex', gap: 4 }} aria-label={`${stars} of 3 stars`}>
          {[0, 1, 2].map((i) => (
            <Star key={i} size={22} fill={i < stars ? palette.accent : 'transparent'} color={i < stars ? palette.accent : 'rgba(255,255,255,0.35)'} />
          ))}
        </div>
        <p className="gm-sub" style={{ fontWeight: 700, fontSize: 15, color: '#fff' }}>
          {rating} {detail}
        </p>
        {note && <p className="gm-sub">{note}</p>}
        <div className="gm-chiprow">
          <span className="gm-chip">
            <Trophy size={12} /> Local best: {Math.max(best, score)}
          </span>
          <span className="gm-chip">Max {scoreCap}</span>
        </div>
        <button
          className="pw-btn pw-btn-lg"
          style={{ marginTop: 6, background: `linear-gradient(120deg, ${palette.accent}, var(--primary-2, #ff8fb8))`, color: '#160f33' }}
          onClick={onRestart}
          disabled={submitting}
        >
          <RotateCcw size={17} /> {submitting ? 'Saving score…' : 'Play again'}
        </button>
        <p style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.62)', margin: 0 }}>Rewards are added to your account by the PAWBIT server after each run.</p>
      </div>
    </div>
  );
}

export function FloatingText({ text, x, y, color }: { text: string; x: number; y: number; color: string }) {
  return (
    <span className="gm-floater" style={{ left: `${x}%`, top: `${y}%`, color }}>
      {text}
    </span>
  );
}

export const stageBg = (palette: Palette5): CSSProperties => ({
  background: `radial-gradient(120% 80% at 50% -10%, ${hexAlpha(palette.accent, 0.4)}, transparent 60%), linear-gradient(180deg, #1a1450 0%, #2a1f66 60%, #3a2c80 100%)`,
});

/** Convert #RRGGBB to rgba(). Falls back to the input on unknown formats. */
function hexAlpha(hex: string, alpha: number): string {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex || '');
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
