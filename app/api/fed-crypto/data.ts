import historyJson from "../../lib/fedCrypto/history.json";
import { analyze, refreshFrom, type Analysis } from "../../lib/fedCrypto/analysis";
import { buildDataset, distribution, mergeDatasets, type Closes, type Dataset, type Distribution, type Raw } from "../../lib/fedCrypto/sample";
import {
  coinbaseHourly,
  coinbaseStats,
  kalshiMeetings,
  kalshiOpenBooks,
  kalshiQuotes,
  krakenStats,
  nightHourly,
  nyFedEffr,
  polymarketFor,
  treasuryYields,
  yahooDaily,
  type Quote,
} from "../../lib/fedCrypto/sources";
import { addDays, DAY, etDate, etInstant } from "../../lib/fedCrypto/time";
import { cached } from "../shelf/cache";

const history = historyJson as unknown as Dataset;

/**
 * The shipped history plus everything since it was built: Kalshi quotes for meetings that were
 * still open (and the 120 days before any that have since been decided), Coinbase hours, NIGHT
 * hours (OKX, or Kraken if OKX refuses), yields, Nasdaq and the dollar index.
 */
async function freshDataset(): Promise<Dataset> {
  const now = Date.now();
  const from = refreshFrom(history);
  const fromMs = etInstant(from, 0);
  const known = new Set(history.meetings.filter((m) => m.outcome !== null && m.decisionMs < fromMs - DAY).map((m) => m.id));
  const meetings = await kalshiMeetings(known);
  const decided = meetings.filter((m) => m.decisionMs <= now);
  const open = meetings.filter((m) => m.decisionMs > now);

  const quotes = new Map<string, Quote[]>();
  const add = (part: Map<string, Quote[]>) => part.forEach((v, k) => quotes.set(k, v));
  if (decided.length) {
    const start = Math.min(...decided.map((m) => m.decisionMs)) - 121 * DAY;
    add(await kalshiQuotes(decided, Math.min(start, fromMs - DAY), now));
  }
  if (open.length) add(await kalshiQuotes(open, fromMs - DAY, now));

  const cryptoFrom = Math.min(fromMs - DAY, ...decided.map((m) => m.decisionMs - 49 * 3_600_000));
  const years = [...new Set([Number(from.slice(0, 4)), new Date(now).getUTCFullYear()])];
  const [btc, ada, night, yields, ndx, dxy] = await Promise.all([
    coinbaseHourly("BTC-USD", cryptoFrom, now),
    coinbaseHourly("ADA-USD", cryptoFrom, now),
    // Midnight is optional: without it the shipped NIGHT readings stand and the newest days go without.
    nightHourly(cryptoFrom, now).catch(() => undefined),
    treasuryYields(years),
    yahooDaily("^NDX", fromMs - 7 * DAY, now),
    yahooDaily("DX-Y.NYB", fromMs - 7 * DAY, now),
  ]);
  const closes = new Map<string, Closes>();
  for (const [d, y] of yields) if (d >= addDays(from, -7)) closes.set(d, { ...y });
  for (const [d, v] of ndx) closes.set(d, { ...closes.get(d), ndx: Math.round(v * 100) / 100 });
  for (const [d, v] of dxy) closes.set(d, { ...closes.get(d), dxy: Math.round(v * 1000) / 1000 });

  const raw: Raw = { meetings, quotes, btc, ada, night, closes };
  const fresh = buildDataset(raw, from, etDate(now), now);
  return mergeDatasets(history, fresh);
}

export type AnalysisResponse = Analysis & { fresh: boolean; note?: string };

export async function loadAnalysis(): Promise<AnalysisResponse> {
  try {
    return await cached("fedcrypto:analysis:v2", 3 * 3600, async () => ({ ...analyze(await freshDataset()), fresh: true }));
  } catch (error) {
    return { ...analyze(history), fresh: false, note: error instanceof Error ? error.message : "Live sources were unavailable." };
  }
}

export type LiveMeeting = { id: string; label: string; decisionMs: number; dist: Distribution | null };
export type LiveResponse = {
  at: string;
  meetings: LiveMeeting[];
  polymarket: { title: string; slug: string; volume: number; dist: Distribution | null } | null;
  btc: { last: number; open24h: number } | null;
  ada: { last: number; open24h: number } | null;
  night: { last: number; open24h: number } | null;
  effr: { date: string; rate: number; lo: number; hi: number } | null;
  errors: string[];
};

const settledValue = <T,>(result: PromiseSettledResult<T>, errors: string[], what: string): T | null => {
  if (result.status === "fulfilled") return result.value;
  errors.push(`${what}: ${result.reason instanceof Error ? result.reason.message : "unavailable"}`);
  return null;
};

/** Right-now odds for every listed meeting, Polymarket's read of the next one, prices and the funds rate. */
export async function loadLive(): Promise<LiveResponse> {
  const now = Date.now();
  const errors: string[] = [];
  const [books, btc, ada, night, effr] = await Promise.allSettled([
    kalshiOpenBooks(),
    coinbaseStats("BTC-USD"),
    coinbaseStats("ADA-USD"),
    krakenStats("NIGHTUSD"),
    nyFedEffr(etDate(now - 10 * DAY), etDate(now)),
  ]);
  const open = settledValue(books, errors, "Kalshi")?.meetings ?? [];
  const meetings = open
    .filter((m) => m.decisionMs > now - 3_600_000)
    .map((m) => ({ id: m.id, label: m.label, decisionMs: m.decisionMs, dist: distribution(m.buckets) }));
  let polymarket: LiveResponse["polymarket"] = null;
  if (meetings[0]) {
    const poly = await polymarketFor(meetings[0].decisionMs).catch((error: unknown) => {
      errors.push(`Polymarket: ${error instanceof Error ? error.message : "unavailable"}`);
      return null;
    });
    if (poly) polymarket = { title: poly.title, slug: poly.slug, volume: poly.volume, dist: distribution(poly.buckets) };
  }
  const rates = settledValue(effr, errors, "NY Fed");
  return {
    at: new Date(now).toISOString(),
    meetings,
    polymarket,
    btc: settledValue(btc, errors, "Coinbase BTC"),
    ada: settledValue(ada, errors, "Coinbase ADA"),
    night: settledValue(night, errors, "Kraken NIGHT"),
    effr: rates?.at(-1) ?? null,
    errors,
  };
}
