import { useCallback, useEffect, useRef, useState } from 'react';
import { PixelIcon } from '../../components/PixelIcon';
import { useApp } from '../../lib/store';
import type { GameProps } from '../contract';
import { GameHud, GameIntro, GameOver, iconLabel, stageBg, useBest, useGameFinish, useInterval, type Palette5 } from '../shared';

const DURATION = 75;
const PAIRS: { key: string; icon: string; palette: [string, string, string] }[] = [
  { key: 'apple', icon: 'apple', palette: ['#FF6B6B', '#C93B3B', '#FFE066'] },
  { key: 'banana', icon: 'banana', palette: ['#FFD44D', '#D9A21B', '#FFF2B8'] },
  { key: 'berries', icon: 'berries', palette: ['#7B5CD6', '#4C3496', '#FF8FB3'] },
  { key: 'watermelon', icon: 'watermelon', palette: ['#FF6B7A', '#3F9A5C', '#2B2B3B'] },
  { key: 'carrot', icon: 'carrot', palette: ['#FF8A3C', '#D9601F', '#7CC576'] },
  { key: 'cookie', icon: 'cookie', palette: ['#D9A15B', '#8B5A2B', '#5B3A29'] },
  { key: 'star', icon: 'star', palette: ['#FFE066', '#FFB84D', '#FFF2B8'] },
  { key: 'shell', icon: 'shell', palette: ['#FFB7D5', '#E86B9E', '#FFF7FB'] },
];

interface Card {
  id: number;
  pair: string;
  icon: string;
  palette: [string, string, string];
  matched: boolean;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildDeck(): Card[] {
  const cards: Card[] = [];
  for (const pair of PAIRS) {
    cards.push({ id: cards.length, pair: pair.key, icon: pair.icon, palette: pair.palette, matched: false });
    cards.push({ id: cards.length, pair: pair.key, icon: pair.icon, palette: pair.palette, matched: false });
  }
  return shuffle(cards);
}

export default function MemoryMatch({ meta, characterName, petName, palette, scoreCap, onScore, onFinish, submitting }: GameProps) {
  const pal = palette as Palette5;
  const { t } = useApp();
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [cards, setCards] = useState<Card[]>(() => buildDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [score, setScore] = useState(0);
  const [note, setNote] = useState('');
  const [won, setWon] = useState(false);
  const [best, updateBest] = useBest(meta.id);
  const { push, finish, reset } = useGameFinish(onFinish, onScore, scoreCap);
  const lockedRef = useRef(false);
  const flippedRef = useRef<number[]>([]);
  const movesRef = useRef(0);
  const matchedRef = useRef(0);
  const timeLeftRef = useRef(DURATION);
  const timeoutRef = useRef<number | null>(null);
  flippedRef.current = flipped;

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  const clearTimer = () => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const endRun = useCallback(
    (finalScore: number, message: string, didWin: boolean) => {
      clearTimer();
      const final = finish(finalScore);
      updateBest(final);
      setScore(final);
      setNote(message);
      setWon(didWin);
      setPhase('over');
    },
    [finish, updateBest],
  );

  const begin = useCallback(() => {
    clearTimer();
    reset();
    push(0);
    setCards(buildDeck());
    setFlipped([]);
    setMoves(0);
    setTimeLeft(DURATION);
    setScore(0);
    setNote('');
    setWon(false);
    lockedRef.current = false;
    movesRef.current = 0;
    matchedRef.current = 0;
    timeLeftRef.current = DURATION;
    setPhase('playing');
  }, [push, reset]);

  useInterval(
    () => {
      const next = Math.max(0, timeLeftRef.current - 0.1);
      timeLeftRef.current = next;
      setTimeLeft(next);
      if (next <= 0) {
        endRun(matchedRef.current * 10, t('game.memory.timeUp'), false);
      }
    },
    phase === 'playing' ? 100 : null,
  );

  const flip = (index: number) => {
    if (phase !== 'playing' || lockedRef.current) return;
    const card = cards[index];
    if (!card || card.matched || flippedRef.current.includes(index)) return;

    const nowFlipped = [...flippedRef.current, index];
    setFlipped(nowFlipped);
    flippedRef.current = nowFlipped;

    if (nowFlipped.length === 2) {
      movesRef.current += 1;
      setMoves(movesRef.current);
      const [a, b] = nowFlipped;
      if (cards[a].pair === cards[b].pair) {
        const nextCards = cards.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        const totalMatched = nextCards.filter((c) => c.matched).length / 2;
        matchedRef.current = totalMatched;
        const nextScore = totalMatched * 10;
        setCards(nextCards);
        setFlipped([]);
        flippedRef.current = [];
        setScore(nextScore);
        push(nextScore);
        if (totalMatched === PAIRS.length) {
          const timeBonus = Math.ceil(timeLeftRef.current) * 2;
          const efficiency = movesRef.current <= 10 ? 20 : 0;
          const final = totalMatched * 15 + timeBonus + efficiency;
          endRun(
            final,
            t('game.memory.win', {
              moves: movesRef.current,
              bonus: timeBonus,
              memoryBonus: efficiency ? t('game.memory.memoryBonus') : '',
            }),
            true,
          );
        }
      } else {
        lockedRef.current = true;
        timeoutRef.current = window.setTimeout(() => {
          timeoutRef.current = null;
          setFlipped([]);
          flippedRef.current = [];
          lockedRef.current = false;
        }, 750);
      }
    }
  };

  return (
    <div>
      {phase !== 'ready' && (
        <GameHud
          timeLeft={timeLeft}
          totalTime={DURATION}
          score={score}
          scoreCap={scoreCap}
          accent={pal.accent}
          extra={
            <span className="gm-hud-pill" aria-label={t('game.memory.movesAria')}>
              {t('game.memory.movesHud', { count: moves })}
            </span>
          }
        />
      )}
      <div className="gm-stage" style={{ ...stageBg(pal), padding: 12, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridTemplateRows: 'repeat(4, 1fr)', gap: 'clamp(6px, 1.2vw, 10px)', minHeight: 0 }}>
          {cards.map((card, i) => {
            const shown = flipped.includes(i) || card.matched;
            const hidden = phase === 'ready';
            return (
              <button
                key={card.id}
                type="button"
                className="gm-cell"
                onClick={() => flip(i)}
                disabled={hidden || phase !== 'playing' || card.matched}
                aria-label={card.matched ? t('game.memory.cardMatched', { number: i + 1 }) : shown ? t('game.memory.cardShown', { number: i + 1, icon: iconLabel(t, card.icon) }) : t('game.memory.cardHidden', { number: i + 1 })}
                style={{
                  cursor: shown ? 'default' : 'pointer',
                  background: shown
                    ? card.matched
                      ? `linear-gradient(160deg, ${card.palette[0]}55, ${card.palette[1]}44)`
                      : 'rgba(255,255,255,0.16)'
                    : `linear-gradient(150deg, ${pal.body}cc, ${pal.shade})`,
                  borderColor: shown && card.matched ? card.palette[0] : 'rgba(255,255,255,0.2)',
                  boxShadow: shown && card.palette ? `inset 0 0 0 1px ${card.palette[0]}66` : 'inset 0 3px 0 rgba(255,255,255,0.18), 0 6px 10px -6px rgba(0,0,0,0.5)',
                  opacity: hidden ? 0 : 1,
                  transform: shown ? 'rotateY(0deg)' : undefined,
                }}
              >
                {shown && <PixelIcon icon={card.icon} palette={card.palette} size={46} title={iconLabel(t, card.icon)} />}
                {!shown && !hidden && (
                  <span aria-hidden style={{ fontFamily: "'Silkscreen', monospace", fontWeight: 700, fontSize: 18, color: 'rgba(255,255,255,0.85)', textShadow: '0 2px 0 rgba(0,0,0,0.25)' }}>
                    ?
                  </span>
                )}
                {card.matched && <span style={{ position: 'absolute', top: 4, right: 5, fontSize: 11 }} aria-hidden>✓</span>}
              </button>
            );
          })}
        </div>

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
                <span className="gm-key">{t('game.key.click')}</span>
                <span className="gm-key">{t('game.key.tab')}</span>
              </>
            }
          >
            <p style={{ fontSize: 12.5, margin: 0, color: 'rgba(255,255,255,0.8)' }}>
              {t('game.memory.intro')}
            </p>
          </GameIntro>
        )}

        {phase === 'over' && (
          <GameOver
            meta={meta}
            score={score}
            scoreCap={scoreCap}
            palette={pal}
            best={best}
            submitting={submitting}
            onRestart={begin}
            note={note}
            detail={t('game.memory.detail', { count: moves })}
            label={won ? t('game.memory.labelWin') : undefined}
          />
        )}
      </div>
    </div>
  );
}
