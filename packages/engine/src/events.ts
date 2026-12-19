import { localizedArray } from './locale';
import { localizeEventData } from './localizeCharacters';

export interface SeasonalEventDef {
  id: string;
  name: string;
  tagline: string;
  description: string;
  /** Inclusive month/day window in local time. Wraps the year if end < start. */
  start: { month: number; day: number };
  end: { month: number; day: number };
  accent: string;
  accent2: string;
  emojiFreeIcon: string;
  foodIds: string[];
  itemIds: string[];
  quest: { name: string; description: string; coins: number; gems: number; xp: number };
}

const RAW_SEASONAL_EVENTS: SeasonalEventDef[] = [
  {
    id: 'winter-wonderland',
    name: 'Winter Wonderland',
    tagline: 'Snowy treats, cozy knits and frosty friends.',
    description: 'The world turns soft and white. Collect frost berries and frost cookies, dress up in a snow beanie and decorate with a winter wall.',
    start: { month: 12, day: 1 },
    end: { month: 2, day: 28 },
    accent: '#BDEBFF',
    accent2: '#6FA8FF',
    emojiFreeIcon: 'snow',
    foodIds: ['frost-cookie', 'frost-berry'],
    itemIds: ['wall-winter', 'snow-beanie'],
    quest: { name: 'Snowy Snack', description: 'Feed a winter treat to your pet.', coins: 30, gems: 1, xp: 20 },
  },
  {
    id: 'holiday-cheer',
    name: 'Holiday Cheer',
    tagline: 'Warm lights, shared dumplings and tiny trees.',
    description: 'A festive season of giving. Enjoy festival dumplings, a holiday wall, a snow-dusted tree and a classic Santa hat.',
    start: { month: 12, day: 10 },
    end: { month: 12, day: 27 },
    accent: '#E8504A',
    accent2: '#3F8A55',
    emojiFreeIcon: 'gift',
    foodIds: ['festival-dumpling'],
    itemIds: ['wall-holiday', 'winter-tree', 'santa-hat'],
    quest: { name: 'Season of Sharing', description: 'Send a gift to a friend or feed a festival dumpling.', coins: 40, gems: 1, xp: 25 },
  },
  {
    id: 'valentines',
    name: 'Valentine\'s Event',
    tagline: 'A little extra love in the air.',
    description: 'Celebrate kindness and friendship with heart cookies and warm moments.',
    start: { month: 2, day: 7 },
    end: { month: 2, day: 15 },
    accent: '#FF8FB3',
    accent2: '#FFB3C7',
    emojiFreeIcon: 'heart',
    foodIds: ['heart-cookie'],
    itemIds: [],
    quest: { name: 'Share the Love', description: 'Pet or hug your pet 3 times.', coins: 30, gems: 1, xp: 20 },
  },
  {
    id: 'spring-festival',
    name: 'Spring Festival',
    tagline: 'Blossoms, fresh greens and new beginnings.',
    description: 'Flowers bloom everywhere. Fresh foods are in season and rooms feel bright.',
    start: { month: 3, day: 1 },
    end: { month: 5, day: 31 },
    accent: '#FFB3D1',
    accent2: '#8ED081',
    emojiFreeIcon: 'flower',
    foodIds: ['berries', 'peach'],
    itemIds: [],
    quest: { name: 'Fresh Start', description: 'Give your pet water and a fruit.', coins: 25, gems: 1, xp: 18 },
  },
  {
    id: 'summer-adventure',
    name: 'Summer Adventure',
    tagline: 'Sunny days and splashy games.',
    description: 'Long days invite outdoor play. Watermelon and fruit are extra refreshing.',
    start: { month: 6, day: 1 },
    end: { month: 8, day: 31 },
    accent: '#FFD166',
    accent2: '#7FD8FF',
    emojiFreeIcon: 'sun',
    foodIds: ['watermelon', 'mango'],
    itemIds: [],
    quest: { name: 'Sunny Play', description: 'Play any action mini-game.', coins: 30, gems: 1, xp: 20 },
  },
  {
    id: 'halloween-night',
    name: 'Halloween Night',
    tagline: 'Friendly ghosts and glowing pumpkins.',
    description: 'A cozy-spooky season with a friendly pumpkin lantern, a twilight wall and spooky berry tarts.',
    start: { month: 10, day: 1 },
    end: { month: 10, day: 31 },
    accent: '#FF9B3D',
    accent2: '#9B7BD4',
    emojiFreeIcon: 'moon',
    foodIds: ['spooky-tart'],
    itemIds: ['wall-spooky', 'pumpkin-lantern'],
    quest: { name: 'Trick or Treat', description: 'Feed a spooky treat to your pet.', coins: 35, gems: 1, xp: 22 },
  },
];

const RAW_EVENT_MAP: Record<string, SeasonalEventDef> = Object.fromEntries(RAW_SEASONAL_EVENTS.map((e) => [e.id, e]));

/** Localize a seasonal event by object or id. Uses the active engine locale when omitted. */
export function localizeEvent(eventOrId: SeasonalEventDef | string, locale?: string): SeasonalEventDef {
  const raw = typeof eventOrId === 'string' ? RAW_EVENT_MAP[eventOrId] : eventOrId;
  if (!raw) throw new Error(`Unknown event: ${eventOrId}`);
  return localizeEventData(raw, locale);
}

export const SEASONAL_EVENTS: SeasonalEventDef[] = localizedArray(RAW_SEASONAL_EVENTS, (event) => localizeEventData(event));

function monthDay(date: Date): number {
  return (date.getMonth() + 1) * 100 + date.getDate();
}

/** A date string such as 2026-12-17 (local calendar date). */
export function dateKeyToMonthDay(dateKey: string): number {
  const parts = dateKey.split('-').map(Number);
  return (parts[1] || 1) * 100 + (parts[2] || 1);
}

export function isEventActive(event: SeasonalEventDef, dateKey: string): boolean {
  const cur = dateKeyToMonthDay(dateKey);
  const start = event.start.month * 100 + event.start.day;
  const end = event.end.month * 100 + event.end.day;
  if (start <= end) return cur >= start && cur <= end;
  return cur >= start || cur <= end;
}

export function getActiveEvents(dateKey: string): SeasonalEventDef[] {
  return SEASONAL_EVENTS.filter((e) => isEventActive(e, dateKey));
}

export function getActiveEventIds(dateKey: string): string[] {
  return getActiveEvents(dateKey).map((e) => e.id);
}

export function isItemAvailable(item: { event?: string }, dateKey: string): boolean {
  if (!item.event) return true;
  const ev = SEASONAL_EVENTS.find((e) => e.id === item.event);
  return ev ? isEventActive(ev, dateKey) : false;
}
