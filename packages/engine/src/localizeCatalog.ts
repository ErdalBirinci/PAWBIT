import { getEngineLocale, normalizeEngineLocale } from './locale';
import type { FoodItem, GameMeta } from './types';
import type { AchievementDef, DailyQuestDef } from './quests';
import { FOOD_TEXT, GAME_TEXT, QUEST_TEXT, ACHIEVEMENT_TEXT } from './locales/catalog';
import { FOOD_RAW_MAP } from './foods';
import { GAME_RAW_MAP } from './games';
import { ACHIEVEMENTS_RAW, DAILY_QUESTS_RAW } from './quests';

function resolveLocale(locale?: string | null): ReturnType<typeof getEngineLocale> {
  return locale ? normalizeEngineLocale(locale) : getEngineLocale();
}

function translateFood(food: FoodItem, locale: string | null | undefined): FoodItem {
  const loc = resolveLocale(locale);
  if (loc === 'en') return food;
  const text = FOOD_TEXT[food.id]?.[loc];
  return text ? { ...food, name: text.name, description: text.description } : food;
}

function translateGame(game: GameMeta, locale: string | null | undefined): GameMeta {
  const loc = resolveLocale(locale);
  if (loc === 'en') return game;
  const text = GAME_TEXT[game.id]?.[loc];
  return text
    ? { ...game, name: text.name, tagline: text.tagline, instructions: text.instructions, controls: text.controls }
    : game;
}

function translateQuest(quest: DailyQuestDef, locale: string | null | undefined): DailyQuestDef {
  const loc = resolveLocale(locale);
  if (loc === 'en') return quest;
  const text = QUEST_TEXT[quest.id]?.[loc];
  return text ? { ...quest, name: text.name, description: text.description } : quest;
}

function translateAchievement(achievement: AchievementDef, locale: string | null | undefined): AchievementDef {
  const loc = resolveLocale(locale);
  if (loc === 'en') return achievement;
  const text = ACHIEVEMENT_TEXT[achievement.id]?.[loc];
  return text ? { ...achievement, name: text.name, description: text.description } : achievement;
}

export function localizeFood(food: FoodItem, locale?: string | null): FoodItem;
export function localizeFood(id: string, locale?: string | null): FoodItem | undefined;
export function localizeFood(foodOrId: FoodItem | string, locale?: string | null): FoodItem | undefined {
  const raw = typeof foodOrId === 'string' ? FOOD_RAW_MAP[foodOrId] : foodOrId;
  return raw ? translateFood(raw, locale) : undefined;
}

export function localizeGame(game: GameMeta, locale?: string | null): GameMeta;
export function localizeGame(id: string, locale?: string | null): GameMeta | undefined;
export function localizeGame(gameOrId: GameMeta | string, locale?: string | null): GameMeta | undefined {
  const raw = typeof gameOrId === 'string' ? GAME_RAW_MAP[gameOrId] : gameOrId;
  return raw ? translateGame(raw, locale) : undefined;
}

export function localizeQuest(quest: DailyQuestDef, locale?: string | null): DailyQuestDef;
export function localizeQuest(id: string, locale?: string | null): DailyQuestDef | undefined;
export function localizeQuest(questOrId: DailyQuestDef | string, locale?: string | null): DailyQuestDef | undefined {
  const raw = typeof questOrId === 'string' ? DAILY_QUESTS_RAW.find((q) => q.id === questOrId) : questOrId;
  return raw ? translateQuest(raw, locale) : undefined;
}

export function localizeAchievement(achievement: AchievementDef, locale?: string | null): AchievementDef;
export function localizeAchievement(id: string, locale?: string | null): AchievementDef | undefined;
export function localizeAchievement(
  achievementOrId: AchievementDef | string,
  locale?: string | null,
): AchievementDef | undefined {
  const raw =
    typeof achievementOrId === 'string' ? ACHIEVEMENTS_RAW.find((a) => a.id === achievementOrId) : achievementOrId;
  return raw ? translateAchievement(raw, locale) : undefined;
}
