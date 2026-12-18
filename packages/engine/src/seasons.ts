// Calendar season used by rooms, seasonal frames and the extension UI.
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

export function seasonForDate(date: Date = new Date()): Season {
  const month = date.getMonth();
  if (month === 11 || month <= 1) return 'winter';
  if (month <= 4) return 'spring';
  if (month <= 7) return 'summer';
  return 'autumn';
}
