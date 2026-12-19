import { useCallback, useRef, useState } from 'react';
import type { GameProps } from '../contract';
import { useApp } from '../../lib/store';
import { FloatingText, GameHud, GameIntro, GameOver, stageBg, useBest, useGameFinish, useInterval, type Palette5 } from '../shared';

const DURATION = 35;

type BubbleKind = 'normal' | 'shiny' | 'spiky';

interface Bubble {
  id: number;
  x: number;
  y: number;
  baseX: number;
  size: number;
  vy: number;
  kind: BubbleKind;
  phase: number;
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
  bubbles: Bubble[];
  floats: Float[];
  spawnIn: number;
  nextId: number;
  popped: number;
}

export default function BubblePop({ meta, characterName, petName, palette, scoreCap, onScore, onFinish, submitting }: GameProps) {
  const pal = palette as Palette5;
  const { t } = useApp();
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [view, setView] = useState({ score: 0, timeLeft: DURATION, bubbles: [] as Bubble[], floats: [] as Float[], popped: 0 });
  const [best, updateBest] = useBest(meta.id);
  const { push, finish, reset } = useGameFinish(onFinish, onScore, scoreCap);
  const g = useRef<GameState>({ score: 0, elapsed: 0, timeLeft: DURATION, bubbles: [], floats: [], spawnIn: 0.1, nextId: 1, popped: 0 });

  const sync = useCallback(() => {
    const s = g.current;
    setView({ score: s.score, timeLeft: s.timeLeft, bubbles: s.bubbles.map((b) => ({ ...b })), floats: s.floats.map((f) => ({ ...f })), popped: s.popped });
  }, []);

  const begin = useCallback(() => {
    g.current = { score: 0, elapsed: 0, timeLeft: DURATION, bubbles: [], floats: [], spawnIn: 0.1, nextId: 1, popped: 0 };
    reset();
    push(0);
    setPhase('playing');
    sync();
  }, [push, reset, sync]);

  useInterval(
    () => {
      const s = g.current;
      const dt = 0.04;
      s.elapsed += dt;
      s.timeLeft = Math.max(0, DURATION - s.elapsed);

      s.spawnIn -= dt;
      if (s.spawnIn <= 0) {
        const r = Math.random();
        const kind: BubbleKind = r < 0.12 ? 'spiky' : r < 0.24 ? 'shiny' : 'normal';
        const baseX = 10 + Math.random() * 80;
        s.bubbles.push({
          id: s.nextId++,
          baseX,
          x: baseX,
          y: 104 + Math.random() * 6,
          size: 38 + Math.floor(Math.random() * 28),
          vy: 21 + Math.min(20, s.elapsed * 0.55) + Math.random() * 8,
          kind,
          phase: Math.random() * Math.PI * 2,
        });
        s.spawnIn = Math.max(0.28, 0.6 - s.elapsed * 0.009) * (0.8 + Math.random() * 0.45);
      }

      const next: Bubble[] = [];
      for (const b of s.bubbles) {
        const moved: Bubble = { ...b, y: b.y - b.vy * dt, x: Math.max(6, Math.min(94, b.baseX + Math.sin(s.elapsed * 2.2 + b.phase) * 3.4)) };
        if (moved.y > -10) next.push(moved);
      }
      s.bubbles = next;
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
    phase === 'playing' ? 40 : null,
  );

  const pop = (id: number) => {
    if (phase !== 'playing') return;
    const s = g.current;
    const idx = s.bubbles.findIndex((b) => b.id === id);
    if (idx < 0) return;
    const b = s.bubbles[idx];
    const bubbleX = b.x;
    const bubbleY = Math.max(6, Math.min(94, b.y));
    s.bubbles.splice(idx, 1);
    s.popped += 1;
    if (b.kind === 'spiky') {
      s.score = Math.max(0, s.score - 6);
      s.elapsed = Math.min(DURATION, s.elapsed + 2);
      s.timeLeft = Math.max(0, DURATION - s.elapsed);
      s.floats.push({ id: s.nextId++, text: t('game.bubble.ouchFloat'), x: bubbleX, y: bubbleY, color: '#FF8FB8', born: s.elapsed });
    } else {
      const pts = b.kind === 'shiny' ? 10 : 6;
      s.score += pts;
      s.floats.push({ id: s.nextId++, text: `+${pts}`, x: bubbleX, y: bubbleY, color: b.kind === 'shiny' ? '#FFE066' : '#BDEBFF', born: s.elapsed });
    }
    push(s.score);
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
          extra={<span className="gm-hud-pill">{t('game.bubble.popped', { count: view.popped })}</span>}
        />
      )}
      <div className="gm-stage" style={{ ...stageBg(pal), background: `radial-gradient(120% 90% at 50% 110%, ${pal.accent}44, transparent 60%), linear-gradient(180deg, #141048 0%, #221b62 55%, #34408c 100%)` }} role="application" aria-label={t('game.bubble.stageAria')}>
        {/* Light shafts */}
        <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(105deg, rgba(255,255,255,0.045) 0 26px, transparent 26px 120px)', pointerEvents: 'none' }} />
        {/* Floating ambient dots */}
        {[12, 34, 58, 77, 90].map((x, i) => (
          <span
            key={i}
            aria-hidden
            style={{
              position: 'absolute',
              left: `${x}%`,
              bottom: '-4%',
              width: 6 + (i % 3) * 2,
              height: 6 + (i % 3) * 2,
              borderRadius: 999,
              background: 'rgba(189,235,255,0.35)',
              animation: `gm-float ${5 + i * 1.3}s linear ${i * 0.7}s infinite`,
            }}
          />
        ))}

        {view.bubbles.map((b) => {
          const spiky = b.kind === 'spiky';
          const shiny = b.kind === 'shiny';
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => pop(b.id)}
              onPointerDown={(e) => {
                e.preventDefault();
                pop(b.id);
              }}
              aria-label={spiky ? t('game.bubble.ariaSpiky') : shiny ? t('game.bubble.ariaShiny') : t('game.bubble.ariaBubble')}
              style={{
                position: 'absolute',
                left: `${b.x}%`,
                top: `${b.y}%`,
                width: b.size,
                height: b.size,
                marginLeft: -b.size / 2,
                marginTop: -b.size / 2,
                borderRadius: 999,
                padding: 0,
                cursor: 'pointer',
                border: spiky ? '3px solid #FF8FB8' : shiny ? '2.5px solid #FFE066' : '2px solid rgba(255,255,255,0.6)',
                background: spiky
                  ? 'radial-gradient(circle at 32% 28%, rgba(255,143,184,0.5), rgba(90,25,60,0.75) 62%, rgba(40,10,30,0.9))'
                  : shiny
                    ? 'radial-gradient(circle at 32% 28%, #fffbe0, rgba(255,209,102,0.55) 40%, rgba(255,143,184,0.35) 75%, rgba(255,255,255,0.15))'
                    : `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.75), ${'rgba(127,216,255,0.34)'} 38%, ${pal.accent}33 78%, rgba(255,255,255,0.14))`,
                boxShadow: spiky ? '0 0 16px rgba(255,107,122,0.55)' : shiny ? '0 0 20px rgba(255,209,102,0.65)' : '0 6px 16px -6px rgba(0,0,0,0.45), inset -5px -7px 10px rgba(255,255,255,0.14)',
                touchAction: 'manipulation',
              }}
            >
              <span aria-hidden style={{ position: 'absolute', left: '20%', top: '16%', width: '24%', height: '16%', borderRadius: 999, background: 'rgba(255,255,255,0.85)', transform: 'rotate(-28deg)' }} />
              {spiky && (
                <span aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', width: '38%', height: '38%', transform: 'translate(-50%, -50%) rotate(45deg)', background: '#FFE066', border: '2px solid rgba(60,10,30,0.7)', borderRadius: 4 }} />
              )}
              {shiny && (
                <span aria-hidden style={{ position: 'absolute', right: '14%', bottom: '14%', width: '22%', height: '22%', background: '#fff', clipPath: 'polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%)' }} />
              )}
            </button>
          );
        })}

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
              {t('game.bubble.intro')}
            </p>
          </GameIntro>
        )}

        {phase === 'over' && (
          <GameOver meta={meta} score={view.score} scoreCap={scoreCap} palette={pal} best={best} submitting={submitting} onRestart={begin} detail={t('game.bubble.detail', { count: view.popped })} />
        )}
      </div>
    </div>
  );
}
