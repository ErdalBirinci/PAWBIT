import { lazy, type LazyExoticComponent } from 'react';
import type { GameComponent } from './contract';
import './games.css';

/** Lazy-loaded playable game registry, keyed by engine mini-game id. */
export const GAME_COMPONENTS: Record<string, LazyExoticComponent<GameComponent>> = {
  'catch-ball': lazy(() => import('./impl/CatchBall')),
  'memory-match': lazy(() => import('./impl/MemoryMatch')),
  'whack-a-mole': lazy(() => import('./impl/WhackAMole')),
  'fruit-catcher': lazy(() => import('./impl/FruitCatcher')),
  'bubble-pop': lazy(() => import('./impl/BubblePop')),
  'jump-challenge': lazy(() => import('./impl/JumpChallenge')),
  'pet-racing': lazy(() => import('./impl/PetRacing')),
  'treasure-hunt': lazy(() => import('./impl/TreasureHunt')),
  'puzzle-quest': lazy(() => import('./impl/PuzzleQuest')),
  'rhythm-dance': lazy(() => import('./impl/RhythmDance')),
};

export type { GameComponent, GameProps } from './contract';
