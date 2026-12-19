import { getEngineLocale, normalizeEngineLocale, type EngineLocale } from './locale';
import { CHARACTER_TEXT } from './locales/characters';
import { ITEM_TEXT, EVENT_TEXT } from './locales/itemsEvents';
import type { CharacterConfig, ShopItem } from './types';
import type { SeasonalEventDef } from './events';

function resolveLocale(locale?: string): EngineLocale {
  return locale ? normalizeEngineLocale(locale) : getEngineLocale();
}

/** Return a localized copy of a character. English or unknown entries return the original object unchanged. */
export function localizeCharacterData(character: CharacterConfig, locale?: string): CharacterConfig {
  const loc = resolveLocale(locale);
  if (loc === 'en') return character;
  const t = CHARACTER_TEXT[loc]?.[character.id];
  if (!t) return character;
  return {
    ...character,
    species: t.species,
    title: t.title,
    bio: t.bio,
    personality: [...t.personality],
    careStyle: t.careStyle,
    careTips: [...t.careTips],
    ability: { ...character.ability, name: t.ability.name, description: t.ability.description },
    dialogue: { ...t.dialogue, quirks: [...t.dialogue.quirks] },
    branches: character.branches.map((branch) => {
      const bt = t.branches[branch.id];
      return bt ? { ...branch, title: bt.title, description: bt.description } : branch;
    }),
    personalAchievement: {
      ...character.personalAchievement,
      name: t.personalAchievement.name,
      description: t.personalAchievement.description,
    },
  };
}

/** Return a localized copy of a shop item. */
export function localizeItemData(item: ShopItem, locale?: string): ShopItem {
  const loc = resolveLocale(locale);
  if (loc === 'en') return item;
  const t = ITEM_TEXT[loc]?.[item.id];
  if (!t) return item;
  return { ...item, name: t[0], description: t[1] };
}

/** Return a localized copy of a seasonal event (including its quest copy). */
export function localizeEventData(event: SeasonalEventDef, locale?: string): SeasonalEventDef {
  const loc = resolveLocale(locale);
  if (loc === 'en') return event;
  const t = EVENT_TEXT[loc]?.[event.id];
  if (!t) return event;
  return {
    ...event,
    name: t[0],
    tagline: t[1],
    description: t[2],
    quest: { ...event.quest, name: t[3], description: t[4] },
  };
}
