/**
 * Turns raw hourly quotes into the tracker's dataset: one reading per New York day at 4pm, plus a
 * summary of each FOMC meeting (what was priced just before 2pm, what happened, and how crypto
 * traded in the 48 hours either side).
 */
import type { BucketQuote, Meeting, Quote, Yields } from "./sources.ts";
import { addDays, etDate, etInstant, HOUR_MS, isWeekday, SAMPLE_HOUR } from "./time.ts";

export type Distribution = { e: number; cut: number; hold: number; hike: number; probs: { bps: number; p: number }[] };

/** A bucket's yes price: the mid when the book is tight, else the last trade, else a cheap ask. */
function price(q: { bid: number | null; ask: number | null; last: number | null }): number | null {
  if (q.bid !== null && q.ask !== null && q.ask > 0 && q.ask - q.bid <= 0.25) return (q.bid + q.ask) / 2;
  if (q.last !== null) return q.last;
  if (q.ask !== null && q.ask <= 0.06) return q.ask / 2;
  return null;
}

/** The market's probability for each move and the expected change in basis points. */
export function distribution(buckets: BucketQuote[]): Distribution | null {
  const prices = buckets.map(price);
  const known = prices.reduce<number>((sum, p) => sum + (p ?? 0), 0);
  const missing = prices.filter((p) => p === null).length;
  if (missing === buckets.length) return null;
  if (missing > 0 && (known < 0.85 || known > 1.15)) return null;
  if (known < 0.6 || known > 1.5) return null;
  const probs = buckets.map((b, i) => ({ bps: b.bps, p: (prices[i] ?? 0) / known }));
  const sum = (test: (bps: number) => boolean) => probs.filter((x) => test(x.bps)).reduce((s, x) => s + x.p, 0);
  return {
    e: probs.reduce((s, x) => s + x.bps * x.p, 0),
    cut: sum((b) => b < 0),
    hold: sum((b) => b === 0),
    hike: sum((b) => b > 0),
    probs,
  };
}

/** Latest quote at or before t, if it is no more than `staleMs` old. */
function quoteAt(quotes: Quote[] | undefined, t: number, staleMs = 7 * 24 * HOUR_MS): Quote | null {
  if (!quotes?.length) return null;
  let lo = 0;
  let hi = quotes.length - 1;
  if (quotes[0].t > t) return null;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (quotes[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return t - quotes[lo].t <= staleMs ? quotes[lo] : null;
}

export function meetingAt(meeting: Meeting, quotes: Map<string, Quote[]>, t: number): Distribution | null {
  const live = meeting.buckets.filter((b) => b.openMs <= t);
  if (live.length < 2) return null;
  const book: BucketQuote[] = live.map((b) => {
    const q = quoteAt(quotes.get(b.ticker), t);
    return { bps: b.bps, title: b.title, bid: q?.bid ?? null, ask: q?.ask ?? null, last: q?.last ?? null };
  });
  return distribution(book);
}

function priceAt(series: Map<number, number>, t: number): number | null {
  for (let back = 0; back <= 2; back++) {
    const v = series.get(t - back * HOUR_MS);
    if (v !== undefined) return v;
  }
  return null;
}

export type Closes = Yields & { ndx?: number; dxy?: number };

export type DaySample = {
  /** New York date; every value is as of 4pm that day. */
  d: string;
  btc: number | null;
  ada: number | null;
  /** Midnight (NIGHT), listed Dec 9, 2025; left out of the reading before that. */
  night?: number;
  /** Expected move (bps) for the nearest undecided meetings, by meeting id. */
  e: Record<string, number>;
  /** Nearest meeting: probability of a cut, a hold, a hike. */
  p: [number, number, number] | null;
  /** Next meeting's id at this reading. */
  n: string | null;
  /** Weekday market closes (Treasury yields in percent, Nasdaq-100, dollar index). */
  m?: Closes;
};

export const PRICED_DAYS = 120;
export const WINDOW_HOURS = 48;

export type MeetingSummary = {
  id: string;
  label: string;
  decisionMs: number;
  /** Basis points actually moved; null until settled. */
  outcome: number | null;
  /** The market's expected move at the 2pm statement, and its cut / hold / hike odds. */
  preE: number | null;
  preP: [number, number, number] | null;
  /** Probability on the eventual outcome k days before the statement (index k; 0 = just before). */
  priced: (number | null)[];
  /** BTC, ADA and NIGHT hourly prices from 48 hours before the statement to 48 hours after (NIGHT only once listed). */
  btcH: (number | null)[];
  adaH: (number | null)[];
  nightH?: (number | null)[];
};

export type Dataset = { builtAt: string; from: string; to: string; meetings: MeetingSummary[]; days: DaySample[] };

export type Raw = {
  meetings: Meeting[];
  quotes: Map<string, Quote[]>;
  btc: Map<number, number>;
  ada: Map<number, number>;
  night?: Map<number, number>;
  closes: Map<string, Closes>;
};

const round = (x: number, digits: number) => Math.round(x * 10 ** digits) / 10 ** digits;

export function summarizeMeeting(meeting: Meeting, raw: Raw, now: number): MeetingSummary {
  const decided = meeting.decisionMs <= now;
  const pre = decided ? meetingAt(meeting, raw.quotes, meeting.decisionMs) : null;
  const priced: (number | null)[] = [];
  if (meeting.outcome !== null) {
    const decisionDate = etDate(meeting.decisionMs);
    for (let k = 0; k <= PRICED_DAYS; k++) {
      const t = k === 0 ? meeting.decisionMs : etInstant(addDays(decisionDate, -k), SAMPLE_HOUR);
      const dist = meetingAt(meeting, raw.quotes, t);
      const p = dist?.probs.find((x) => x.bps === meeting.outcome)?.p;
      priced.push(p === undefined ? null : round(p, 3));
    }
  }
  const btcH: (number | null)[] = [];
  const adaH: (number | null)[] = [];
  const nightH: (number | null)[] = [];
  if (decided) {
    for (let h = -WINDOW_HOURS; h <= WINDOW_HOURS; h++) {
      const t = meeting.decisionMs + h * HOUR_MS;
      btcH.push(t <= now ? raw.btc.get(t) ?? null : null);
      adaH.push(t <= now ? raw.ada.get(t) ?? null : null);
      nightH.push(t <= now ? raw.night?.get(t) ?? null : null);
    }
  }
  const summary: MeetingSummary = {
    id: meeting.id,
    label: meeting.label,
    decisionMs: meeting.decisionMs,
    outcome: meeting.outcome,
    preE: pre ? round(pre.e, 2) : null,
    preP: pre ? [round(pre.cut, 3), round(pre.hold, 3), round(pre.hike, 3)] : null,
    priced,
    btcH,
    adaH,
  };
  if (nightH.some((v) => v !== null)) summary.nightH = nightH;
  return summary;
}

export function sampleDay(date: string, raw: Raw): DaySample | null {
  const t = etInstant(date, SAMPLE_HOUR);
  const e: Record<string, number> = {};
  let p: [number, number, number] | null = null;
  let next: string | null = null;
  let kept = 0;
  for (const meeting of raw.meetings) {
    if (meeting.decisionMs <= t) continue;
    if (next === null) next = meeting.id;
    const dist = meetingAt(meeting, raw.quotes, t);
    if (!dist) continue;
    if (meeting.id === next) p = [round(dist.cut, 3), round(dist.hold, 3), round(dist.hike, 3)];
    e[meeting.id] = round(dist.e, 2);
    if (++kept >= 5) break;
  }
  const btc = priceAt(raw.btc, t);
  const ada = priceAt(raw.ada, t);
  const night = raw.night ? priceAt(raw.night, t) : null;
  if (btc === null && kept === 0) return null;
  const sample: DaySample = { d: date, btc, ada: ada === null ? null : round(ada, 5), e, p, n: next };
  if (night !== null) sample.night = round(night, 6);
  const closes = raw.closes.get(date);
  if (closes && isWeekday(date) && Object.keys(closes).length) sample.m = closes;
  return sample;
}

/** Readings for every day from `from` to `to` (inclusive) whose 4pm has passed. */
export function buildDataset(raw: Raw, from: string, to: string, now: number): Dataset {
  const days: DaySample[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (etInstant(d, SAMPLE_HOUR) > now) break;
    const s = sampleDay(d, raw);
    if (s) days.push(s);
  }
  return {
    builtAt: new Date(now).toISOString(),
    from,
    to: days.at(-1)?.d ?? from,
    meetings: raw.meetings.map((m) => summarizeMeeting(m, raw, now)),
    days,
  };
}

/** Newer readings and meeting summaries replace older ones. */
export function mergeDatasets(base: Dataset, fresh: Dataset): Dataset {
  const days = new Map(base.days.map((d) => [d.d, d]));
  for (const d of fresh.days) {
    const old = days.get(d.d);
    days.set(d.d, old?.night !== undefined && d.night === undefined ? { ...d, night: old.night } : d);
  }
  const meetings = new Map(base.meetings.map((m) => [m.id, m]));
  for (const m of fresh.meetings) {
    const old = meetings.get(m.id);
    const next = { ...m };
    // A fresh summary built from a short window can lack the early "priced" days; keep the longer one.
    if (old && old.priced.filter((x) => x !== null).length > m.priced.filter((x) => x !== null).length && m.outcome === old.outcome) next.priced = old.priced;
    // Likewise keep shipped NIGHT hours when the refresh could not reach them.
    if (old?.nightH && !m.nightH) next.nightH = old.nightH;
    meetings.set(m.id, next);
  }
  const sortedDays = [...days.values()].sort((a, b) => a.d.localeCompare(b.d));
  return {
    builtAt: fresh.builtAt,
    from: sortedDays[0]?.d ?? base.from,
    to: sortedDays.at(-1)?.d ?? base.to,
    meetings: [...meetings.values()].sort((a, b) => a.decisionMs - b.decisionMs),
    days: sortedDays,
  };
}
