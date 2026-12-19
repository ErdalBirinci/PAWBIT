import { localizedArray } from './locale';
import { localizeAchievement, localizeQuest } from './localizeCatalog';

export interface DailyQuestDef {
  id: string;
  name: string;
  description: string;
  target: number;
  coins: number;
  xp: number;
  /** Event keys of care actions or special counters that advance this quest. */
  tracks: string[];
}

export const DAILY_QUESTS_RAW: DailyQuestDef[] = [
  { id: 'feed', name: 'Yummy Time', description: 'Feed your pet 2 times.', target: 2, coins: 20, xp: 15, tracks: ['feed'] },
  { id: 'water', name: 'Stay Refreshed', description: 'Give your pet water 2 times.', target: 2, coins: 12, xp: 10, tracks: ['water'] },
  { id: 'game', name: 'Arcade Break', description: 'Play 1 mini-game together.', target: 1, coins: 25, xp: 20, tracks: ['game'] },
  { id: 'clean', name: 'Fresh and Tidy', description: 'Bathe your pet or clean the room 1 time.', target: 1, coins: 18, xp: 12, tracks: ['bathe', 'clean-room'] },
  { id: 'affection', name: 'Warm Moments', description: 'Pet, hug or comfort your pet 2 times.', target: 2, coins: 12, xp: 10, tracks: ['pet', 'hug', 'comfort'] },
  { id: 'learn', name: 'Bright Spark', description: 'Train together or play Puzzle Quest 1 time.', target: 1, coins: 20, xp: 18, tracks: ['train', 'game:puzzle-quest'] },
  { id: 'social', name: 'Say Hello', description: 'Visit a friend\'s pet or send a gift 1 time.', target: 1, coins: 25, xp: 15, tracks: ['visit', 'gift'] },
];

export type AchievementCondition =
  | { type: 'adopt' }
  | { type: 'care_count'; action: string; count: number }
  | { type: 'game_count'; count: number }
  | { type: 'game_count_specific'; gameId: string; count: number }
  | { type: 'evolve' }
  | { type: 'stage'; stage: string }
  | { type: 'friendship'; value: number }
  | { type: 'care_score'; value: number }
  | { type: 'perfect_day' }
  | { type: 'distinct_games'; count: number }
  | { type: 'high_score'; value: number; games: number }
  | { type: 'item_count'; count: number }
  | { type: 'character_game'; characterId: string; gameId: string; count: number };

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  coins: number;
  gems: number;
  xp: number;
  scope: 'pet' | 'account';
  condition: AchievementCondition;
}

export const DAILY_QUESTS: DailyQuestDef[] = localizedArray(DAILY_QUESTS_RAW, (quest, locale) => localizeQuest(quest, locale));

export const ACHIEVEMENTS_RAW: AchievementDef[] = [
  { id: 'first-adoption', name: 'First Adoption', description: 'Welcome your first companion home.', icon: 'heart', coins: 30, gems: 0, xp: 20, scope: 'account', condition: { type: 'adopt' } },
  { id: 'first-feeding', name: 'First Feeding', description: 'Feed your pet for the first time.', icon: 'bowl', coins: 15, gems: 0, xp: 10, scope: 'pet', condition: { type: 'care_count', action: 'feed', count: 1 } },
  { id: 'first-game', name: 'First Game', description: 'Finish your first mini-game.', icon: 'game', coins: 20, gems: 0, xp: 15, scope: 'pet', condition: { type: 'game_count', count: 1 } },
  { id: 'first-evolution', name: 'First Evolution', description: 'Help your pet grow to a new stage.', icon: 'sparkle', coins: 40, gems: 1, xp: 25, scope: 'pet', condition: { type: 'evolve' } },
  { id: 'best-friends', name: 'Best Friends', description: 'Reach a friendship level of 80.', icon: 'friends', coins: 60, gems: 2, xp: 40, scope: 'pet', condition: { type: 'friendship', value: 80 } },
  { id: 'perfect-care-day', name: 'Perfect Care Day', description: 'Keep every need in a good place for a whole day.', icon: 'sun', coins: 50, gems: 1, xp: 30, scope: 'pet', condition: { type: 'perfect_day' } },
  { id: 'explorer', name: 'Explorer', description: 'Play 3 different mini-games.', icon: 'compass', coins: 35, gems: 0, xp: 25, scope: 'pet', condition: { type: 'distinct_games', count: 3 } },
  { id: 'collector', name: 'Collector', description: 'Own 12 different items in your inventory.', icon: 'box', coins: 50, gems: 1, xp: 25, scope: 'account', condition: { type: 'item_count', count: 12 } },
  { id: 'mini-game-champion', name: 'Mini-Game Champion', description: 'Score 200 or more in 3 different games.', icon: 'trophy', coins: 80, gems: 2, xp: 50, scope: 'pet', condition: { type: 'high_score', value: 200, games: 3 } },
  { id: 'legendary-companion', name: 'Legendary Companion', description: 'Raise a companion to the Legendary stage.', icon: 'crown', coins: 150, gems: 5, xp: 100, scope: 'pet', condition: { type: 'stage', stage: 'legendary' } },
];

export const ACHIEVEMENTS: AchievementDef[] = localizedArray(ACHIEVEMENTS_RAW, (achievement, locale) =>
  localizeAchievement(achievement, locale),
);

/** Character-specific achievements are generated from the twelve character definitions. */
export const ADMIN_ROLES = ['user', 'moderator', 'admin'] as const;
