import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameProps } from '../contract';
import { useApp } from '../../lib/store';
import { GameHud, GameIntro, GameOver, clampScore, stageBg, useBest, useGameFinish, useInterval, useKeys, type Palette5 } from '../shared';

const DURATION = 90;
const SOLVED = [1, 2, 3, 4, 5, 6, 7, 8, 0];

function neighbours(i: number): number[] {
  const r = Math.floor(i / 3);
  const c = i % 3;
  const out: number[] = [];
  if (r > 0) out.push(i - 3);
  if (r < 2) out.push(i + 3);
  if (c > 0) out.push(i - 1);
  if (c < 2) out.push(i + 1);
  return out;
}

function shuffledBoard(): number[] {
  const board = [...SOLVED];
  let blank = 8;
  let prev = -1;
  for (let step = 0; step < 80; step++) {
    const options = neighbours(blank).filter((n) => n !== prev);
    const pickIdx = options[Math.floor(Math.random() * options.length)];
    board[blank] = board[pickIdx];
    board[pickIdx] = 0;
    prev = blank;
    blank = pickIdx;
  }
  // Extremely unlikely to land back on solved, but avoid an instant win.
  if (board.every((v, i) => v === SOLVED[i])) return shuffledBoard();
  return board;
}

function tileColor(n: number, hueBase: number): string {
  const hue = (hueBase + n * 41) % 360;
  return `linear-gradient(155deg, hsl(${hue} 78% 68%), hsl(${hue} 64% 48%))`;
}

export default function PuzzleQuest({ meta, characterName, petName, palette, scoreCap, onScore, onFinish, submitting }: GameProps) {
  const pal = palette as Palette5;
  const { t } = useApp();
  const hueBase = useRef(Math.floor(Math.random() * 360));
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [board, setBoard] = useState<number[]>(() => shuffledBoard());
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [score, setScore] = useState(0);
  const [note, setNote] = useState('');
  const [won, setWon] = useState(false);
  const [best, updateBest] = useBest(meta.id);
  const { push, finish, reset } = useGameFinish(onFinish, onScore, scoreCap);

  const boardRef = useRef(board);
  boardRef.current = board;
  const movesRef = useRef(0);
  const elapsedRef = useRef(0);
  const endedRef = useRef(false);
  const pushTimeout = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (pushTimeout.current !== null) window.clearTimeout(pushTimeout.current);
    },
    [],
  );

  const potential = (movesN: number, elapsedS: number) => Math.max(40, Math.round(400 - elapsedS * 2 - movesN * 1.5));

  const endRun = useCallback(
    (won: boolean, message: string) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const final = finish(won ? potential(movesRef.current, elapsedRef.current) : 40);
      updateBest(final);
      setScore(final);
      setNote(message);
      setWon(won);
      setPhase('over');
    },
    [finish, updateBest],
  );

  const begin = useCallback(() => {
    if (pushTimeout.current !== null) {
      window.clearTimeout(pushTimeout.current);
      pushTimeout.current = null;
    }
    const fresh = shuffledBoard();
    boardRef.current = fresh;
    movesRef.current = 0;
    elapsedRef.current = 0;
    endedRef.current = false;
    reset();
    push(0);
    setBoard(fresh);
    setMoves(0);
    setElapsed(0);
    setScore(400);
    setNote('');
    setWon(false);
    setPhase('playing');
  }, [push, reset]);

  useInterval(
    () => {
      if (endedRef.current) return;
      elapsedRef.current = Math.min(DURATION, elapsedRef.current + 0.1);
      setElapsed(elapsedRef.current);
      const p = potential(movesRef.current, elapsedRef.current);
      setScore(p);
      push(p);
      if (elapsedRef.current >= DURATION) {
        endRun(false, t('game.puzzle.timeout'));
      }
    },
    phase === 'playing' ? 100 : null,
  );

  const slide = useCallback(
    (index: number) => {
      if (phase !== 'playing' || endedRef.current) return;
      const cur = boardRef.current;
      const blank = cur.indexOf(0);
      if (!neighbours(blank).includes(index)) return;
      const next = [...cur];
      next[blank] = next[index];
      next[index] = 0;
      boardRef.current = next;
      movesRef.current += 1;
      setBoard(next);
      setMoves(movesRef.current);
      const p = potential(movesRef.current, elapsedRef.current);
      setScore(p);
      push(p);
      if (next.every((v, i) => v === SOLVED[i])) {
        endRun(true, t('game.puzzle.win'));
      }
    },
    [endRun, phase, push],
  );

  useKeys(
    (e) => {
      const k = e.key.toLowerCase();
      // The arrow is the direction the tile slides, so the tile on the far side of the blank moves into it.
      const dirs: Record<string, [number, number]> = {
        arrowup: [1, 0],
        w: [1, 0],
        arrowdown: [-1, 0],
        s: [-1, 0],
        arrowleft: [0, 1],
        a: [0, 1],
        arrowright: [0, -1],
        d: [0, -1],
      };
      const d = dirs[k];
      if (!d) return;
      e.preventDefault();
      const cur = boardRef.current;
      const blank = cur.indexOf(0);
      const r = Math.floor(blank / 3);
      const c = blank % 3;
      const tr = r + d[0];
      const tc = c + d[1];
      if (tr < 0 || tr > 2 || tc < 0 || tc > 2) return;
      slide(tr * 3 + tc);
    },
    phase === 'playing',
  );

  return (
    <div>
      {phase !== 'ready' && (
        <GameHud
          timeLeft={Math.max(0, DURATION - elapsed)}
          totalTime={DURATION}
          score={score}
          scoreCap={scoreCap}
          accent={pal.accent}
          extra={
            <span className="gm-hud-pill" aria-label={t('game.puzzle.movesAria')}>
              {t('game.puzzle.movesHud', { count: moves })}
            </span>
          }
        />
      )}
      <div className="gm-stage" style={{ ...stageBg(pal), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
        <div style={{ width: 'min(100%, 336px)', aspectRatio: '1 / 1', maxHeight: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(3, 1fr)', gap: 8, position: 'relative', zIndex: 1 }}>
          {board.map((value, i) => {
            if (value === 0) {
              return <div key="blank" aria-hidden style={{ borderRadius: 16, background: 'rgba(10,7,28,0.35)', border: '1px dashed rgba(255,255,255,0.2)' }} />;
            }
            return (
              <button
                key={value}
                type="button"
                className="gm-cell"
                onClick={() => slide(i)}
                disabled={phase !== 'playing'}
                aria-label={t('game.puzzle.tileAria', { value })}
                style={{
                  borderRadius: 16,
                  background: tileColor(value, hueBase.current),
                  border: '2px solid rgba(255,255,255,0.35)',
                  boxShadow: 'inset 0 4px 0 rgba(255,255,255,0.35), inset 0 -6px 0 rgba(0,0,0,0.2), 0 8px 14px -8px rgba(0,0,0,0.55)',
                  color: '#1b1430',
                  fontFamily: "'Silkscreen', monospace",
                  fontWeight: 700,
                  fontSize: 'clamp(22px, 5vw, 34px)',
                  textShadow: '0 2px 0 rgba(255,255,255,0.4)',
                  cursor: phase === 'playing' ? 'pointer' : 'default',
                }}
              >
                {value}
              </button>
            );
          })}
        </div>
        {phase === 'playing' && (
          <p style={{ position: 'relative', zIndex: 1, margin: '10px 0 0', fontSize: 11.5, color: 'rgba(255,255,255,0.7)', fontWeight: 700 }}>
            {t('game.puzzle.hint')}
          </p>
        )}

        {phase === 'ready' && (
          <GameIntro
            meta={meta}
            characterName={characterName}
            petName={petName}
            accent={pal.accent}
            best={best}
            onStart={begin}
            howTo={
              <>
                <span className="gm-key">{t('game.key.clickTile')}</span>
                <span className="gm-key">↑ ↓ ← →</span>
                <span className="gm-key">W A S D</span>
              </>
            }
          >
            <p style={{ fontSize: 12.5, margin: 0, color: 'rgba(255,255,255,0.8)' }}>
              {t('game.puzzle.intro')}
            </p>
          </GameIntro>
        )}

        {phase === 'over' && <GameOver meta={meta} score={clampScore(score, scoreCap)} scoreCap={scoreCap} palette={pal} best={best} submitting={submitting} onRestart={begin} detail={t('game.puzzle.detail', { count: moves, seconds: Math.round(elapsed) })} note={note} label={won ? t('game.puzzle.labelWin') : undefined} />}
      </div>
    </div>
  );
}
