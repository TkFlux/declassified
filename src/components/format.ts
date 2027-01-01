export function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Date unknown';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'America/Chicago',
    });
  } catch {
    return iso;
  }
}

/** "Dec 24" style label for a YYYY-MM-DD day, with year when it is not the current year. */
export function formatDay(day: string, withYear = false): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
}

export function formatRange(from: string | null, to: string | null): string {
  if (!from && !to) return 'Date unknown';
  const a = formatDate(from || to);
  const b = formatDate(to || from);
  return a === b ? a : `${a} to ${b}`;
}
