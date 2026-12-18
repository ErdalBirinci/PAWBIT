import type { ComponentType } from 'react';
import type { GameMeta } from '@pawbit/engine';

/**
 * Contract between the PAWBIT arcade shell and every playable mini-game.
 *
 * Each game component owns its complete experience: its start screen with
 * instructions, active gameplay, difficulty progression, score display and
 * its own game-over state. When a run ends the component must call
 * `onFinish(finalScore)` exactly once with an integer score in
 * [0, meta.scoreCap]. The shell then submits the score to the server, which
 * is the single authority for rewards.
 */
export interface GameProps {
  /** Server catalogue metadata for this game (name, instructions, controls, scoreCap...). */
  meta: GameMeta;
  /** Character that is playing (bonuses are applied server-side by the engine). */
  characterId: string;
  /** Character display name, e.g. "Fixo". */
  characterName: string;
  /** The pet's chosen name, e.g. "Foxy". */
  petName: string;
  /** Character palette so games can tint themselves to the player. */
  palette: { body: string; shade: string; light: string; accent: string; extra: string };
  /** Integer score ceiling. Final scores above this are clamped or rejected. */
  scoreCap: number;
  /** Live score for the arcade shell HUD. Call whenever score changes. */
  onScore: (score: number) => void;
  /** Call exactly once when the run is over. */
  onFinish: (score: number) => void;
  /** True while the shell is submitting the completed run to the server. */
  submitting?: boolean;
  /** Respect prefers-reduced-motion (reduce shake/flashing where practical). */
  reducedMotion?: boolean;
}

export type GameComponent = ComponentType<GameProps>;
