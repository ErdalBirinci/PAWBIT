import { useCallback, useRef, useState } from 'react';
import type { GameProps } from '../contract';
import { useApp } from '../../lib/store';
import { FloatingText, GameHud, GameIntro, GameOver, stageBg, useBest, useGameFinish, useHeldKeys, useInterval, useKeys, type Palette5 } from '../shared';

const DURATION = 45;
const CATCH_HALF_WIDTH = 12.5;

interface Ball {
  id: number;
  x: number;
  y: number;
  vy: number;
  kind: 'ball' | 'gold';
  spin: number;
  born: number;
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
  timeLeft: number;
  elapsed: number;
  basketX: number;
  balls: Ball[];
  floats: Float[];
  misses: number;
  combo: number;
  caught: number;
  spawnIn: number;
  nextId: number;
}

export default function CatchBall({ meta, characterName, petName, palette, scoreCap, onScore, onFinish, submitting }: GameProps) {
  const pal = palette as Palette5;
  const { t } = useApp();
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [view, setView] = useState({ score: 0, timeLeft: DURATION, balls: [] as Ball[], floats: [] as Float[], misses: 0, combo: 0, caught: 0, basketX: 50 });
  const [best, updateBest] = useBest(meta.id);
  const { push, finish, reset } = useGameFinish(onFinish, onScore, scoreCap);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const held = useHeldKeys(phase === 'playing');
  const g = useRef<GameState>({ score: 0, timeLeft: DURATION, elapsed: 0, basketX: 50, balls: [], floats: [], misses: 0, combo: 0, caught: 0, spawnIn: 0.25, nextId: 1 });

  const sync = useCallback(() => {
    const s = g.current;
    setView({ score: s.score, timeLeft: s.timeLeft, balls: s.balls, floats: s.floats, misses: s.misses, combo: s.combo, caught: s.caught, basketX: s.basketX });
  }, []);

  const begin = useCallback(() => {
    g.current = { score: 0, timeLeft: DURATION, elapsed: 0, basketX: 50, balls: [], floats: [], misses: 0, combo: 0, caught: 0, spawnIn: 0.25, nextId: 1 };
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

      // Basket movement from held keys.
      if (held.current.has('arrowleft') || held.current.has('a')) s.basketX = Math.max(7, s.basketX - 80 * dt);
      if (held.current.has('arrowright') || held.current.has('d')) s.basketX = Math.min(93, s.basketX + 80 * dt);

      // Spawning speeds up as the run progresses.
      s.spawnIn -= dt;
      if (s.spawnIn <= 0) {
        const gold = Math.random() < 0.2;
        s.balls.push({
          id: s.nextId++,
          x: 8 + Math.random() * 84,
          y: -6,
          vy: 34 + Math.min(26, s.elapsed * 0.5) + Math.random() * 9,
          kind: gold ? 'gold' : 'ball',
          spin: Math.random() * 360,
          born: s.elapsed,
        });
        s.spawnIn = Math.max(0.4, 0.78 - s.elapsed * 0.008) * (0.8 + Math.random() * 0.4);
      }

      // Move balls and resolve catches / misses.
      const next: Ball[] = [];
      for (const b of s.balls) {
        const moved: Ball = { ...b, y: b.y + b.vy * dt, spin: b.spin + dt * 240 };
        if (moved.y >= 78 && moved.y <= 97 && Math.abs(moved.x - s.basketX) <= CATCH_HALF_WIDTH) {
          s.combo += 1;
          s.caught += 1;
          const base = moved.kind === 'gold' ? 14 : 6;
          const bonus = s.combo >= 4 && s.combo % 4 === 0 ? 2 : 0;
          s.score += base + bonus;
          s.floats.push({ id: s.nextId++, text: `+${base + bonus}`, x: moved.x, y: 70, color: moved.kind === 'gold' ? '#FFE066' : '#6FE7C8', born: s.elapsed });
          push(s.score);
        } else if (moved.y > 106) {
          s.misses += 1;
          s.combo = 0;
          s.floats.push({ id: s.nextId++, text: t('game.catch.miss'), x: moved.x, y: 90, color: '#FF8FB8', born: s.elapsed });
        } else {
          next.push(moved);
        }
      }
      s.balls = next;
      s.floats = s.floats.filter((f) => s.elapsed - f.born < 0.9).slice(-8);

      if (s.misses >= 3 || s.timeLeft <= 0) {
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
    const x = Math.max(7, Math.min(93, ((e.clientX - rect.left) / rect.width) * 100));
    g.current.basketX = x;
    setView((v) => ({ ...v, basketX: x }));
  };

  return (
    <div>
      {phase !== 'ready' && (
        <GameHud
          timeLeft={view.timeLeft}
          totalTime={DURATION}
          score={view.score}
          scoreCap={scoreCap}
          accent={pal.accent}
          extra={
            <span className="gm-hud-pill" aria-label={t('game.catch.misses')}>
              {[0, 1, 2].map((i) => (
                <span key={i} style={{ width: 9, height: 9, borderRadius: 999, background: i < 3 - view.misses ? pal.accent : 'rgba(255,255,255,0.22)' }} />
              ))}
              <span style={{ marginLeft: 2 }}>{view.combo >= 2 ? t('game.combo', { combo: view.combo }) : t('game.catch.misses')}</span>
            </span>
          }
        />
      )}
      <div
        ref={stageRef}
        className="gm-stage"
        style={stageBg(pal)}
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        role="application"
        aria-label={t('game.catch.stageAria')}
      >
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(2px 2px at 15% 20%, rgba(255,255,255,0.5), transparent 60%), radial-gradient(2px 2px at 70% 30%, rgba(255,255,255,0.35), transparent 60%), radial-gradient(1.5px 1.5px at 40% 65%, rgba(255,255,255,0.3), transparent 60%), radial-gradient(2px 2px at 88% 70%, rgba(255,209,102,0.4), transparent 60%)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '17%', background: 'linear-gradient(180deg, rgba(0,0,0,0), rgba(8,5,28,0.55))', borderTop: '2px dashed rgba(255,255,255,0.16)' }} />

        {view.balls.map((b) => {
          const size = b.kind === 'gold' ? 44 : 36;
          return (
            <div
              key={b.id}
              style={{
                position: 'absolute',
                left: `${b.x}%`,
                top: `${b.y}%`,
                width: size,
                height: size,
                marginLeft: -size / 2,
                marginTop: -size / 2,
                borderRadius: 999,
                background: b.kind === 'gold' ? 'radial-gradient(circle at 32% 28%, #fff7c2, #ffd166 45%, #e09a1a 100%)' : 'radial-gradient(circle at 32% 28%, #ffffff, #7fd8ff 40%, #3b82c4 100%)',
                boxShadow: b.kind === 'gold' ? '0 0 18px rgba(255,209,102,0.8), inset -4px -5px 0 rgba(0,0,0,0.18)' : '0 6px 12px -4px rgba(0,0,0,0.4), inset -4px -5px 0 rgba(0,0,0,0.18)',
                transform: `rotate(${b.spin}deg)`,
                border: b.kind === 'gold' ? '2px solid rgba(255,255,255,0.6)' : '2px solid rgba(255,255,255,0.35)',
              }}
            >
              {b.kind === 'gold' && <span style={{ position: 'absolute', inset: '28%', borderRadius: 4, background: 'rgba(255,255,255,0.55)', transform: 'rotate(45deg)' }} />}
            </div>
          );
        })}

        {view.floats.map((f) => (
          <FloatingText key={f.id} text={f.text} x={f.x} y={f.y} color={f.color} />
        ))}

        {/* Basket */}
        <div style={{ position: 'absolute', left: `${view.basketX}%`, bottom: '5%', width: '25%', maxWidth: 150, height: 64, transform: 'translateX(-50%)', transition: 'left 0.04s linear' }}>
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 46,
              borderRadius: '10px 10px 22px 22px',
              background: `linear-gradient(180deg, ${pal.light}, ${pal.body} 45%, ${pal.shade})`,
              border: '3px solid rgba(20,12,48,0.75)',
              boxShadow: '0 10px 20px -8px rgba(0,0,0,0.55), inset 0 4px 0 rgba(255,255,255,0.28)',
            }}
          >
            <div style={{ position: 'absolute', left: '10%', right: '10%', top: 8, height: 4, borderRadius: 4, background: 'rgba(20,12,48,0.28)' }} />
            <div style={{ position: 'absolute', left: '22%', right: '22%', top: 18, height: 4, borderRadius: 4, background: 'rgba(20,12,48,0.22)' }} />
          </div>
          <div style={{ position: 'absolute', left: '50%', top: -8, width: 12, height: 12, marginLeft: -6, borderRadius: 999, background: pal.accent, border: '3px solid rgba(20,12,48,0.75)' }} />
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
                <span className="gm-key">← →</span>
                <span className="gm-key">A / D</span>
                <span className="gm-key">{t('game.key.mouse')}</span>
              </>
            }
          >
            <p style={{ fontSize: 12.5, margin: 0, color: 'rgba(255,255,255,0.8)' }}>
              {t('game.catch.intro')}
            </p>
          </GameIntro>
        )}

        {phase === 'over' && (
          <GameOver
            meta={meta}
            score={Math.min(view.score, scoreCap)}
            scoreCap={scoreCap}
            palette={pal}
            best={best}
            submitting={submitting}
            onRestart={begin}
            detail={t(view.caught === 1 ? 'game.catch.detail.one' : 'game.catch.detail.other', { count: view.caught })}
            note={view.misses >= 3 ? t('game.catch.noteMisses') : t('game.catch.noteTime')}
            label={view.misses >= 3 ? t('game.catch.labelMisses') : undefined}
          />
        )}
      </div>
    </div>
  );
}
