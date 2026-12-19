import { useCallback, useRef, useState } from 'react';
import { PixelIcon } from '../../components/PixelIcon';
import { useApp } from '../../lib/store';
import type { GameProps } from '../contract';
import { FloatingText, GameHud, GameIntro, GameOver, iconLabel, stageBg, useBest, useGameFinish, useHeldKeys, useInterval, useKeys, type Palette5 } from '../shared';

const DURATION = 40;
const CATCH_HALF = 11.5;

const FRUITS: { icon: string; palette: [string, string, string]; points: number }[] = [
  { icon: 'apple', palette: ['#E8504A', '#9E2B3A', '#7CC576'], points: 8 },
  { icon: 'banana', palette: ['#FFD44D', '#D9A21B', '#FFF2B8'], points: 8 },
  { icon: 'berries', palette: ['#7B5CD6', '#4C3496', '#FF8FB3'], points: 8 },
  { icon: 'watermelon', palette: ['#FF6B7A', '#3F9A5C', '#2B2B3B'], points: 8 },
  { icon: 'peach', palette: ['#FFB07A', '#E8785C', '#8ED081'], points: 8 },
  { icon: 'mango', palette: ['#FFB13D', '#E0722C', '#7CC576'], points: 12 },
];

interface Faller {
  id: number;
  x: number;
  y: number;
  vy: number;
  kind: 'fruit' | 'bomb';
  fruit: (typeof FRUITS)[number];
  wobble: number;
}
interface Float {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
  born: number;
}

interface GameState {
  score: number;
  elapsed: number;
  timeLeft: number;
  catcherX: number;
  items: Faller[];
  floats: Float[];
  spawnIn: number;
  nextId: number;
  caught: number;
  hits: number;
}

export default function FruitCatcher({ meta, characterName, petName, palette, scoreCap, onScore, onFinish, submitting }: GameProps) {
  const pal = palette as Palette5;
  const { t } = useApp();
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [view, setView] = useState({ score: 0, timeLeft: DURATION, items: [] as Faller[], floats: [] as Float[], catcherX: 50, caught: 0 });
  const [best, updateBest] = useBest(meta.id);
  const { push, finish, reset } = useGameFinish(onFinish, onScore, scoreCap);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const held = useHeldKeys(phase === 'playing');
  const g = useRef<GameState>({ score: 0, elapsed: 0, timeLeft: DURATION, catcherX: 50, items: [], floats: [], spawnIn: 0.2, nextId: 1, caught: 0, hits: 0 });

  const sync = useCallback(() => {
    const s = g.current;
    setView({ score: s.score, timeLeft: s.timeLeft, items: s.items, floats: s.floats, catcherX: s.catcherX, caught: s.caught });
  }, []);

  const begin = useCallback(() => {
    g.current = { score: 0, elapsed: 0, timeLeft: DURATION, catcherX: 50, items: [], floats: [], spawnIn: 0.2, nextId: 1, caught: 0, hits: 0 };
    reset();
    push(0);
    setPhase('playing');
    sync();
  }, [push, reset, sync]);

  useKeys((e) => {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'a', 'd', ' '].includes(k)) e.preventDefault();
  }, phase === 'playing');

  useInterval(
    () => {
      const s = g.current;
      const dt = 0.04;
      s.elapsed += dt;
      s.timeLeft = Math.max(0, DURATION - s.elapsed);

      if (held.current.has('arrowleft') || held.current.has('a')) s.catcherX = Math.max(8, s.catcherX - 82 * dt);
      if (held.current.has('arrowright') || held.current.has('d')) s.catcherX = Math.min(92, s.catcherX + 82 * dt);

      s.spawnIn -= dt;
      if (s.spawnIn <= 0) {
        const bomb = Math.random() < Math.min(0.26, 0.14 + s.elapsed * 0.003);
        const fruit = FRUITS[Math.floor(Math.random() * FRUITS.length)];
        s.items.push({
          id: s.nextId++,
          x: 8 + Math.random() * 84,
          y: -8,
          vy: 33 + Math.min(28, s.elapsed * 0.55) + Math.random() * 8,
          kind: bomb ? 'bomb' : 'fruit',
          fruit,
          wobble: Math.random() * 6,
        });
        s.spawnIn = Math.max(0.36, 0.66 - s.elapsed * 0.007) * (0.82 + Math.random() * 0.36);
      }

      const next: Faller[] = [];
      for (const it of s.items) {
        const moved: Faller = { ...it, y: it.y + it.vy * dt, wobble: it.wobble + dt * 5 };
        if (moved.y >= 77 && moved.y <= 98 && Math.abs(moved.x - s.catcherX) <= CATCH_HALF) {
          if (moved.kind === 'bomb') {
            s.hits += 1;
            s.score = Math.max(0, s.score - 8);
            s.elapsed = Math.min(DURATION, s.elapsed + 2);
            s.timeLeft = Math.max(0, DURATION - s.elapsed);
            s.floats.push({ id: s.nextId++, text: t('game.fruit.bombFloat'), x: moved.x, y: 68, color: '#FF8FB8', born: s.elapsed });
            push(s.score);
          } else {
            s.caught += 1;
            s.score += moved.fruit.points;
            s.floats.push({ id: s.nextId++, text: `+${moved.fruit.points}`, x: moved.x, y: 68, color: moved.fruit.points > 8 ? '#FFE066' : '#6FE7C8', born: s.elapsed });
            push(s.score);
          }
        } else if (moved.y <= 108) {
          next.push(moved);
        }
      }
      s.items = next;
      s.floats = s.floats.filter((f) => s.elapsed - f.born < 0.9).slice(-8);

      if (s.timeLeft <= 0) {
        const final = finish(s.score);
        s.score = final;
        updateBest(final);
        sync();
        setPhase('over');
        return;
      }
      sync();
    },
    phase === 'playing' ? 40 : null,
  );

  const onPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'playing' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const x = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    g.current.catcherX = x;
    setView((v) => ({ ...v, catcherX: x }));
  };

  return (
    <div>
      {phase !== 'ready' && (
        <GameHud
          timeLeft={view.timeLeft}
          totalTime={DURATION}
          score={Math.min(view.score, scoreCap)}
          scoreCap={scoreCap}
          accent={pal.accent}
          extra={
            <span className="gm-hud-pill" aria-label={t('game.fruit.caughtAria')}>
              {t('game.fruit.caughtCount', { count: view.caught })}
            </span>
          }
        />
      )}
      <div ref={stageRef} className="gm-stage" style={stageBg(pal)} onPointerMove={onPointer} onPointerDown={onPointer} role="application" aria-label={t('game.fruit.stageAria')}>
        {/* Orchard hills */}
        <div style={{ position: 'absolute', left: '-10%', right: '30%', bottom: '10%', height: '34%', borderRadius: '50% 50% 0 0', background: 'rgba(111,231,200,0.13)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', left: '42%', right: '-12%', bottom: '8%', height: '40%', borderRadius: '50% 50% 0 0', background: 'rgba(139,108,255,0.18)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '15%', background: 'linear-gradient(180deg, rgba(63,138,85,0.55), rgba(31,80,55,0.85))', borderTop: '2px solid rgba(255,255,255,0.16)' }} />

        {view.items.map((it) => {
          const size = it.kind === 'bomb' ? 40 : 46;
          return (
            <div key={it.id} style={{ position: 'absolute', left: `${it.x}%`, top: `${it.y}%`, transform: `translate(-50%, -50%) rotate(${Math.sin(it.wobble) * (it.kind === 'bomb' ? 20 : 9)}deg)`, zIndex: 3 }}>
              {it.kind === 'bomb' ? (
                <div style={{ position: 'relative', width: size, height: size }} aria-label={t('game.icon.bomb')}>
                  <div style={{ position: 'absolute', inset: 3, borderRadius: 999, background: 'radial-gradient(circle at 34% 30%, #6c6f8f, #2a2440 55%, #120e26 100%)', boxShadow: '0 0 0 3px rgba(255,107,122,0.35), 0 6px 12px -4px rgba(0,0,0,0.5)' }} />
                  <div style={{ position: 'absolute', left: '58%', top: -6, width: 10, height: 10, borderRadius: 999, background: 'radial-gradient(circle, #FFE066, #FF7A6B)', boxShadow: '0 0 10px #FFB84D' }} />
                  <div style={{ position: 'absolute', left: '30%', top: '32%', width: 6, height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.55)' }} />
                </div>
              ) : (
                <PixelIcon icon={it.fruit.icon} palette={it.fruit.palette} size={size} title={iconLabel(t, it.fruit.icon)} />
              )}
            </div>
          );
        })}

        {view.floats.map((f) => (
          <FloatingText key={f.id} text={f.text} x={f.x} y={f.y} color={f.color} />
        ))}

        {/* Catcher */}
        <div style={{ position: 'absolute', left: `${view.catcherX}%`, bottom: '4%', width: '23%', maxWidth: 140, height: 62, transform: 'translateX(-50%)', transition: 'left 0.04s linear', zIndex: 4 }}>
          <div style={{ position: 'absolute', left: '14%', right: '14%', top: 0, height: 30, borderRadius: '50% 50% 40% 40%', background: `radial-gradient(circle at 35% 30%, ${pal.light}, ${pal.body} 60%, ${pal.shade})`, border: '3px solid rgba(20,12,48,0.78)', boxShadow: 'inset -3px -4px 0 rgba(0,0,0,0.16)' }}>
            <span style={{ position: 'absolute', left: '26%', top: '36%', width: 5, height: 6, borderRadius: 999, background: '#1b1430' }} />
            <span style={{ position: 'absolute', right: '26%', top: '36%', width: 5, height: 6, borderRadius: 999, background: '#1b1430' }} />
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 30, borderRadius: '8px 8px 20px 20px', background: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0 8px, transparent 8px 16px), linear-gradient(180deg, #e8b877, #b97f45)', border: '3px solid rgba(20,12,48,0.78)', boxShadow: '0 10px 16px -8px rgba(0,0,0,0.5)' }} />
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
                <span className="gm-key">{t('game.key.mouse')}</span>
                <span className="gm-key">← →</span>
                <span className="gm-key">A / D</span>
              </>
            }
          >
            <p style={{ fontSize: 12.5, margin: 0, color: 'rgba(255,255,255,0.8)' }}>
              {t('game.fruit.intro')}
            </p>
          </GameIntro>
        )}

        {phase === 'over' && (
          <GameOver
            meta={meta}
            score={view.score}
            scoreCap={scoreCap}
            palette={pal}
            best={best}
            submitting={submitting}
            onRestart={begin}
            detail={t('game.fruit.detail', { count: view.caught })}
            note={g.current.hits > 0 ? t(g.current.hits === 1 ? 'game.fruit.noteHits.one' : 'game.fruit.noteHits.other', { count: g.current.hits }) : t('game.fruit.notePerfect')}
          />
        )}
      </div>
    </div>
  );
}
