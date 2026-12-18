import { DAY, HOUR, MINUTE, SECOND } from './common';

const UNIT_MS: Record<string, number> = {
  s: SECOND,
  m: MINUTE,
  h: HOUR,
  d: DAY,
  w: 7 * DAY
};

/**
 * Parses "30s", "10m", "6h", "2d", "1w" and combinations like "1h30m".
 * Returns milliseconds, or null when the text is not a valid duration.
 */
export function parseDuration(input: string): number | null {
  const text = input.trim().toLowerCase();
  if (!/^(\d+[smhdw])+$/.test(text)) return null;

  let total = 0;
  for (const match of text.matchAll(/(\d+)([smhdw])/g)) {
    total += Number(match[1]) * UNIT_MS[match[2]];
  }
  return total > 0 && Number.isSafeInteger(total) ? total : null;
}

const FORMAT_UNITS = [
  { name: 'year', ms: 365 * DAY },
  { name: 'month', ms: 30 * DAY },
  { name: 'week', ms: 7 * DAY },
  { name: 'day', ms: DAY },
  { name: 'hour', ms: HOUR },
  { name: 'minute', ms: MINUTE },
  { name: 'second', ms: SECOND }
];

/** "2 days 3 hours" - the two largest units that apply. */
export function formatDuration(ms: number): string {
  let remaining = Math.max(0, Math.round(ms / SECOND) * SECOND);

  for (let i = 0; i < FORMAT_UNITS.length; i++) {
    const unit = FORMAT_UNITS[i];
    const value = Math.floor(remaining / unit.ms);
    if (value === 0) continue;

    let result = `${value} ${unit.name}${value === 1 ? '' : 's'}`;
    remaining %= unit.ms;

    const next = FORMAT_UNITS[i + 1];
    if (next) {
      const nextValue = Math.floor(remaining / next.ms);
      if (nextValue > 0) result += ` ${nextValue} ${next.name}${nextValue === 1 ? '' : 's'}`;
    }
    return result;
  }

  return 'less than a second';
}
