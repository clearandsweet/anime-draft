/**
 * Builds app/lib/fedCrypto/history.json: daily 4pm-Eastern readings of Kalshi's Fed-decision
 * markets, BTC, ADA, NIGHT (from its Dec 2025 listing), Treasury yields, the Nasdaq-100 and the dollar index since Kalshi listed its
 * first Fed market (spring 2023), plus a summary of every FOMC meeting. The live page starts from
 * this file and only fetches what came after it.
 * Run with `npm run fed:history`. Raw downloads are cached in node_modules/.cache/fedCrypto;
 * `--refresh` fetches them again.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildDataset, type Closes, type Raw } from "../app/lib/fedCrypto/sample.ts";
import { coinbaseHourly, kalshiMeetings, kalshiQuotes, okxHourly, treasuryYields, yahooDaily, type Meeting, type Quote } from "../app/lib/fedCrypto/sources.ts";
import { DAY, etDate } from "../app/lib/fedCrypto/time.ts";

const CACHE = "node_modules/.cache/fedCrypto";
const refresh = process.argv.includes("--refresh");

async function cachedJson<T>(name: string, load: () => Promise<T>): Promise<T> {
  const file = `${CACHE}/${name}.json`;
  if (!refresh && existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as T;
  const value = await load();
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(file, JSON.stringify(value));
  return value;
}

const now = Date.now();
const started = Date.now();
const log = (msg: string) => console.log(`[${((Date.now() - started) / 1000).toFixed(1)}s] ${msg}`);

const meetings = await cachedJson<Meeting[]>("meetings", kalshiMeetings);
log(`${meetings.length} meetings, ${meetings.filter((m) => m.outcome !== null).length} settled`);
const fromMs = Math.min(...meetings.flatMap((m) => m.buckets.map((b) => b.openMs)));
const from = etDate(fromMs);

// One cache file per meeting, so an interrupted run picks up where it stopped.
const quotes = new Map<string, Quote[]>();
for (const meeting of meetings) {
  const settled = meeting.outcome !== null;
  const load = async () => Object.fromEntries(await kalshiQuotes([meeting], fromMs, now));
  // Open meetings keep trading, so they are always fetched fresh.
  const part = settled ? await cachedJson<Record<string, Quote[]>>(`quotes-${meeting.id}`, load) : await load();
  for (const [ticker, list] of Object.entries(part)) quotes.set(ticker, list);
}
log(`quotes for ${quotes.size} contracts (${[...quotes.values()].reduce((s, q) => s + q.length, 0)} hours)`);

const hourly = async (product: string) =>
  new Map(
    (await cachedJson<[number, number][]>(product, async () => [...(await coinbaseHourly(product, fromMs - 3 * DAY, now))])).map(
      ([t, v]) => [Number(t), v] as [number, number]
    )
  );
const btc = await hourly("BTC-USD");
const ada = await hourly("ADA-USD");
log(`coinbase hourly: BTC ${btc.size}, ADA ${ada.size}`);
// Midnight listed on Dec 9, 2025; OKX keeps its full hourly history (Coinbase does not list it).
const NIGHT_LISTED = Date.UTC(2025, 11, 8);
const night = new Map(
  (await cachedJson<[number, number][]>("NIGHT-USDT", async () => [...(await okxHourly("NIGHT-USDT", NIGHT_LISTED, now))])).map(
    ([t, v]) => [Number(t), v] as [number, number]
  )
);
log(`okx hourly: NIGHT ${night.size}`);

const years: number[] = [];
for (let y = Number(from.slice(0, 4)); y <= new Date(now).getUTCFullYear(); y++) years.push(y);
const yields = await cachedJson("treasury", async () => [...(await treasuryYields(years))]);
const ndx = await cachedJson("ndx", async () => [...(await yahooDaily("^NDX", fromMs - 7 * DAY, now))]);
const dxy = await cachedJson("dxy", async () => [...(await yahooDaily("DX-Y.NYB", fromMs - 7 * DAY, now))]);
const closes = new Map<string, Closes>();
for (const [d, y] of yields) closes.set(d, { ...y });
for (const [d, v] of ndx) closes.set(d, { ...closes.get(d), ndx: Math.round(v * 100) / 100 });
for (const [d, v] of dxy) closes.set(d, { ...closes.get(d), dxy: Math.round(v * 1000) / 1000 });
log(`closes on ${closes.size} days`);

const raw: Raw = { meetings, quotes, btc, ada, night, closes };
// Stop at yesterday: today's reading is the live page's job.
const to = etDate(now - DAY);
const dataset = buildDataset(raw, from, to, now);
writeFileSync("app/lib/fedCrypto/history.json", JSON.stringify(dataset));
log(`wrote ${dataset.days.length} days (${dataset.from} to ${dataset.to}) and ${dataset.meetings.length} meetings`);
