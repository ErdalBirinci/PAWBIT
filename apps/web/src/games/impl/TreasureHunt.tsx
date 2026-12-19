import { useCallback, useRef, useState } from 'react';
import { Shovel } from 'lucide-react';
import { PixelIcon } from '../../components/PixelIcon';
import { useApp } from '../../lib/store';
import type { GameProps } from '../contract';
import { FloatingText, GameHud, GameIntro, GameOver, clampScore, stageBg, useBest, useGameFinish, useInterval, type Palette5 } from '../shared';

const DURATION = 60;
const COLS = 5;
const ROWS = 4;
const TILES = COLS * ROWS;
const TREASURES = 5;
const DIGS = 11;

const HINT_KEYS = ['game.treasure.hot1', 'game.treasure.hot2', 'game.treasure.hot3', 'game.treasure.hot4', 'game.treasure.hot5'];
const HINT_COLORS = ['#FF6B7A', '#FFB84D', '#FFE066', '#7FD8FF', '#8FB4FF'];

interface Tile {
  dug: boolean;
  treasure: boolean;
  hint: number; // 0..4 distance hint, -1 for treasure/undug
}

function buildTiles(): { tiles: Tile[]; treasureSet: Set<number> } {
  const treasureSet = new Set<number>();
  while (treasureSet.size < TREASURES) treasureSet.add(Math.floor(Math.random() * TILES));
  return {
    treasureSet,
    tiles: Array.from({ length: TILES }, (_, i) => ({ dug: false, treasure: treasureSet.has(i), hint: -1 })),
  };
}

function hintFor(index: number, treasureSet: Set<number>): number {
  const r = Math.floor(index / COLS);
  const c = index % COLS;
  let best = 99;
  for (const t of treasureSet) {
    const d = Math.abs(Math.floor(t / COLS) - r) + Math.abs((t % COLS) - c);
    if (d < best) best = d;
  }
  if (best <= 1) return 0;
  if (best === 2) return 1;
  if (best === 3) return 2;
  if (best === 4) return 3;
  return 4;
}

export default function TreasureHunt({ meta, characterName, petName, palette, scoreCap, onScore, onFinish, submitting }: GameProps) {
  const pal = palette as Palette5;
  const { t } = useApp();
  const hintLabel = (hint: number) => t(HINT_KEYS[hint] || HINT_KEYS[4]);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [tiles, setTiles] = useState<Tile[]>(() => buildTiles().tiles);
  const [digsLeft, setDigsLeft] = useState(DIGS);
  const [found, setFound] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [score, setScore] = useState(0);
  const [floats, setFloats] = useState<{ id: number; text: string; x: number; y: number; color: string }[]>([]);
  const [note, setNote] = useState('');
  const [overLabelKey, setOverLabelKey] = useState('');
  const [best, updateBest] = useBest(meta.id);
  const { push, finish, reset } = useGameFinish(onFinish, onScore, scoreCap);

  const treasureRef = useRef<Set<number>>(new Set());
  const foundRef = useRef(0);
  const digsRef = useRef(DIGS);
  const timeRef = useRef(DURATION);
  const scoreRef = useRef(0);
  const endedRef = useRef(false);
  const floatId = useRef(1);

  const endRun = useCallback(
    (allFound: boolean, message: string, labelKey = '') => {
      if (endedRef.current) return;
      endedRef.current = true;
      const digs = digsRef.current;
      const time = timeRef.current;
      const bonus = allFound ? digs * 6 + Math.floor(time) + (digs >= 5 ? 40 : 0) : 0;
      const final = finish(scoreRef.current + bonus);
      updateBest(final);
      setScore(final);
      setNote(message);
      setOverLabelKey(labelKey);
      setPhase('over');
    },
    [finish, updateBest],
  );

  const begin = useCallback(() => {
    const { tiles: fresh, treasureSet } = buildTiles();
    treasureRef.current = treasureSet;
    foundRef.current = 0;
    digsRef.current = DIGS;
    timeRef.current = DURATION;
    scoreRef.current = 0;
    endedRef.current = false;
    reset();
    push(0);
    setTiles(fresh);
    setDigsLeft(DIGS);
    setFound(0);
    setTimeLeft(DURATION);
    setScore(0);
    setFloats([]);
    setNote('');
    setOverLabelKey('');
    setPhase('playing');
  }, [push, reset]);

  useInterval(
    () => {
      if (endedRef.current) return;
      timeRef.current = Math.max(0, timeRef.current - 0.1);
      setTimeLeft(timeRef.current);
      if (timeRef.current <= 0) {
        endRun(false, t('game.treasure.noteTimeout', { found: foundRef.current, total: TREASURES }));
      }
    },
    phase === 'playing' ? 100 : null,
  );

  const dig = (index: number) => {
    if (phase !== 'playing' || endedRef.current) return;
    const tile = tiles[index];
    if (!tile || tile.dug || digsRef.current <= 0) return;
    const nextTiles = tiles.map((t) => ({ ...t }));
    nextTiles[index].dug = true;
    digsRef.current -= 1;
    digsRef.current = Math.max(0, digsRef.current);
    setDigsLeft(digsRef.current);
    const col = index % COLS;
    const row = Math.floor(index / COLS);
    const fx = (col + 0.5) * (100 / COLS);
    const fy = (row + 0.4) * (100 / ROWS);

    if (tile.treasure) {
      foundRef.current += 1;
      scoreRef.current += 30;
      setFound(foundRef.current);
      setScore(scoreRef.current);
      push(scoreRef.current);
      setFloats((f) => [...f.slice(-6), { id: floatId.current++, text: '+30', x: fx, y: fy, color: '#FFE066' }]);
      if (foundRef.current >= TREASURES) {
        setTiles(nextTiles);
        endRun(true, t('game.treasure.noteAll'), 'game.treasure.labelAll');
        return;
      }
    } else {
      nextTiles[index].hint = hintFor(index, treasureRef.current);
      const hintIdx = nextTiles[index].hint;
      setFloats((f) => [...f.slice(-6), { id: floatId.current++, text: hintLabel(hintIdx), x: fx, y: fy, color: HINT_COLORS[hintIdx] }]);
    }
    setTiles(nextTiles);
    if (digsRef.current <= 0) {
      endRun(false, t('game.treasure.noteDigs', { found: foundRef.current, total: TREASURES }), 'game.treasure.labelDigs');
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
            <>
              <span className="gm-hud-pill" aria-label={t('game.treasure.foundAria')}>
                <PixelIcon icon="crown" palette={['#FFD166', '#E09A1A', '#FFF2B8']} size={15} /> {found}/{TREASURES}
              </span>
              <span className="gm-hud-pill" aria-label={t('game.treasure.digsAria')}>
                <Shovel size={13} color={pal.accent} /> {t('game.treasure.digsLeft', { count: digsLeft })}
              </span>
            </>
          }
        />
      )}
      <div className="gm-stage" style={{ ...stageBg(pal), padding: 12, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)`, gap: 'clamp(5px, 1vw, 9px)', minHeight: 0, position: 'relative', zIndex: 1 }}>
          {tiles.map((tile, i) => {
            const hintText = tile.hint >= 0 ? hintLabel(tile.hint) : null;
            const hintColor = tile.hint >= 0 ? HINT_COLORS[tile.hint] : null;
            const row = Math.floor(i / COLS) + 1;
            const col = (i % COLS) + 1;
            return (
              <button
                key={i}
                type="button"
                className="gm-cell"
                onClick={() => dig(i)}
                disabled={phase !== 'playing' || tile.dug}
                aria-label={tile.dug ? (tile.treasure ? t('game.treasure.ariaFound', { row, col }) : t('game.treasure.ariaEmpty', { hint: hintText || '' })) : t('game.treasure.ariaUndug', { row, col })}
                style={{
                  background: !tile.dug
                    ? 'linear-gradient(160deg, #e8c07a, #c98f4f 55%, #a56b33)'
                    : tile.treasure
                      ? 'linear-gradient(160deg, rgba(255,209,102,0.45), rgba(255,143,184,0.25))'
                      : 'linear-gradient(180deg, rgba(40,28,84,0.85), rgba(24,16,56,0.9))',
                  borderColor: tile.dug && tile.treasure ? '#FFD166' : 'rgba(255,255,255,0.16)',
                  boxShadow: !tile.dug ? 'inset 0 3px 0 rgba(255,255,255,0.3), inset 0 -5px 0 rgba(0,0,0,0.18), 0 6px 10px -6px rgba(0,0,0,0.45)' : undefined,
                  cursor: tile.dug || phase !== 'playing' ? 'default' : 'pointer',
                }}
              >
                {!tile.dug && phase === 'playing' && (
                  <>
                    <span aria-hidden style={{ position: 'absolute', left: '18%', top: '20%', width: '16%', height: '10%', borderRadius: 999, background: 'rgba(255,255,255,0.35)' }} />
                    <span aria-hidden style={{ position: 'absolute', right: '20%', bottom: '22%', width: '9%', height: '9%', borderRadius: 999, background: 'rgba(120,70,25,0.35)' }} />
                  </>
                )}
                {tile.dug && tile.treasure && <PixelIcon icon="crown" palette={['#FFE066', '#E09A1A', '#FFF7D6']} size={40} title={t('game.icon.treasure')} />}
                {tile.dug && !tile.treasure && hintText && hintColor && (
                  <span style={{ fontSize: 'clamp(9px, 1.6vw, 12px)', fontWeight: 800, color: hintColor, lineHeight: 1.1, padding: '0 3px' }}>{hintText}</span>
                )}
              </button>
            );
          })}
        </div>

        {floats.map((f) => (
          <FloatingText key={f.id} text={f.text} x={f.x} y={f.y} color={f.color} />
        ))}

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
              {t('game.treasure.intro')}
            </p>
          </GameIntro>
        )}

        {phase === 'over' && <GameOver meta={meta} score={clampScore(score, scoreCap)} scoreCap={scoreCap} palette={pal} best={best} submitting={submitting} onRestart={begin} detail={t('game.treasure.detail', { found, total: TREASURES })} note={note} label={overLabelKey ? t(overLabelKey) : undefined} />}
      </div>
    </div>
  );
}
