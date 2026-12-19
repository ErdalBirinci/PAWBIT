import { useCallback, useRef, useState } from 'react';
import type { GameProps } from '../contract';
import { useApp } from '../../lib/store';
import { FloatingText, GameHud, GameIntro, GameOver, stageBg, useBest, useGameFinish, useInterval, type Palette5 } from '../shared';

const DURATION = 30;
const HOLES = 9;

interface Hole {
  kind: 'none' | 'mole' | 'gold';
  until: number;
  id: number;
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
  holes: Hole[];
  spawnIn: number;
  nextId: number;
  comboTimer: number;
  hits: number;
  whacks: number;
  floats: Float[];
}

const emptyHoles = (): Hole[] => Array.from({ length: HOLES }, () => ({ kind: 'none', until: 0, id: 0 }));

export default function WhackAMole({ meta, characterName, petName, palette, scoreCap, onScore, onFinish, submitting }: GameProps) {
  const pal = palette as Palette5;
  const { t } = useApp();
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [view, setView] = useState({ score: 0, timeLeft: DURATION, holes: emptyHoles(), hits: 0, comboTimer: 0, floats: [] as Float[] });
  const [best, updateBest] = useBest(meta.id);
  const { push, finish, reset } = useGameFinish(onFinish, onScore, scoreCap);
  const g = useRef<GameState>({ score: 0, elapsed: 0, timeLeft: DURATION, holes: emptyHoles(), spawnIn: 0.3, nextId: 1, comboTimer: 0, hits: 0, whacks: 0, floats: [] });

  const sync = useCallback(() => {
    const s = g.current;
    setView({ score: s.score, timeLeft: s.timeLeft, holes: s.holes.map((h) => ({ ...h })), hits: s.hits, comboTimer: s.comboTimer, floats: s.floats.map((f) => ({ ...f })) });
  }, []);

  const begin = useCallback(() => {
    g.current = { score: 0, elapsed: 0, timeLeft: DURATION, holes: emptyHoles(), spawnIn: 0.35, nextId: 1, comboTimer: 0, hits: 0, whacks: 0, floats: [] };
    reset();
    push(0);
    setPhase('playing');
    sync();
  }, [push, reset, sync]);

  useInterval(
    () => {
      const s = g.current;
      const dt = 0.05;
      s.elapsed += dt;
      s.timeLeft = Math.max(0, DURATION - s.elapsed);
      s.comboTimer = Math.max(0, s.comboTimer - dt);

      // Spawn faster and keep moles up for shorter times as the round progresses.
      s.spawnIn -= dt;
      if (s.spawnIn <= 0) {
        const free: number[] = [];
        s.holes.forEach((h, i) => {
          if (h.kind === 'none') free.push(i);
        });
        if (free.length > 0) {
          const idx = free[Math.floor(Math.random() * free.length)];
          const gold = Math.random() < 0.16;
          const upTime = Math.max(0.52, 0.95 - s.elapsed * 0.012);
          s.holes[idx] = { kind: gold ? 'gold' : 'mole', until: s.elapsed + upTime, id: s.nextId++ };
        }
        s.spawnIn = Math.max(0.34, 0.74 - s.elapsed * 0.011) * (0.85 + Math.random() * 0.3);
      }
      for (let i = 0; i < HOLES; i++) {
        const h = s.holes[i];
        if (h.kind !== 'none' && h.until <= s.elapsed) s.holes[i] = { ...h, kind: 'none' };
      }
      s.floats = s.floats.filter((f) => s.elapsed - f.born < 0.85).slice(-8);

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
    phase === 'playing' ? 50 : null,
  );

  const whack = (index: number) => {
    if (phase !== 'playing') return;
    const s = g.current;
    const hole = s.holes[index];
    if (!hole) return;
    s.whacks += 1;
    if (hole.kind !== 'none') {
      s.hits += 1;
      s.comboTimer = 2.2;
      const base = hole.kind === 'gold' ? 16 : 8;
      const bonus = s.hits > 0 && s.hits % 6 === 0 ? 4 : 0;
      s.score += base + bonus;
      s.holes[index] = { ...hole, kind: 'none' };
      s.floats.push({ id: s.nextId++, text: `+${base + bonus}`, x: 17 + (index % 3) * 33, y: 16 + Math.floor(index / 3) * 27, color: hole.kind === 'gold' ? '#FFE066' : '#6FE7C8', born: s.elapsed });
      push(s.score);
    } else {
      const before = s.score;
      s.score = Math.max(0, s.score - 2);
      if (before !== s.score) push(s.score);
      s.floats.push({ id: s.nextId++, text: '-2', x: 17 + (index % 3) * 33, y: 16 + Math.floor(index / 3) * 27, color: '#FF8FB8', born: s.elapsed });
    }
    s.floats = s.floats.slice(-6);
    sync();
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
            <span className="gm-hud-pill" aria-label={t('game.mole.hitsAria')}>
              {t('game.mole.hits', { count: view.hits })}{view.comboTimer > 0 ? t('game.mole.hotStreak') : ''}
            </span>
          }
        />
      )}
      <div className="gm-stage" style={{ ...stageBg(pal), padding: 12, display: 'flex', flexDirection: 'column' }}>
        {/* Sky / garden backdrop */}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '26%', background: 'linear-gradient(180deg, rgba(111,231,200,0.12), rgba(63,138,85,0.32))', pointerEvents: 'none' }} />
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(3, 1fr)', gap: 'clamp(6px, 1.4vw, 12px)', position: 'relative', zIndex: 1, minHeight: 0 }}>
          {view.holes.map((hole, i) => {
            const active = hole.kind !== 'none' && phase === 'playing';
            return (
              <button
                key={i}
                type="button"
                className="gm-cell"
                onClick={() => whack(i)}
                disabled={phase !== 'playing'}
                aria-label={active ? (hole.kind === 'gold' ? t('game.mole.whackGolden') : t('game.mole.whack')) : t('game.mole.empty')}
                style={{
                  background: 'radial-gradient(ellipse at 50% 78%, rgba(12,8,34,0.85) 0 34%, rgba(12,8,34,0.35) 52%, transparent 70%), linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02))',
                  borderColor: active ? (hole.kind === 'gold' ? '#FFD166' : 'rgba(255,255,255,0.34)') : 'rgba(255,255,255,0.12)',
                  overflow: 'visible',
                }}
              >
                {active && (
                  <span
                    key={hole.id}
                    className="gm-pop"
                    style={{
                      position: 'absolute',
                      left: '50%',
                      bottom: '18%',
                      width: '52%',
                      maxWidth: 84,
                      aspectRatio: '1 / 0.95',
                      transform: 'translateX(-50%)',
                      borderRadius: '48% 48% 42% 42%',
                      background: hole.kind === 'gold' ? 'radial-gradient(circle at 35% 28%, #fff3b0, #ffd166 45%, #d9931a 100%)' : 'radial-gradient(circle at 35% 28%, #c9966b, #9a6a45 50%, #6e4629 100%)',
                      border: '3px solid rgba(20,12,38,0.8)',
                      boxShadow: hole.kind === 'gold' ? '0 0 22px rgba(255,209,102,0.7), inset -4px -5px 0 rgba(0,0,0,0.16)' : 'inset -4px -5px 0 rgba(0,0,0,0.2), 0 8px 10px -6px rgba(0,0,0,0.5)',
                      display: 'block',
                    }}
                  >
                    {/* ears */}
                    <span style={{ position: 'absolute', top: -6, left: '12%', width: '24%', height: '24%', borderRadius: 999, background: hole.kind === 'gold' ? '#ffe28a' : '#7b5032', border: '2px solid rgba(20,12,38,0.8)' }} />
                    <span style={{ position: 'absolute', top: -6, right: '12%', width: '24%', height: '24%', borderRadius: 999, background: hole.kind === 'gold' ? '#ffe28a' : '#7b5032', border: '2px solid rgba(20,12,38,0.8)' }} />
                    {/* eyes */}
                    <span style={{ position: 'absolute', top: '34%', left: '24%', width: '14%', height: '17%', borderRadius: 999, background: '#1b1430' }} />
                    <span style={{ position: 'absolute', top: '34%', right: '24%', width: '14%', height: '17%', borderRadius: 999, background: '#1b1430' }} />
                    <span style={{ position: 'absolute', top: '37%', left: '27%', width: '5%', height: '6%', borderRadius: 999, background: '#fff' }} />
                    <span style={{ position: 'absolute', top: '37%', right: '27%', width: '5%', height: '6%', borderRadius: 999, background: '#fff' }} />
                    {/* nose + tummy */}
                    <span style={{ position: 'absolute', top: '52%', left: '50%', width: '18%', height: '12%', transform: 'translateX(-50%)', borderRadius: 999, background: '#ff9eb5' }} />
                    <span style={{ position: 'absolute', bottom: '6%', left: '28%', width: '44%', height: '26%', borderRadius: '50% 50% 40% 40%', background: hole.kind === 'gold' ? 'rgba(255,255,255,0.45)' : 'rgba(255,220,190,0.35)' }} />
                    {hole.kind === 'gold' && (
                      <span style={{ position: 'absolute', top: -20, left: '50%', transform: 'translateX(-50%)', width: 18, height: 12, background: '#FFE066', clipPath: 'polygon(0 100%, 15% 25%, 35% 65%, 50% 0, 65% 65%, 85% 25%, 100% 100%)' }} />
                    )}
                  </span>
                )}
                {!active && phase === 'playing' && <span style={{ position: 'absolute', bottom: '12%', left: '50%', transform: 'translateX(-50%)', fontSize: 10, color: 'rgba(255,255,255,0.22)', fontFamily: "'Silkscreen', monospace" }}>·</span>}
              </button>
            );
          })}
        </div>

        {view.floats.map((f) => (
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
              {t('game.mole.intro')}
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
            detail={t('game.mole.detail', { count: view.hits })}
            note={t('game.mole.note')}
          />
        )}
      </div>
    </div>
  );
}
