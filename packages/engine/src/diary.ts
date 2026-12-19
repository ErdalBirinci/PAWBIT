import { localizeCharacter } from './characters';
import { getEngineLocale, normalizeEngineLocale } from './locale';
import { formatLocaleText } from './locales/dynamic';
import { getMood } from './simulation';
import type { PetState } from './types';

export interface DiaryEvent {
  at: number;
  kind: string;
  text: string;
}

export interface DiaryEntryDraft {
  dateKey: string;
  title: string;
  body: string;
  highlights: string[];
  mood: string;
}

/**
 * Compose a diary entry strictly from events that were actually recorded today.
 * Never invents events. Used by the server when a day ends or when the user asks for today's entry.
 */
export function composeDiaryEntry(
  pet: PetState,
  dateKey: string,
  events: DiaryEvent[],
  localeInput?: string,
): DiaryEntryDraft {
  const locale = normalizeEngineLocale(localeInput ?? getEngineLocale());
  const tr = (key: string, vars?: Record<string, string | number>) => formatLocaleText(locale, key, vars);
  const character = localizeCharacter(pet.characterId, locale);
  const highlights = events.slice(0, 6).map((e) => e.text);
  const fed = events.filter((e) => e.kind === 'feed');
  const games = events.filter((e) => e.kind === 'game' || e.kind === 'game-end');
  const cares = events.filter((e) =>
    ['bathe', 'brush', 'clean-room', 'pet', 'hug', 'comfort', 'water', 'medicine', 'train', 'play', 'sleep', 'wake'].includes(e.kind),
  );
  const evolutions = events.filter((e) => e.kind === 'evolve');
  const social = events.filter((e) => e.kind === 'visit' || e.kind === 'gift' || e.kind === 'social');
  const mood = getMood(pet);

  const parts: string[] = [];
  if (events.length === 0) {
    return {
      dateKey,
      title: tr('diary.quiet.title'),
      body: tr('diary.quiet.body', { name: pet.name }),
      highlights: [],
      mood,
    };
  }

  const opener =
    mood === 'ecstatic' || mood === 'happy'
      ? tr('diary.opener.lovely')
      : mood === 'sick'
        ? tr('diary.opener.sick', { name: pet.name })
        : mood === 'sad' || mood === 'hungry'
          ? tr('diary.opener.quiet', { name: pet.name })
          : tr('diary.opener.calm');

  if (fed.length > 0) {
    parts.push(tr('diary.part.fed', { items: unique(fed.map((f) => f.text)).join(', ') }));
  }
  if (games.length > 0) {
    parts.push(tr('diary.part.games', { items: unique(games.map((g) => g.text)).slice(0, 2).join(tr('diary.join.and')) }));
  }
  if (cares.length > 0) {
    parts.push(tr('diary.part.cares', { items: unique(cares.map((c) => c.text)).slice(0, 3).join(', ') }));
  }
  if (social.length > 0) {
    parts.push(tr('diary.part.social', { items: unique(social.map((s) => s.text)).slice(0, 2).join(tr('diary.join.semicolon')) }));
  }
  if (evolutions.length > 0) {
    parts.push(tr('diary.part.evolutions', { items: evolutions.map((e) => e.text).join(' ') }));
  }
  if (pet.perfectDays > 0 && pet.lastPerfectDayKey === dateKey) {
    parts.push(tr('diary.part.perfect'));
  }
  if (parts.length === 0) parts.push(tr('diary.part.together'));

  const title =
    evolutions.length > 0
      ? tr('diary.title.remember')
      : mood === 'happy' || mood === 'ecstatic'
        ? tr('diary.title.wonderful')
        : mood === 'sick'
          ? tr('diary.title.gentle')
          : tr('diary.title.together');
  const signature = tr('diary.signature', { name: pet.name, species: character.species });
  return {
    dateKey,
    title,
    body: `${opener} ${parts.join(' ')}\n\n${signature}`,
    highlights: highlights.length > 0 ? highlights : [tr('diary.highlight.together')],
    mood,
  };
}

function unique(items: string[]): string[] {
  return Array.from(new Set(items));
}
