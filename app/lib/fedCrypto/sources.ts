/**
 * Readers for the public data behind the Fed-expectations tracker. None of them need a key.
 *   Kalshi       "Fed decision in <month>?" markets: one contract per outcome bucket, hourly candles
 *   Polymarket   the same question on a second, crypto-settled venue (live cross-check only)
 *   Coinbase     BTC-USD and ADA-USD hourly candles and 24h stats
 *   OKX, Kraken  Midnight (NIGHT): OKX for hourly history back to the Dec 2025 listing, Kraken
 *                (NIGHT/USD, reachable from US servers) for the live price and recent hours
 *   Treasury     daily par and real yield curves (the 6-month, 2-year and 10-year points)
 *   Yahoo        Nasdaq-100 and the dollar index closes
 *   NY Fed       effective fed funds rate and the target range
 */
import { etDate } from "./time.ts";

const UA = "Mozilla/5.0 (compatible; ClearandsweetFedTracker/1.0; +https://godisaloli.com/fed-crypto)";
const KALSHI = "https://api.elections.kalshi.com/trade-api/v2";
const SERIES = "KXFEDDECISION";
const HOUR = 3_600_000;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Minimum spacing between requests to one host; Kalshi answers 429 to bursts. */
const SPACING: Record<string, number> = {
  "api.elections.kalshi.com": 260,
  "api.exchange.coinbase.com": 120,
  "www.okx.com": 120,
  "api.kraken.com": 1_000,
};
const nextSlot = new Map<string, number>();
async function paced(host: string) {
  const gap = SPACING[host];
  if (!gap) return;
  const at = Math.max(Date.now(), nextSlot.get(host) ?? 0);
  nextSlot.set(host, at + gap);
  if (at > Date.now()) await pause(at - Date.now());
}

async function get(url: string, accept = "application/json", timeout = 20_000): Promise<Response> {
  const host = new URL(url).host;
  for (let attempt = 0; ; attempt++) {
    await paced(host);
    const response = await fetch(url, {
      headers: { "User-Agent": UA, Accept: accept, "Accept-Encoding": "gzip" },
      signal: AbortSignal.timeout(timeout),
    }).catch((error: unknown) => {
      if (attempt < 2) return null;
      throw error;
    });
    if (response && response.ok) return response;
    if (attempt < 6 && (!response || response.status === 429 || response.status >= 500)) {
      const retryAfter = Number(response?.headers.get("retry-after"));
      await pause(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1_000 * 2 ** attempt);
      continue;
    }
    throw new Error(`${host} answered ${response?.status ?? "nothing"}.`);
  }
}

async function getJson<T>(url: string): Promise<T> {
  return (await get(url)).json() as Promise<T>;
}

/** Runs work with at most `limit` requests in flight. */
export async function inBatches<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        out[index] = await work(items[index]);
      }
    })
  );
  return out;
}

// ---------------------------------------------------------------- outcome buckets

/**
 * Basis points a bucket title stands for. Fed moves come in 25bp steps, so "Cut >25bps" is read as
 * a 50bp cut and "Hike >50bps" as 75bp; "50+ bps decrease" (at least 50) as 50.
 */
export function bucketBps(title: string): number | null {
  const t = title.toLowerCase();
  if (/no change|maintain|unchanged|\bhold\b|pause/.test(t)) return 0;
  const sign = /cut|decrease|lower/.test(t) ? -1 : /hike|increase|raise/.test(t) ? 1 : 0;
  const n = Number(t.match(/(\d+)/)?.[1]);
  if (!sign || !Number.isFinite(n)) return null;
  return sign * (/>\s*\d/.test(t) ? n + 25 : n);
}

export type Bucket = { ticker: string; title: string; bps: number; openMs: number; closeMs: number };
export type Meeting = {
  /** Event ticker without the series prefix, e.g. "26DEC" or "24MAR20". */
  id: string;
  event: string;
  label: string;
  /** The 2pm Eastern statement. */
  decisionMs: number;
  /** The bucket that resolved yes, in basis points; null until the meeting settles. */
  outcome: number | null;
  historical: boolean;
  buckets: Bucket[];
};
export type Quote = { t: number; bid: number | null; ask: number | null; last: number | null };

type KalshiEvent = { event_ticker: string; strike_date?: string; title?: string };
type KalshiMarket = {
  ticker: string;
  yes_sub_title?: string;
  subtitle?: string;
  result?: string;
  open_time: string;
  close_time: string;
  yes_bid_dollars?: string;
  yes_ask_dollars?: string;
  last_price_dollars?: string;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function meetingLabel(decisionMs: number) {
  const [y, m, d] = etDate(decisionMs).split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

const shortId = (event: string) => event.replace(/^[A-Z]*FEDDECISION-/, "");

async function kalshiEvents(status: string): Promise<KalshiEvent[]> {
  const out: KalshiEvent[] = [];
  let cursor = "";
  for (let page = 0; page < 10; page++) {
    const data = await getJson<{ events: KalshiEvent[]; cursor?: string }>(
      `${KALSHI}/events?series_ticker=${SERIES}&status=${status}&limit=200${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`
    );
    out.push(...data.events);
    if (!data.cursor || data.events.length === 0) break;
    cursor = data.cursor;
  }
  return out;
}

function toMeeting(event: KalshiEvent, markets: KalshiMarket[], historical: boolean): Meeting | null {
  if (!event.strike_date || markets.length === 0) return null;
  const decisionMs = Date.parse(event.strike_date);
  const buckets: Bucket[] = [];
  let outcome: number | null = null;
  for (const market of markets) {
    const title = market.yes_sub_title || market.subtitle || "";
    const bps = bucketBps(title);
    if (bps === null) continue;
    buckets.push({ ticker: market.ticker, title, bps, openMs: Date.parse(market.open_time), closeMs: Date.parse(market.close_time) });
    if (market.result === "yes") outcome = bps;
  }
  buckets.sort((a, b) => a.bps - b.bps);
  return { id: shortId(event.event_ticker), event: event.event_ticker, label: meetingLabel(decisionMs), decisionMs, outcome, historical, buckets };
}

/**
 * Every Fed-decision event Kalshi has listed, oldest first, with its outcome buckets. `skip`
 * leaves out meetings the caller already has (their markets are not read).
 */
export async function kalshiMeetings(skip: Set<string> = new Set()): Promise<Meeting[]> {
  const lists = await Promise.all(["settled", "closed", "open"].map(kalshiEvents));
  const seen = new Set<string>();
  const events = lists
    .flat()
    .filter((event) => !seen.has(event.event_ticker) && seen.add(event.event_ticker))
    .filter((event) => !skip.has(shortId(event.event_ticker)));
  const meetings = await inBatches(events, 6, async (event) => {
    let historical = false;
    let { markets } = await getJson<{ markets: KalshiMarket[] }>(`${KALSHI}/markets?event_ticker=${event.event_ticker}&limit=50`);
    if (markets.length === 0) {
      historical = true;
      ({ markets } = await getJson<{ markets: KalshiMarket[] }>(`${KALSHI}/historical/markets?event_ticker=${event.event_ticker}&limit=50`));
    }
    return toMeeting(event, markets, historical);
  });
  return meetings.filter((m): m is Meeting => m !== null).sort((a, b) => a.decisionMs - b.decisionMs);
}

type Candle = {
  end_period_ts: number;
  price?: Record<string, string | null | undefined>;
  yes_bid?: Record<string, string | null | undefined>;
  yes_ask?: Record<string, string | null | undefined>;
};
const closeOf = (side?: Record<string, string | null | undefined>) => {
  const raw = side?.close_dollars ?? side?.close;
  return raw === null || raw === undefined || raw === "" ? null : Number(raw);
};

function toQuotes(candles: Candle[]): Quote[] {
  return candles.map((c) => ({ t: c.end_period_ts * 1000, bid: closeOf(c.yes_bid), ask: closeOf(c.yes_ask), last: closeOf(c.price) }));
}

/** Sorts, de-duplicates and carries the last traded price forward through quiet hours. */
function tidy(quotes: Quote[]): Quote[] {
  quotes.sort((a, b) => a.t - b.t);
  const out: Quote[] = [];
  let last: number | null = null;
  for (const q of quotes) {
    if (out.length && out[out.length - 1].t === q.t) out.pop();
    if (q.last !== null) last = q.last;
    out.push({ ...q, last });
  }
  return out;
}

/**
 * Hourly quotes for every bucket of the given meetings between fromMs and toMs. Settled markets
 * live in Kalshi's historical archive (5,000 candles a call); live ones come in batches
 * (10,000 candles a call across markets).
 */
export async function kalshiQuotes(meetings: Meeting[], fromMs: number, toMs: number): Promise<Map<string, Quote[]>> {
  const result = new Map<string, Quote[]>();
  type Job = { tickers: string[]; start: number; end: number; historical: boolean };
  const jobs: Job[] = [];
  for (const meeting of meetings) {
    const start = Math.max(fromMs, Math.min(...meeting.buckets.map((b) => b.openMs)));
    const end = Math.min(toMs, Math.max(...meeting.buckets.map((b) => b.closeMs)) + HOUR);
    if (end <= start) continue;
    const tickers = meeting.buckets.map((b) => b.ticker);
    const span = (meeting.historical ? 4_900 : Math.floor(9_800 / tickers.length)) * HOUR;
    for (let a = start; a < end; a += span) {
      const b = Math.min(end, a + span);
      if (meeting.historical) for (const ticker of tickers) jobs.push({ tickers: [ticker], start: a, end: b, historical: true });
      else jobs.push({ tickers, start: a, end: b, historical: false });
    }
  }
  const pages = await inBatches(jobs, 6, async (job) => {
    const range = `start_ts=${Math.floor(job.start / 1000)}&end_ts=${Math.floor(job.end / 1000)}&period_interval=60`;
    if (job.historical) {
      const data = await getJson<{ candlesticks?: Candle[] }>(`${KALSHI}/historical/markets/${job.tickers[0]}/candlesticks?${range}`);
      return [[job.tickers[0], toQuotes(data.candlesticks ?? [])]] as [string, Quote[]][];
    }
    const data = await getJson<{ markets?: { market_ticker?: string; ticker?: string; candlesticks?: Candle[] }[] }>(
      `${KALSHI}/markets/candlesticks?market_tickers=${job.tickers.join(",")}&${range}`
    );
    return (data.markets ?? []).map((m, i) => [m.market_ticker ?? m.ticker ?? job.tickers[i], toQuotes(m.candlesticks ?? [])] as [string, Quote[]]);
  });
  for (const page of pages) {
    for (const [ticker, quotes] of page) result.set(ticker, (result.get(ticker) ?? []).concat(quotes));
  }
  for (const [ticker, quotes] of result) result.set(ticker, tidy(quotes));
  return result;
}

export type BucketQuote = { bps: number; title: string; bid: number | null; ask: number | null; last: number | null };

/** Kalshi's current book for every open meeting, from one listing call. */
export async function kalshiOpenBooks(): Promise<{ meetings: (Omit<Meeting, "buckets"> & { buckets: BucketQuote[] })[] }> {
  const [events, data] = await Promise.all([
    kalshiEvents("open"),
    getJson<{ markets: (KalshiMarket & { event_ticker: string })[] }>(`${KALSHI}/markets?series_ticker=${SERIES}&status=open&limit=200`),
  ]);
  const byEvent = new Map<string, BucketQuote[]>();
  for (const m of data.markets) {
    const title = m.yes_sub_title || m.subtitle || "";
    const bps = bucketBps(title);
    if (bps === null) continue;
    const list = byEvent.get(m.event_ticker) ?? [];
    list.push({ bps, title, bid: num(m.yes_bid_dollars), ask: num(m.yes_ask_dollars), last: num(m.last_price_dollars) });
    byEvent.set(m.event_ticker, list);
  }
  const meetings = events
    .filter((e) => e.strike_date && byEvent.has(e.event_ticker))
    .map((e) => {
      const decisionMs = Date.parse(e.strike_date!);
      return {
        id: shortId(e.event_ticker),
        event: e.event_ticker,
        label: meetingLabel(decisionMs),
        decisionMs,
        outcome: null,
        historical: false,
        buckets: byEvent.get(e.event_ticker)!.sort((a, b) => a.bps - b.bps),
      };
    })
    .sort((a, b) => a.decisionMs - b.decisionMs);
  return { meetings };
}

const num = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

// ---------------------------------------------------------------- Polymarket

type PolyMarket = { groupItemTitle?: string; question?: string; outcomePrices?: string; bestBid?: number; bestAsk?: number; lastTradePrice?: number; closed?: boolean };
type PolyEvent = { slug: string; title: string; endDate?: string; volume?: number; markets?: PolyMarket[] };

const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** Polymarket's "Fed Decision in <month>?" market for the meeting at decisionMs. */
export async function polymarketFor(decisionMs: number): Promise<{ title: string; slug: string; volume: number; buckets: BucketQuote[] } | null> {
  const events = await getJson<PolyEvent[]>("https://gamma-api.polymarket.com/events?limit=50&tag_slug=fed-rates&closed=false");
  const month = MONTH_NAMES[Number(etDate(decisionMs).slice(5, 7)) - 1];
  const candidates = events
    .filter(
      (e) =>
        /^fed decision in /i.test(e.title) &&
        e.title.toLowerCase().includes(month) &&
        (e.markets?.length ?? 0) >= 3 &&
        e.endDate &&
        Date.parse(e.endDate) > decisionMs - 86_400_000
    )
    .sort((a, b) => Date.parse(a.endDate!) - Date.parse(b.endDate!));
  const event = candidates[0];
  if (!event) return null;
  const buckets: BucketQuote[] = [];
  for (const m of event.markets ?? []) {
    if (m.closed) continue;
    const title = m.groupItemTitle || m.question || "";
    const bps = bucketBps(title);
    if (bps === null) continue;
    let yes: number | null = null;
    try {
      yes = num(JSON.parse(m.outcomePrices ?? "[]")[0]);
    } catch {}
    buckets.push({ bps, title, bid: num(m.bestBid), ask: num(m.bestAsk), last: num(m.lastTradePrice) ?? yes });
  }
  buckets.sort((a, b) => a.bps - b.bps);
  return { title: event.title, slug: event.slug, volume: Math.round(event.volume ?? 0), buckets };
}

// ---------------------------------------------------------------- Coinbase

/** Hourly closes keyed by the hour each candle ends on. */
export async function coinbaseHourly(product: string, fromMs: number, toMs: number): Promise<Map<number, number>> {
  const windows: [number, number][] = [];
  const span = 300 * HOUR;
  const start0 = Math.floor(fromMs / HOUR) * HOUR - HOUR;
  for (let a = start0; a < toMs; a += span) windows.push([a, Math.min(toMs, a + span - HOUR)]);
  const out = new Map<number, number>();
  const pages = await inBatches(windows, 4, async ([a, b]) => {
    const url = `https://api.exchange.coinbase.com/products/${product}/candles?granularity=3600&start=${new Date(a).toISOString()}&end=${new Date(b).toISOString()}`;
    return getJson<number[][]>(url);
  });
  for (const page of pages) for (const [time, , , , close] of page) out.set(time * 1000 + HOUR, close);
  return out;
}

export async function coinbaseStats(product: string): Promise<{ last: number; open24h: number }> {
  const s = await getJson<{ open: string; last: string }>(`https://api.exchange.coinbase.com/products/${product}/stats`);
  return { last: Number(s.last), open24h: Number(s.open) };
}

// ---------------------------------------------------------------- Midnight (NIGHT)

/** OKX hourly closes, keyed by the end of each hour like coinbaseHourly. Pages back 100 hours at a time. */
export async function okxHourly(inst: string, fromMs: number, toMs: number): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  const start0 = Math.floor(fromMs / HOUR) * HOUR - HOUR;
  let before = Math.floor(toMs / HOUR) * HOUR + HOUR;
  for (let page = 0; page < 300; page++) {
    const url = `https://www.okx.com/api/v5/market/history-candles?instId=${inst}&bar=1H&limit=100&after=${before}`;
    const body = await getJson<{ code: string; msg: string; data: string[][] }>(url);
    if (body.code !== "0") throw new Error(`OKX ${body.code}: ${body.msg}`);
    if (!body.data.length) break;
    for (const [ts, , , , close, , , , confirm] of body.data) {
      const start = Number(ts);
      // confirm "0" is the hour still in progress.
      if (confirm !== "0" && start >= start0) out.set(start + HOUR, Number(close));
    }
    const oldest = Number(body.data[body.data.length - 1][0]);
    if (oldest <= start0) break;
    before = oldest;
  }
  return out;
}

type KrakenOhlc = { error: string[]; result: Record<string, (string | number)[][] | number> };

/** Kraken's latest 720 hourly candles: [start (s), open, high, low, close, vwap, volume, count]. */
async function krakenCandles(pair: string): Promise<(string | number)[][]> {
  const body = await getJson<KrakenOhlc>(`https://api.kraken.com/0/public/OHLC?pair=${pair}&interval=60`);
  if (body.error?.length) throw new Error(`Kraken: ${body.error.join(", ")}`);
  const key = Object.keys(body.result).find((k) => k !== "last");
  return key ? (body.result[key] as (string | number)[][]) : [];
}

/** Kraken hourly closes keyed by the end of each hour; Kraken only serves the last 30 days. */
export async function krakenHourly(pair: string, fromMs: number, toMs: number): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  const now = Date.now();
  for (const [time, , , , close] of await krakenCandles(pair)) {
    const end = Number(time) * 1000 + HOUR;
    if (end <= now && end >= fromMs - HOUR && end <= toMs + HOUR) out.set(end, Number(close));
  }
  return out;
}

/** Last trade and the price 24 hours earlier, from Kraken's hourly candles. */
export async function krakenStats(pair: string): Promise<{ last: number; open24h: number }> {
  const rows = await krakenCandles(pair);
  if (rows.length < 26) throw new Error("Kraken returned too few candles.");
  return { last: Number(rows[rows.length - 1][4]), open24h: Number(rows[rows.length - 25][1]) };
}

/** NIGHT hourly closes: OKX (USDT) for depth, Kraken (USD) when OKX refuses the request. */
export async function nightHourly(fromMs: number, toMs: number): Promise<Map<number, number>> {
  try {
    return await okxHourly("NIGHT-USDT", fromMs, toMs);
  } catch {
    return krakenHourly("NIGHTUSD", fromMs, toMs);
  }
}

// ---------------------------------------------------------------- Treasury, Yahoo, NY Fed

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/);
  const head = lines[0].split(",").map((h) => h.replace(/"/g, "").trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(",");
    return Object.fromEntries(head.map((h, i) => [h, (cells[i] ?? "").replace(/"/g, "").trim()]));
  });
}

const isoFromUs = (us: string) => {
  const [m, d, y] = us.split("/");
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
};

export type Yields = { y6m?: number; y2?: number; y10?: number; r10?: number };

/** Daily Treasury par yields (6-month, 2-year, 10-year) and the 10-year real yield, by date. */
export async function treasuryYields(years: number[]): Promise<Map<string, Yields>> {
  const out = new Map<string, Yields>();
  const base = "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv";
  for (const year of years) {
    const [nominal, real] = await Promise.all(
      ["daily_treasury_yield_curve", "daily_treasury_real_yield_curve"].map(async (type) =>
        parseCsv(await (await get(`${base}/${year}/all?type=${type}&field_tdr_date_value=${year}&page&_format=csv`, "text/csv")).text())
      )
    );
    for (const row of nominal) {
      const date = isoFromUs(row.Date);
      const entry = out.get(date) ?? {};
      entry.y6m = num(row["6 Mo"]) ?? undefined;
      entry.y2 = num(row["2 Yr"]) ?? undefined;
      entry.y10 = num(row["10 Yr"]) ?? undefined;
      out.set(date, entry);
    }
    for (const row of real) {
      const date = isoFromUs(row.Date);
      const entry = out.get(date) ?? {};
      entry.r10 = num(row["10 YR"]) ?? undefined;
      out.set(date, entry);
    }
  }
  return out;
}

/** Daily closes from Yahoo's chart API, keyed by New York date. */
export async function yahooDaily(symbol: string, fromMs: number, toMs: number): Promise<Map<string, number>> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${Math.floor(fromMs / 1000)}&period2=${Math.ceil(toMs / 1000)}&interval=1d`;
  const data = await getJson<{ chart: { result?: { timestamp?: number[]; indicators: { quote: { close: (number | null)[] }[] } }[] } }>(url);
  const r = data.chart.result?.[0];
  const out = new Map<string, number>();
  if (!r?.timestamp) return out;
  const close = r.indicators.quote[0].close;
  r.timestamp.forEach((ts, i) => {
    if (close[i] !== null && close[i] !== undefined) out.set(etDate(ts * 1000), close[i]!);
  });
  return out;
}

export type Effr = { date: string; rate: number; lo: number; hi: number };

/** Effective fed funds rate and target range from the New York Fed. */
export async function nyFedEffr(fromDate: string, toDate: string): Promise<Effr[]> {
  const data = await getJson<{ refRates: { effectiveDate: string; percentRate: number; targetRateFrom: number; targetRateTo: number }[] }>(
    `https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate=${fromDate}&endDate=${toDate}`
  );
  return data.refRates
    .map((r) => ({ date: r.effectiveDate, rate: r.percentRate, lo: r.targetRateFrom, hi: r.targetRateTo }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
