// Localization helpers and dictionaries for dynamic engine text (persona replies,
// moderation, diary entries and stage labels). Functions themselves stay in ai.ts,
// diary.ts and progression.ts so existing imports keep working.
export {
  PERSONA_VOICES,
  PERSONA_INTENTS,
  DYNAMIC_TEXT,
  formatLocaleText,
  type PersonaIntent,
} from './locales/dynamic';
export { setEngineLocale, getEngineLocale, normalizeEngineLocale, ENGINE_LOCALES, type EngineLocale } from './locale';
export { localizeStage } from './progression';
