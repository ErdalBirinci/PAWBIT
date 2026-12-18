import { getCharacter } from './characters';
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
export function composeDiaryEntry(pet: PetState, dateKey: string, events: DiaryEvent[]): DiaryEntryDraft {
  const character = getCharacter(pet.characterId);
  const highlights = events.slice(0, 6).map((e) => e.text);
  const fed = events.filter((e) => e.kind === 'feed');
  const games = events.filter((e) => e.kind === 'game' || e.kind === 'game-end');
  const cares = events.filter((e) => ['bathe', 'brush', 'clean-room', 'pet', 'hug', 'comfort', 'water', 'medicine', 'train', 'play', 'sleep', 'wake'].includes(e.kind));
  const evolutions = events.filter((e) => e.kind === 'evolve');
  const social = events.filter((e) => e.kind === 'visit' || e.kind === 'gift' || e.kind === 'social');
  const mood = getMood(pet);

  const parts: string[] = [];
  if (events.length === 0) {
    return {
      dateKey,
      title: 'A Quiet Day',
      body: `${pet.name} had a peaceful, quiet day. No events were recorded, so ${pet.name} mostly rested. Come say hello tomorrow!`,
      highlights: [],
      mood,
    };
  }

  const opener =
    mood === 'ecstatic' || mood === 'happy'
      ? `Today was a lovely day!`
      : mood === 'sick'
        ? `Today was a gentle day — ${pet.name} was not feeling well.`
        : mood === 'sad' || mood === 'hungry'
          ? `Today was a little quiet, and ${pet.name} missed you.`
          : `Today was a calm day.`;

  if (fed.length > 0) {
    const names = fed.map((f) => f.text.replace(/^Ate /, '').replace(/^You fed .*? a |^You fed .*? an /, ''));
    parts.push(`I ate ${unique(fed.map((f) => f.text))}.`);
    void names;
  }
  if (games.length > 0) {
    parts.push(`We played ${unique(games.map((g) => g.text)).slice(0, 2).join(' and ')}.`);
  }
  if (cares.length > 0) {
    parts.push(`You took good care of me — ${unique(cares.map((c) => c.text)).slice(0, 3).join(', ')}.`);
  }
  if (social.length > 0) {
    parts.push(`I also had some social time: ${unique(social.map((s) => s.text)).slice(0, 2).join('; ')}.`);
  }
  if (evolutions.length > 0) {
    parts.push(`And the most exciting part: ${evolutions.map((e) => e.text).join(' ')}`);
  }
  if (pet.perfectDays > 0 && pet.lastPerfectDayKey === dateKey) {
    parts.push(`It was a perfect care day — every need was met!`);
  }
  if (parts.length === 0) parts.push(`We spent some time together.`);

  const title = evolutions.length > 0 ? 'A Day to Remember' : mood === 'happy' || mood === 'ecstatic' ? 'A Wonderful Day' : mood === 'sick' ? 'A Gentle Day' : 'A Day Together';
  const signature = `— ${pet.name} the ${character.species}`;
  return {
    dateKey,
    title,
    body: `${opener} ${parts.join(' ')}\n\n${signature}`,
    highlights: highlights.length > 0 ? highlights : ['Spent time together'],
    mood,
  };
}

function unique(items: string[]): string[] {
  return Array.from(new Set(items));
}
