import { useCallback, useRef, useState } from 'react';
import { Heart } from 'lucide-react';
import { PetCanvas } from '../../components/PetCanvas';
import type { GameProps } from '../contract';
import { FloatingText, GameHud, GameIntro, GameOver, clampScore, stageBg, useBest, useGameFinish, useRafLoop, useKeys, type Palette5 } from '../shared';

const DURATION = 60;
const GROUND = 18; // % of stage height occupied by the ground
const PLAYER_X = 15;
const GRAVITY = 250;
const JUMP_V = -102;
const DOUBLE_JUMP_V = -92;

interface Obstacle {
  id: number;
  x: number;
  w: number;
  h: number;
  type: 'cactus' | 'rock' | 'tall';
  scored: boolean;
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
  elapsed: number;
  timeLeft: number;
  playerH: number;
  vy: number;
  jumpsUsed: number;
  grounded: boolean;
  invuln: number;
  obstacles: Obstacle[];
  spawnIn: number;
  speed: number;
  cleared: number;
  hits: number;
  score: number;
  nextId: number;
  floats: Float[];
  scroll: number;
}

const INIT: GameState = {
  elapsed: 0,
  timeLeft: DURATION,
  playerH: 0,
  vy: 0,
  jumpsUsed: 0,
  grounded: true,
  invuln: 0,
  obstacles: [],
  spawnIn: 1.1,
  speed: 34,
  cleared: 0,
  hits: 0,
  score: 0,
  nextId: 1,
  floats: [],
  scroll: 0,
};

export default function JumpChallenge({ meta, characterId, characterName, petName, palette, scoreCap, onScore, onFinish, submitting }: GameProps) {
  const pal = palette as Palette5;
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [view, setView] = useState<{ score: number; timeLeft: number; playerH: number; hits: number; cleared: number; obstacles: Obstacle[]; floats: Float[]; scroll: number; invuln: number }>({
    score: 0,
    timeLeft: DURATION,
    playerH: 0,
    hits: 0,
    cleared: 0,
    obstacles: [],
    floats: [],
    scroll: 0,
    invuln: 0,
  });
  const [best, updateBest] = useBest(meta.id);
  const { push, finish, reset } = useGameFinish(onFinish, onScore, scoreCap);
  const g = useRef<GameState>({ ...INIT });
  const endedRef = useRef(false);
  const lastPushed = useRef(0);

  const sync = useCallback(() => {
    const s = g.current;
    setView({ score: s.score, timeLeft: s.timeLeft, playerH: s.playerH, hits: s.hits, cleared: s.cleared, obstacles: s.obstacles.map((o) => ({ ...o })), floats: s.floats.map((f) => ({ ...f })), scroll: s.scroll, invuln: s.invuln });
  }, []);

  const begin = useCallback(() => {
    g.current = { ...INIT, obstacles: [], floats: [] };
    endedRef.current = false;
    lastPushed.current = 0;
    reset();
    push(0);
    setPhase('playing');
    sync();
  }, [push, reset, sync]);

  const endRun = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    const s = g.current;
    const survived = s.hits < 3;
    const final = clampScore(s.score + (survived ? 50 : 0), scoreCap);
    const saved = finish(final);
    s.score = saved;
    updateBest(saved);
    sync();
    setPhase('over');
  }, [finish, scoreCap, sync, updateBest]);

  const jump = useCallback(() => {
    const s = g.current;
    if (endedRef.current || s.hits >= 3) return;
    if (s.grounded) {
      s.vy = JUMP_V;
      s.grounded = false;
      s.jumpsUsed = 1;
    } else if (s.jumpsUsed < 2) {
      s.vy = DOUBLE_JUMP_V;
      s.jumpsUsed = 2;
    }
  }, []);

  useKeys(
    (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'arrowup' || k === 'w') {
        e.preventDefault();
        if (!e.repeat) jump();
      }
    },
    phase === 'playing',
  );

  useRafLoop(
    (dt) => {
      const s = g.current;
      if (endedRef.current) return;
      s.elapsed += dt;
      s.timeLeft = Math.max(0, DURATION - s.elapsed);
      s.speed = Math.min(60, 34 + s.elapsed * 0.4);
      s.scroll += s.speed * dt;
      if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);

      // Player physics (height above ground in % of stage height).
      if (!s.grounded) {
        s.vy += GRAVITY * dt;
        s.playerH -= s.vy * dt; // vy is negative while rising (units: % of stage height per second)
        if (s.playerH <= 0) {
          s.playerH = 0;
          s.vy = 0;
          s.grounded = true;
          s.jumpsUsed = 0;
        }
      }

      // Obstacles.
      s.spawnIn -= dt;
      if (s.spawnIn <= 0) {
        const r = Math.random();
        const type = r < 0.45 ? 'cactus' : r < 0.75 ? 'rock' : 'tall';
        s.obstacles.push({
          id: s.nextId++,
          x: 104,
          w: type === 'tall' ? 5 : type === 'rock' ? 8 : 6,
          h: type === 'tall' ? 24 : type === 'rock' ? 11 : 16,
          type,
          scored: false,
        });
        s.spawnIn = Math.max(0.7, 1.45 - s.elapsed * 0.011) * (0.85 + Math.random() * 0.35);
      }
      for (const o of s.obstacles) {
        o.x -= s.speed * dt;
        const overlapX = o.x < PLAYER_X + 4.2 && o.x + o.w > PLAYER_X - 4.2;
        const visualH = o.h * 0.55; // must match the rendered obstacle height below
        if (overlapX && s.playerH < visualH - 1.5 && !o.scored) {
          if (s.invuln <= 0) {
            s.hits += 1;
            s.invuln = 1.4;
            o.scored = true;
            s.floats.push({ id: s.nextId++, text: 'Ouch!', x: PLAYER_X + 4, y: GROUND + s.playerH + 18, color: '#FF8FB8', born: s.elapsed });
          }
        }
        if (!o.scored && o.x + o.w < PLAYER_X - 4.2) {
          o.scored = true;
          s.cleared += 1;
          s.floats.push({ id: s.nextId++, text: '+5', x: PLAYER_X + 6, y: GROUND + 26, color: '#6FE7C8', born: s.elapsed });
        }
      }
      s.obstacles = s.obstacles.filter((o) => o.x + o.w > -4);
      s.floats = s.floats.filter((f) => s.elapsed - f.born < 0.85).slice(-6);

      const live = Math.floor(s.elapsed * 3) + s.cleared * 5;
      s.score = live;
      if (live !== lastPushed.current) {
        lastPushed.current = live;
        push(live);
      }

      if (s.hits >= 3 || s.timeLeft <= 0) {
        endRun();
        return;
      }
      sync();
    },
    phase === 'playing',
  );

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    jump();
  };

  const pu = 1 - view.invuln / 1.4;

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
            <span className="gm-hud-pill" aria-label={`${3 - view.hits} hearts left`}>
              {[0, 1, 2].map((i) => (
                <Heart key={i} size={14} fill={i < 3 - view.hits ? '#FF6B7A' : 'transparent'} color={i < 3 - view.hits ? '#FF6B7A' : 'rgba(255,255,255,0.3)'} />
              ))}
              <span style={{ marginLeft: 2 }}>{view.cleared} cleared</span>
            </span>
          }
        />
      )}
      <div className="gm-stage" style={stageBg(pal)} onPointerDown={onPointerDown} role="application" aria-label="Jump over obstacles. Press Space or tap to jump, twice for a double jump.">
        {/* Moon & hills */}
        <div style={{ position: 'absolute', right: '12%', top: '10%', width: 54, height: 54, borderRadius: 999, background: 'radial-gradient(circle at 36% 34%, #fff7d6, #ffd166 60%, #e8a93a)', boxShadow: '0 0 34px rgba(255,209,102,0.55)', zIndex: 0 }} />
        <div style={{ position: 'absolute', left: '-8%', bottom: `${GROUND - 2}%`, width: '56%', height: '30%', borderRadius: '50% 50% 0 0', background: 'rgba(139,108,255,0.22)', zIndex: 0 }} />
        <div style={{ position: 'absolute', right: '-10%', bottom: `${GROUND - 2}%`, width: '62%', height: '36%', borderRadius: '50% 50% 0 0', background: 'rgba(127,216,255,0.14)', zIndex: 0 }} />
        {/* Stars */}
        {[8, 26, 44, 63, 80, 93].map((x, i) => (
          <span key={i} aria-hidden style={{ position: 'absolute', left: `${x}%`, top: `${12 + ((i * 13) % 34)}%`, width: 3, height: 3, borderRadius: 999, background: 'rgba(255,255,255,0.7)', boxShadow: '0 0 6px rgba(255,255,255,0.8)' }} />
        ))}

        {/* Ground */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: `${GROUND}%`,
            background: `repeating-linear-gradient(90deg, rgba(0,0,0,0.16) 0 2px, transparent 2px 46px), linear-gradient(180deg, #6b4bc9 0%, #43318f 30%, #2a1f63 100%)`,
            backgroundPosition: `${-view.scroll * 2}px 0, 0 0`,
            borderTop: '3px solid rgba(201,184,255,0.55)',
            zIndex: 2,
          }}
        >
          <div style={{ position: 'absolute', left: 0, right: 0, top: 6, height: 2, background: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.28) 0 14px, transparent 14px 44px)', backgroundPosition: `${-view.scroll * 2}px 0` }} />
        </div>

        {/* Obstacles */}
        {view.obstacles.map((o) => (
          <div key={o.id} style={{ position: 'absolute', left: `${o.x}%`, bottom: `${GROUND}%`, width: `${o.w}%`, height: `${o.h * 0.55}%`, zIndex: 3 }}>
            {o.type === 'rock' ? (
              <div style={{ position: 'absolute', inset: 0, borderRadius: '46% 54% 12% 12% / 60% 58% 10% 10%', background: 'linear-gradient(160deg, #b9b3d6, #6b6396 55%, #4a4370)', border: '3px solid rgba(20,12,48,0.8)', boxShadow: 'inset 6px 5px 0 rgba(255,255,255,0.22)' }} />
            ) : (
              <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                <div style={{ position: 'absolute', left: '32%', bottom: 0, width: '36%', height: '100%', borderRadius: '12px 12px 4px 4px', background: 'linear-gradient(180deg, #6fe7a8, #2f9a6a 60%, #1f6e4c)', border: '3px solid rgba(16,40,30,0.85)' }} />
                <div style={{ position: 'absolute', left: '8%', bottom: 0, width: '24%', height: '52%', borderRadius: '10px 10px 4px 4px', background: 'linear-gradient(180deg, #6fe7a8, #2f9a6a 60%, #1f6e4c)', border: '3px solid rgba(16,40,30,0.85)' }} />
                {o.type === 'tall' && <div style={{ position: 'absolute', right: '10%', bottom: '38%', width: '18%', height: '26%', borderRadius: 999, background: '#FF8FB8', border: '2px solid rgba(20,12,48,0.8)' }} />}
                <div style={{ position: 'absolute', left: '42%', top: '18%', width: '4px', height: '10%', borderRadius: 4, background: 'rgba(16,40,30,0.5)' }} />
              </div>
            )}
          </div>
        ))}

        {/* Player pet */}
        <div
          style={{
            position: 'absolute',
            left: `${PLAYER_X}%`,
            bottom: `${GROUND + view.playerH}%`,
            transform: 'translate(-50%, 12%)',
            zIndex: 4,
            opacity: view.invuln > 0 ? 0.55 + 0.45 * Math.abs(Math.sin(view.invuln * 18)) : 1,
            filter: 'drop-shadow(0 10px 10px rgba(8,4,24,0.4))',
          }}
        >
          <PetCanvas characterId={characterId} stage="child" animation={view.playerH > 0.5 ? 'play' : 'happy'} size={92} title={petName} />
        </div>

        {view.floats.map((f) => (
          <FloatingText key={f.id} text={f.text} x={f.x} y={f.y} color={f.color} />
        ))}
        {phase === 'playing' && <span className="gm-sr">{pu > 0 ? 'Invulnerable briefly' : ''}</span>}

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
                <span className="gm-key">Space</span>
                <span className="gm-key">↑ / W</span>
                <span className="gm-key">Click / Tap</span>
              </>
            }
          >
            <p style={{ fontSize: 12.5, margin: 0, color: 'rgba(255,255,255,0.8)' }}>
              Three hearts. +5 for every obstacle you clear and 3 points per second of running. Press again in the air for a double jump. Survive for 60 seconds for a +50 finish bonus.
            </p>
          </GameIntro>
        )}

        {phase === 'over' && (
          <GameOver
            meta={meta}
            score={clampScore(view.score, scoreCap)}
            scoreCap={scoreCap}
            palette={pal}
            best={best}
            submitting={submitting}
            onRestart={begin}
            detail={`${view.cleared} obstacles cleared.`}
            note={view.hits >= 3 ? 'Three bumps ended the run early.' : 'You ran the full 60 seconds and earned the +50 finish bonus!'}
            label={view.hits >= 3 ? 'Out of hearts' : undefined}
          />
        )}
      </div>
    </div>
  );
}
