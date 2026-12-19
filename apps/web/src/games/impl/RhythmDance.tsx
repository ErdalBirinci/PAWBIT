import { useCallback, useRef, useState } from 'react';
import type { GameProps } from '../contract';
import { useApp } from '../../lib/store';
import { GameHud, GameIntro, GameOver, clampScore, stageBg, useBest, useGameFinish, useKeys, useRafLoop, type Palette5 } from '../shared';

const TRAVEL = 1.5; // seconds a note takes to fall to the hit line
const HIT_LINE = 82; // % from top where the hit line sits
const PERFECT_WINDOW = 0.065;
const GOOD_WINDOW = 0.14;
const KEYS = ['d', 'f', 'j', 'k'];
const LANE_LABELS = ['D', 'F', 'J', 'K'];

interface Note {
  id: number;
  lane: number;
  time: number;
  judged: boolean;
  result?: 'perfect' | 'good' | 'miss';
}

interface Judge {
  id: number;
  text: string;
  color: string;
  born: number;
}

function buildChart(): { notes: Note[]; endTime: number } {
  const notes: Note[] = [];
  let t = 1.5;
  let id = 1;
  let lastLane = -1;
  while (t < 40.5) {
    let lane = Math.floor(Math.random() * 4);
    if (lane === lastLane) lane = (lane + 1 + Math.floor(Math.random() * 3)) % 4;
    lastLane = lane;
    notes.push({ id: id++, lane, time: t, judged: false });
    t += Math.max(0.42, 0.84 - t * 0.008) * (0.9 + Math.random() * 0.2);
  }
  return { notes, endTime: notes[notes.length - 1].time + 1.3 };
}

interface GameState {
  elapsed: number;
  notes: Note[];
  endTime: number;
  score: number;
  combo: number;
  maxCombo: number;
  perfect: number;
  good: number;
  miss: number;
  judges: Judge[];
  lastJudge: Judge | null;
}

export default function RhythmDance({ meta, characterName, petName, palette, scoreCap, onScore, onFinish, submitting }: GameProps) {
  const pal = palette as Palette5;
  const { t } = useApp();
  const laneColors = [pal.accent, pal.extra, '#FF8FB8', '#6FE7C8'];
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [view, setView] = useState({ elapsed: 0, timeLeft: 0, total: 1, score: 0, combo: 0, notes: [] as Note[], judge: null as Judge | null, downLane: -1 });
  const [best, updateBest] = useBest(meta.id);
  const { push, finish, reset } = useGameFinish(onFinish, onScore, scoreCap);
  const endedRef = useRef(false);
  const lastPush = useRef(-1);
  const downTimer = useRef<number | null>(null);
  const g = useRef<GameState>({ elapsed: 0, notes: [], endTime: 1, score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, judges: [], lastJudge: null });

  const begin = useCallback(() => {
    const chart = buildChart();
    g.current = { elapsed: 0, notes: chart.notes, endTime: chart.endTime, score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, judges: [], lastJudge: null };
    endedRef.current = false;
    lastPush.current = 0;
    reset();
    push(0);
    setView({ elapsed: 0, timeLeft: chart.endTime, total: chart.endTime, score: 0, combo: 0, notes: [], judge: null, downLane: -1 });
    setPhase('playing');
  }, [push, reset]);

  const endRun = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    const s = g.current;
    const final = finish(s.score);
    s.score = final;
    updateBest(final);
    setView((v) => ({ ...v, score: final, notes: [], judge: null, timeLeft: 0 }));
    setPhase('over');
  }, [finish, updateBest]);

  const hitLane = useCallback(
    (lane: number) => {
      if (endedRef.current) return;
      const s = g.current;
      // Brief visual press feedback for the lane pad.
      setView((v) => ({ ...v, downLane: lane }));
      if (downTimer.current !== null) window.clearTimeout(downTimer.current);
      downTimer.current = window.setTimeout(() => setView((v) => ({ ...v, downLane: -1 })), 110);

      // Pick the closest unjudged note in this lane inside the hit window.
      let candidate: Note | null = null;
      let bestDiff = Infinity;
      for (const n of s.notes) {
        if (n.judged || n.lane !== lane) continue;
        const diff = Math.abs(n.time - s.elapsed);
        if (diff <= GOOD_WINDOW && diff < bestDiff) {
          candidate = n;
          bestDiff = diff;
        }
      }
      if (!candidate) return;
      const diff = s.elapsed - candidate.time;
      candidate.judged = true;
      if (Math.abs(diff) <= PERFECT_WINDOW) {
        candidate.result = 'perfect';
        s.combo += 1;
        s.perfect += 1;
        s.maxCombo = Math.max(s.maxCombo, s.combo);
        const bonus = s.combo % 10 === 0 ? 2 : 0;
        s.score += 6 + bonus;
        s.lastJudge = { id: candidate.id, text: bonus ? t('game.rhythm.perfect8') : t('game.rhythm.perfect'), color: '#FFE066', born: s.elapsed };
      } else {
        candidate.result = 'good';
        s.combo += 1;
        s.good += 1;
        s.maxCombo = Math.max(s.maxCombo, s.combo);
        s.score += 4;
        s.lastJudge = { id: candidate.id, text: t('game.rhythm.good'), color: '#7FD8FF', born: s.elapsed };
      }
      s.judges.push(s.lastJudge);
      s.judges = s.judges.slice(-3);
      if (s.score !== lastPush.current) {
        lastPush.current = s.score;
        push(s.score);
      }
    },
    [push],
  );

  useKeys(
    (e) => {
      const k = e.key.toLowerCase();
      const lane = KEYS.indexOf(k);
      if (lane < 0) return;
      e.preventDefault();
      if (!e.repeat) hitLane(lane);
    },
    phase === 'playing',
  );

  useRafLoop(
    (dt) => {
      const s = g.current;
      if (endedRef.current) return;
      s.elapsed += dt;

      // Missed notes (passed the hit window).
      for (const n of s.notes) {
        if (!n.judged && s.elapsed > n.time + GOOD_WINDOW) {
          n.judged = true;
          n.result = 'miss';
          s.miss += 1;
          if (s.combo > 0) {
            s.lastJudge = { id: n.id, text: t('game.rhythm.miss'), color: '#FF8FB8', born: s.elapsed };
            s.judges.push(s.lastJudge);
            s.judges = s.judges.slice(-3);
          }
          s.combo = 0;
        }
      }
      s.judges = s.judges.filter((j) => s.elapsed - j.born < 0.65);

      const visible = s.notes.filter((n) => {
        if (n.judged) return false;
        const y = HIT_LINE * (1 - (n.time - s.elapsed) / TRAVEL);
        return y > -6 && y < HIT_LINE + 10;
      });

      if (s.elapsed >= s.endTime) {
        endRun();
        return;
      }
      const judge = s.lastJudge && s.elapsed - s.lastJudge.born < 0.6 ? s.lastJudge : null;
      setView((v) => ({ ...v, elapsed: s.elapsed, timeLeft: Math.max(0, s.endTime - s.elapsed), total: s.endTime, score: s.score, combo: s.combo, notes: visible, judge, downLane: v.downLane }));
    },
    phase === 'playing',
  );

  const noteY = (time: number) => HIT_LINE * (1 - (time - view.elapsed) / TRAVEL);

  return (
    <div>
      {phase !== 'ready' && (
        <GameHud
          timeLeft={view.timeLeft}
          totalTime={view.total}
          score={view.score}
          scoreCap={scoreCap}
          accent={pal.accent}
          extra={
            <span className="gm-hud-pill" aria-label={t('game.rhythm.comboAria')}>
              {t('game.combo', { combo: view.combo >= 2 ? view.combo : 0 })}
            </span>
          }
        />
      )}
      <div className="gm-stage" style={stageBg(pal)}>
        {/* Playfield above the lane pads */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 72, zIndex: 1 }}>
          {/* Lanes */}
          <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
            {[0, 1, 2, 3].map((lane) => (
              <div key={lane} style={{ flex: 1, position: 'relative', background: lane % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.06)', borderRight: lane < 3 ? '1px solid rgba(255,255,255,0.1)' : 'none' }}>
                <div style={{ position: 'absolute', left: '50%', bottom: 0, width: 3, height: '100%', transform: 'translateX(-50%)', background: `linear-gradient(180deg, transparent, ${laneColors[lane]}44)` }} />
              </div>
            ))}
          </div>
          {/* Hit line */}
          <div style={{ position: 'absolute', left: 10, right: 10, top: `${HIT_LINE}%`, height: 4, marginTop: -2, borderRadius: 4, background: `linear-gradient(90deg, ${laneColors[0]}, ${laneColors[1]}, ${laneColors[2]}, ${laneColors[3]})`, boxShadow: '0 0 16px rgba(255,255,255,0.4)', zIndex: 2, opacity: 0.92 }} />

          {/* Notes */}
          {phase === 'playing' &&
            view.notes.map((n) => {
              const y = noteY(n.time);
              return (
                <div
                  key={n.id}
                  aria-hidden
                  style={{
                    position: 'absolute',
                    left: `${n.lane * 25 + 12.5}%`,
                    top: `${y}%`,
                    width: 'min(16%, 84px)',
                    height: 24,
                    transform: 'translate(-50%, -50%)',
                    borderRadius: 10,
                    background: `linear-gradient(180deg, ${laneColors[n.lane]}, ${laneColors[n.lane]}bb)`,
                    border: '2px solid rgba(255,255,255,0.75)',
                    boxShadow: `0 0 16px ${laneColors[n.lane]}88, inset 0 3px 0 rgba(255,255,255,0.45)`,
                    zIndex: 3,
                  }}
                >
                  <span style={{ position: 'absolute', left: '18%', top: '22%', width: '22%', height: '22%', borderRadius: 999, background: 'rgba(255,255,255,0.8)' }} />
                </div>
              );
            })}

          {/* Judgement */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: '28%', textAlign: 'center', zIndex: 5, pointerEvents: 'none' }}>
            {view.judge && (
              <span
                                  key={view.judge.id}
                className="gm-pop"
                style={{ display: 'inline-block', fontFamily: "'Fredoka', sans-serif", fontWeight: 700, fontSize: 26, color: view.judge.color, textShadow: '0 3px 0 rgba(10,6,30,0.5)' }}
              >
                {view.judge.text}
              </span>
            )}
          </div>
        </div>

        {/* Lane pads */}
        <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, height: 56, display: 'flex', gap: 8, zIndex: 6 }}>
          {[0, 1, 2, 3].map((lane) => (
            <button
              key={lane}
              type="button"
              className={`gm-lane-pad ${view.downLane === lane ? 'gm-down' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                hitLane(lane);
              }}
              onClick={(e) => {
                // Keyboard activation (Enter/Space on the focused pad) fires click with detail 0.
                if (e.detail === 0) hitLane(lane);
              }}
              disabled={phase !== 'playing'}
              aria-label={t('game.rhythm.laneAria', { lane: LANE_LABELS[lane] })}
              style={{ borderColor: `${laneColors[lane]}88`, color: '#fff', textShadow: '0 2px 0 rgba(10,6,30,0.5)', height: '100%' }}
            >
              <span style={{ display: 'block', width: 26, height: 6, borderRadius: 999, background: laneColors[lane], margin: '0 auto 5px' }} />
              {LANE_LABELS[lane]}
            </button>
          ))}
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
                <span className="gm-key">D</span>
                <span className="gm-key">F</span>
                <span className="gm-key">J</span>
                <span className="gm-key">K</span>
                <span className="gm-key">{t('game.key.orTapPads')}</span>
              </>
            }
          >
            <p style={{ fontSize: 12.5, margin: 0, color: 'rgba(255,255,255,0.8)' }}>
              {t('game.rhythm.intro')}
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
            detail={t('game.rhythm.detail', { combo: g.current.maxCombo, perfect: g.current.perfect, good: g.current.good, miss: g.current.miss })}
            note={g.current.perfect >= 30 ? t('game.rhythm.noteGreat') : t('game.rhythm.noteTry')}
          />
        )}
      </div>
    </div>
  );
}
