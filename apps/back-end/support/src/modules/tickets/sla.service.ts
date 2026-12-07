import type { Settings } from '@hex-support/contracts';

const formatters = new Map<string, Intl.DateTimeFormat>();

function localParts(date: Date, timezone: string) {
  let formatter = formatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      hourCycle: 'h23',
      minute: '2-digit',
    });
    if (formatters.size > 50) {
      formatters.clear();
    }
    formatters.set(timezone, formatter);
  }
  const values = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(
      values.weekday,
    ),
    hour: Number(values.hour),
    minute: Number(values.minute),
  };
}

export function businessDeadline(
  start: Date,
  minutes: number,
  settings: Settings,
): Date {
  let remaining = minutes;
  const cursor = new Date(Math.ceil(start.getTime() / 60000) * 60000);
  for (let attempts = 0; remaining > 0 && attempts < 5256000; attempts++) {
    const local = localParts(cursor, settings.timezone);
    const active =
      settings.workdays.includes(local.day) &&
      local.hour >= settings.startHour &&
      local.hour < settings.endHour &&
      !settings.holidays.includes(local.date);
    const step = active
      ? Math.min(remaining, 60 - local.minute)
      : 60 - local.minute;
    if (active) {
      remaining -= step;
    }
    cursor.setTime(cursor.getTime() + step * 60000);
  }
  if (remaining > 0) {
    throw new Error('SLA calendar has no reachable deadline');
  }
  return cursor;
}

export function businessMinutesBetween(
  start: Date,
  end: Date,
  settings: Settings,
): number {
  const cursor = new Date(Math.ceil(start.getTime() / 60000) * 60000);
  let minutes = 0;
  while (cursor < end) {
    const local = localParts(cursor, settings.timezone);
    const step = Math.min(
      60 - local.minute,
      Math.ceil((end.getTime() - cursor.getTime()) / 60000),
    );
    if (
      settings.workdays.includes(local.day) &&
      local.hour >= settings.startHour &&
      local.hour < settings.endHour &&
      !settings.holidays.includes(local.date)
    ) {
      minutes += step;
    }
    cursor.setTime(cursor.getTime() + step * 60000);
  }
  return minutes;
}
