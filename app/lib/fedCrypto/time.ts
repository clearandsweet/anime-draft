/** New York time helpers. Every daily reading in the tracker is taken at 4pm Eastern. */

const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

const parts = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function etFields(ms: number) {
  const out: Record<string, number> = {};
  for (const part of parts.formatToParts(new Date(ms))) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return out as { year: number; month: number; day: number; hour: number; minute: number };
}

/** Minutes New York is ahead of UTC at this instant (-300 in winter, -240 in summer). */
export function etOffsetMinutes(ms: number) {
  const f = etFields(ms);
  const asUtc = Date.UTC(f.year, f.month - 1, f.day, f.hour, f.minute);
  return Math.round((asUtc - Math.floor(ms / 60_000) * 60_000) / 60_000);
}

/** The New York calendar date (YYYY-MM-DD) of an instant. */
export function etDate(ms: number) {
  const f = etFields(ms);
  return `${f.year}-${String(f.month).padStart(2, "0")}-${String(f.day).padStart(2, "0")}`;
}

/** The instant a New York wall-clock hour falls on, for a YYYY-MM-DD date. */
export function etInstant(date: string, hour: number) {
  const [y, m, d] = date.split("-").map(Number);
  const naive = Date.UTC(y, m - 1, d, hour);
  let ms = naive - etOffsetMinutes(naive) * 60_000;
  ms = naive - etOffsetMinutes(ms) * 60_000;
  return ms;
}

export function addDays(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / DAY);
}

export function isWeekday(date: string) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day !== 0 && day !== 6;
}

export const SAMPLE_HOUR = 16;
export const HOUR_MS = HOUR;
