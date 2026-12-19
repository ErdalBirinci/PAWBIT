import { useCallback, useRef, useState } from 'react';
import { Flag, Zap } from 'lucide-react';
import { PetCanvas } from '../../components/PetCanvas';
import { useApp } from '../../lib/store';
import type { GameProps } from '../contract';
import { GameHud, GameIntro, GameOver, clampScore, stageBg, useBest, useGameFinish, useKeys, useRafLoop, type Palette5 } from '../shared';

const RACE_DISTANCE = 300;
const TIME_LIMIT = 45;
const MAX_SPEED = 23;
const TAP_IMPULSE = 2.6;
const DRAG = 4.6;

interface Racer {
  key: string;
  name: string;
  characterId: string;
  progress: number;
  baseSpeed: number;
  phase: number;
  finished: boolean;
  place: number;
}

interface GameState {
  elapsed: number;
  playerProgress: number;
  playerSpeed: number;
  taps: number;
  racers: Racer[];
  finishOrder: string[];
  ended: boolean;
  score: number;
  placement: number;
}

const OPPONENTS: { key: string; name: string; characterId: string; baseSpeed: number }[] = [
  { key: 'pingu', name: 'Waddles the Penguin', characterId: 'pingu', baseSpeed: 12.9 },
  { key: 'nibbles', name: 'Hop the Rabbit', characterId: 'nibbles', baseSpeed: 14.0 },
  { key: 'bloop', name: 'Bubbles the Axolotl', characterId: 'bloop', baseSpeed: 14.9 },
];

const PLACE_POINTS = [230, 170, 120, 80];

export default function PetRacing({ meta, characterId, characterName, petName, palette, scoreCap, onScore, onFinish, submitting }: GameProps) {
  const pal = palette as Palette5;
  const { t } = useApp();
  const placeLabel = (n: number) => t(`game.racing.place${n >= 1 && n <= 4 ? n : 4}`);
  const oppName = (key: string, fallback: string) => {
    const k = `game.racing.opp.${key}`;
    const value = t(k);
    return value === k ? fallback : value;
  };
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [view, setView] = useState({ score: 0, timeLeft: TIME_LIMIT, playerProgress: 0, racers: [] as Racer[], placement: 0, elapsed: 0 });
  const [best, updateBest] = useBest(meta.id);
  const { push, finish, reset } = useGameFinish(onFinish, onScore, scoreCap);
  const endedRef = useRef(false);
  const lastPush = useRef(0);
  const g = useRef<GameState>({ elapsed: 0, playerProgress: 0, playerSpeed: 0, taps: 0, racers: [], finishOrder: [], ended: false, score: 0, placement: 0 });

  const sync = useCallback(() => {
    const s = g.current;
    setView({ score: s.score, timeLeft: Math.max(0, TIME_LIMIT - s.elapsed), playerProgress: s.playerProgress, racers: s.racers.map((r) => ({ ...r })), placement: s.placement, elapsed: s.elapsed });
  }, []);

  const begin = useCallback(() => {
    g.current = {
      elapsed: 0,
      playerProgress: 0,
      playerSpeed: 0,
      taps: 0,
      racers: OPPONENTS.map((o) => ({ ...o, progress: 0, phase: Math.random() * Math.PI * 2, finished: false, place: 0 })),
      finishOrder: [],
      ended: false,
      score: 0,
      placement: 0,
    };
    endedRef.current = false;
    lastPush.current = 0;
    reset();
    push(0);
    setPhase('playing');
    sync();
  }, [push, reset, sync]);

  const endRace = useCallback(
    (placed: number, finished: boolean) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const s = g.current;
      s.ended = true;
      s.placement = placed;
      const base = PLACE_POINTS[placed - 1] ?? 80;
      const speedBonus = finished ? Math.max(0, Math.round((26 - s.elapsed) * 8)) : 0;
      const final = clampScore(base + speedBonus, scoreCap);
      const saved = finish(final);
      s.score = saved;
      updateBest(saved);
      sync();
      setPhase('over');
    },
    [finish, scoreCap, sync, updateBest],
  );

  const tap = useCallback(() => {
    const s = g.current;
    if (endedRef.current || phase !== 'playing') return;
    s.taps += 1;
    s.playerSpeed = Math.min(MAX_SPEED, s.playerSpeed + TAP_IMPULSE);
  }, [phase]);

  useKeys(
    (e) => {
      const k = e.key.toLowerCase();
      if ([' ', 'arrowleft', 'arrowright', 'a', 'd', 'f'].includes(k)) {
        e.preventDefault();
        if (!e.repeat) tap();
      }
    },
    phase === 'playing',
  );

  useRafLoop(
    (dt) => {
      const s = g.current;
      if (endedRef.current) return;
      s.elapsed += dt;
      s.playerSpeed = Math.max(0, s.playerSpeed - DRAG * dt);
      s.playerProgress = Math.min(RACE_DISTANCE, s.playerProgress + s.playerSpeed * dt);

      for (const r of s.racers) {
        if (r.finished) continue;
        const speed = r.baseSpeed + Math.sin(s.elapsed * 0.9 + r.phase) * 0.9 + (r.baseSpeed > 14 ? Math.max(0, Math.sin(s.elapsed * 0.5 + r.phase) * 0.7) : 0);
        r.progress = Math.min(RACE_DISTANCE, r.progress + speed * dt);
        if (r.progress >= RACE_DISTANCE) {
          r.finished = true;
          if (!s.finishOrder.includes(r.key)) s.finishOrder.push(r.key);
        }
      }

      if (s.playerProgress >= RACE_DISTANCE) {
        if (!s.finishOrder.includes('player')) {
          s.finishOrder.push('player'); // any racer already in the list crossed the line earlier
        }
        const placed = s.finishOrder.indexOf('player') + 1;
        endRace(placed, true);
        return;
      }
      if (s.elapsed >= TIME_LIMIT) {
        const ahead = s.racers.filter((r) => r.progress > s.playerProgress).length;
        endRace(1 + ahead, false);
        return;
      }

      const live = Math.floor(s.playerProgress / 2);
      s.score = live;
      if (live !== lastPush.current) {
        lastPush.current = live;
        push(live);
      }
      sync();
    },
    phase === 'playing',
  );

  const placeNow = 1 + view.racers.filter((r) => r.progress > view.playerProgress).length;
  const lanes: { key: string; name: string; characterId: string; progress: number; isPlayer: boolean }[] = [
    ...view.racers.map((r) => ({ key: r.key, name: r.name, characterId: r.characterId, progress: r.progress, isPlayer: false })),
    { key: 'player', name: t('game.racing.playerName', { pet: petName, character: characterName }), characterId, progress: view.playerProgress, isPlayer: true },
  ];

  return (
    <div>
      {phase !== 'ready' && (
        <GameHud
          timeLeft={view.timeLeft}
          totalTime={TIME_LIMIT}
          score={view.score}
          scoreCap={scoreCap}
          accent={pal.accent}
          extra={
            <span className="gm-hud-pill" aria-label={t('game.racing.positionAria')}>
              <Flag size={13} color={pal.accent} /> {placeLabel(placeNow)} · {Math.round((view.playerProgress / RACE_DISTANCE) * 100)}%
            </span>
          }
        />
      )}
      <div className="gm-stage" style={{ ...stageBg(pal), padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }} role="application" aria-label={t('game.racing.stageAria')}>
        {/* Checkered finish line */}
        <div style={{ position: 'absolute', top: 0, bottom: 0, right: '8%', width: 14, zIndex: 1, background: 'repeating-conic-gradient(rgba(255,255,255,0.85) 0% 25%, rgba(20,12,48,0.8) 0% 50%) 0 0 / 14px 14px', opacity: 0.85, pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', top: 0, bottom: 0, right: '8%', width: 14, zIndex: 1, background: 'linear-gradient(180deg, transparent, rgba(255,209,102,0.35), transparent)', pointerEvents: 'none' }} />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6, minHeight: 0, position: 'relative', zIndex: 2 }}>
          {lanes.map((lane) => (
            <div
              key={lane.key}
              style={{
                flex: 1,
                position: 'relative',
                borderRadius: 14,
                background: lane.isPlayer ? `linear-gradient(90deg, ${pal.accent}33, rgba(255,255,255,0.06))` : 'rgba(255,255,255,0.045)',
                border: `1px solid ${lane.isPlayer ? pal.accent : 'rgba(255,255,255,0.1)'}`,
                overflow: 'hidden',
                minHeight: 0,
              }}
            >
              {/* lane dashes */}
              <div style={{ position: 'absolute', left: 0, right: '9%', top: '50%', height: 2, background: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.2) 0 14px, transparent 14px 34px)' }} />
              <span style={{ position: 'absolute', left: 10, top: 5, fontSize: 10.5, fontWeight: 800, color: lane.isPlayer ? '#fff' : 'rgba(255,255,255,0.72)', zIndex: 2, textShadow: '0 1px 2px rgba(0,0,0,0.5)', whiteSpace: 'nowrap', maxWidth: '34%', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {lane.isPlayer ? lane.name : oppName(lane.key, lane.name)}
              </span>
              <span style={{ position: 'absolute', right: '11%', top: 5, fontSize: 10, fontWeight: 800, color: 'rgba(255,255,255,0.62)', zIndex: 2 }}>
                {Math.round(lane.progress)}m
              </span>
              <div
                style={{
                  position: 'absolute',
                  left: `${4 + (lane.progress / RACE_DISTANCE) * 82}%`,
                  bottom: '-6%',
                  transform: 'translateX(-50%)',
                  zIndex: 3,
                  filter: 'drop-shadow(0 6px 6px rgba(0,0,0,0.35))',
                }}
              >
                <PetCanvas characterId={lane.characterId} stage="baby" animation={lane.isPlayer ? 'play' : 'idle'} size={62} particles={false} title={lane.isPlayer ? lane.name : oppName(lane.key, lane.name)} />
              </div>
            </div>
          ))}
        </div>

        {/* Tap zone */}
        {phase === 'playing' && (
          <button
            type="button"
            className="pw-btn gm-pulse"
            onPointerDown={(e) => {
              e.preventDefault();
              tap();
            }}
            onClick={(e) => {
              // Keyboard activation (Enter/Space on focused button) fires click with detail 0.
              if (e.detail === 0) tap();
            }}
            style={{ position: 'relative', zIndex: 4, background: `linear-gradient(120deg, ${pal.accent}, var(--primary-2, #ff8fb8))`, color: '#160f33', fontWeight: 800, height: 46, flexShrink: 0, touchAction: 'manipulation' }}
            aria-label={t('game.racing.runAria')}
          >
            <Zap size={18} /> {t('game.racing.runButton')}
          </button>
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
                <span className="gm-key">{t('game.key.tapRun')}</span>
                <span className="gm-key">{t('game.key.space')}</span>
                <span className="gm-key">← →</span>
              </>
            }
          >
            <p style={{ fontSize: 12.5, margin: 0, color: 'rgba(255,255,255,0.8)' }}>
              {t('game.racing.intro')}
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
            detail={t('game.racing.detail', { place: placeLabel(view.placement || 4), taps: g.current.taps })}
            note={view.placement === 1 ? t('game.racing.noteWin') : t('game.racing.noteLose')}
            label={view.timeLeft > 0 ? t('game.racing.labelFinished') : undefined}
          />
        )}
      </div>
    </div>
  );
}
