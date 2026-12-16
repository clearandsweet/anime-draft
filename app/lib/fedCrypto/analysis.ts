/**
 * The tracker's statistics, recomputed whenever new readings arrive. Returns are 4pm-to-4pm
 * Eastern log returns in percent; rate measures are in basis points.
 *   dE    change in the market's expected move at the meeting that was next (the outcome once decided)
 *   dPath change in the expected moves summed over the next three listed meetings
 *   d2Y   change in the 2-year Treasury yield, the market's read of the whole policy path
 */
import { addDays, etDate, etInstant, SAMPLE_HOUR } from "./time.ts";
import type { Dataset, DaySample, MeetingSummary } from "./sample.ts";
import { WINDOW_HOURS } from "./sample.ts";
import { complete, corr, mean, median, ols, prng, slope, waldP, type Fit } from "./stats.ts";

export type Reg = { n: number; r2: number; names: string[]; beta: number[]; t: number[]; p: number[] };

function reg(fit: Fit, names: string[]): Reg {
  const r = (v: number, d = 4) => Math.round(v * 10 ** d) / 10 ** d;
  return {
    n: fit.n,
    r2: r(fit.r2),
    names,
    beta: fit.coef.slice(1).map((v) => r(v)),
    t: fit.t.slice(1).map((v) => r(v, 2)),
    p: fit.p.slice(1).map((v) => r(v)),
  };
}

/** rNIGHT is null before Midnight listed (Dec 9, 2025). */
type CalRow = { d: string; rBTC: number; rADA: number; rNIGHT: number | null; dE: number | null; dPath: number | null; fomc: boolean };
type BizRow = CalRow & { rNDX: number; rDXY: number; d2Y: number; d6M: number; dR10: number };

/**
 * Midnight (NIGHT) listed on Dec 9, 2025 and spent two weeks in price discovery (daily swings near
 * 23%, against 5-6% since), so its statistics start after that. Prices are still charted from listing.
 */
export const NIGHT_STATS_FROM = "2025-12-24";
const nightOk = (d: string) => d >= NIGHT_STATS_FROM;

const lr = (a: number, b: number) => 100 * Math.log(b / a);
const lrMaybe = (a: number | null | undefined, b: number | null | undefined) => (a && b ? lr(a, b) : null);

function context(data: Dataset) {
  const byId = new Map(data.meetings.map((m) => [m.id, m]));
  const at = new Map<string, number>();
  const t = (d: string) => {
    let v = at.get(d);
    if (v === undefined) at.set(d, (v = etInstant(d, SAMPLE_HOUR)));
    return v;
  };
  /** Total change in expected moves for these meetings between two readings; null if one is missing. */
  const change = (prev: DaySample, cur: DaySample, ids: string[]) => {
    let total = 0;
    for (const id of ids) {
      const m = byId.get(id);
      if (!m || prev.e[id] === undefined) return null;
      if (cur.e[id] !== undefined) total += cur.e[id] - prev.e[id];
      else if (m.decisionMs <= t(cur.d) && m.outcome !== null) total += m.outcome - prev.e[id];
      else return null;
    }
    return total;
  };
  const nextIds = (s: DaySample, k: number) =>
    Object.keys(s.e)
      .sort((a, b) => (byId.get(a)?.decisionMs ?? 0) - (byId.get(b)?.decisionMs ?? 0))
      .slice(0, k);
  const fomcBetween = (a: DaySample, b: DaySample) => data.meetings.some((m) => m.decisionMs > t(a.d) && m.decisionMs <= t(b.d));
  return { byId, t, change, nextIds, fomcBetween };
}

function panels(data: Dataset) {
  const ctx = context(data);
  const cal: CalRow[] = [];
  const days = data.days.filter((d) => d.btc !== null && d.ada !== null);
  for (let i = 1; i < days.length; i++) {
    const a = days[i - 1];
    const b = days[i];
    const path = ctx.nextIds(a, 3);
    cal.push({
      d: b.d,
      rBTC: lr(a.btc!, b.btc!),
      rADA: lr(a.ada!, b.ada!),
      rNIGHT: nightOk(b.d) ? lrMaybe(a.night, b.night) : null,
      dE: a.n && a.e[a.n] !== undefined ? ctx.change(a, b, [a.n]) : null,
      dPath: path.length === 3 ? ctx.change(a, b, path) : null,
      fomc: ctx.fomcBetween(a, b),
    });
  }
  const bdays = days.filter((d) => d.m && ["y2", "y6m", "r10", "ndx", "dxy"].every((k) => typeof d.m![k as keyof typeof d.m] === "number"));
  const biz: BizRow[] = [];
  for (let i = 1; i < bdays.length; i++) {
    const a = bdays[i - 1];
    const b = bdays[i];
    const am = a.m!;
    const bm = b.m!;
    biz.push({
      d: b.d,
      rBTC: lr(a.btc!, b.btc!),
      rADA: lr(a.ada!, b.ada!),
      rNIGHT: nightOk(b.d) ? lrMaybe(a.night, b.night) : null,
      rNDX: lr(am.ndx!, bm.ndx!),
      rDXY: lr(am.dxy!, bm.dxy!),
      d2Y: Math.round(100 * (bm.y2! - am.y2!) * 100) / 100,
      d6M: Math.round(100 * (bm.y6m! - am.y6m!) * 100) / 100,
      dR10: Math.round(100 * (bm.r10! - am.r10!) * 100) / 100,
      dE: a.n && a.e[a.n] !== undefined ? ctx.change(a, b, [a.n]) : null,
      dPath: null,
      fomc: ctx.fomcBetween(a, b),
    });
  }
  return { ctx, cal, biz, bdays, days };
}

function fit<T>(rows: T[], y: (r: T) => number | null, xs: ((r: T) => number | null)[], names: string[], lags: number, min = names.length + 8): Reg | null {
  const ok = complete(rows, (r) => [y(r), ...xs.map((f) => f(r))]);
  if (ok.length < min) return null;
  try {
    return reg(ols(ok.map((r) => y(r)!), ok.map((r) => xs.map((f) => f(r)!)), lags), names);
  } catch {
    return null;
  }
}

/** corr(a_t, b_{t+k}) for k in [-K, K]; k > 0 means `a` moved before `b`. */
function leadLag<T>(rows: T[], a: (r: T) => number | null, b: (r: T) => number | null, K = 10) {
  const out: { k: number; r: number; n: number }[] = [];
  for (let k = -K; k <= K; k++) {
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < rows.length; i++) {
      const j = i + k;
      if (j < 0 || j >= rows.length) continue;
      const x = a(rows[i]);
      const y = b(rows[j]);
      if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) continue;
      xs.push(x);
      ys.push(y);
    }
    out.push({ k, r: Math.round(corr(xs, ys) * 1000) / 1000, n: xs.length });
  }
  return out;
}

/** Joint test that lags 1..L of x add nothing to y_t, controlling for x_t (Newey–West errors). */
function lagTest<T>(rows: T[], y: (r: T) => number, x: (r: T) => number, L: number, includeCurrent: boolean) {
  const ys: number[] = [];
  const xs: number[][] = [];
  for (let i = L; i < rows.length; i++) {
    const row: number[] = [];
    if (includeCurrent) row.push(x(rows[i]));
    for (let l = 1; l <= L; l++) row.push(x(rows[i - l]));
    if (![y(rows[i]), ...row].every(Number.isFinite)) continue;
    ys.push(y(rows[i]));
    xs.push(row);
  }
  if (ys.length < 40) return null;
  try {
    const f = ols(ys, xs, 5);
    const first = includeCurrent ? 2 : 1;
    return { p: Math.round(waldP(f, Array.from({ length: L }, (_, i) => first + i)) * 1000) / 1000, n: f.n };
  } catch {
    return null;
  }
}

export type MeetingRow = {
  id: string;
  label: string;
  decisionMs: number;
  outcome: number;
  preE: number | null;
  pBefore: number | null;
  /** Days before the statement that the eventual outcome had been at 80%+ without a break. */
  locked: number | null;
  d2Y: number | null;
  btc: number | null;
  ada: number | null;
  night: number | null;
  btc2h: number | null;
};

export type Analysis = ReturnType<typeof analyze>;

type HourKey = "btcH" | "adaH" | "nightH";
/** NIGHT's hours around a meeting, once its statistics start. */
const nightHours = (m: MeetingSummary) => (nightOk(etDate(m.decisionMs)) ? m.nightH : undefined);
const hoursOf = (m: MeetingSummary, key: HourKey) => (key === "nightH" ? nightHours(m) : m[key]);
const avg3 = (xs: number[]) => (xs.length ? Math.round(mean(xs) * 1000) / 1000 : null);

export function analyze(data: Dataset) {
  const { ctx, cal, biz, bdays, days } = panels(data);
  const settled = data.meetings.filter((m) => m.outcome !== null && m.decisionMs <= Date.parse(data.builtAt));
  const bizByDate = new Map(biz.map((r) => [r.d, r]));

  // ---- How far ahead the decision is priced
  const meetings: MeetingRow[] = settled.map((m) => {
    let locked: number | null = null;
    for (let k = 0; k < m.priced.length; k++) {
      const p = m.priced[k];
      if (p === null || p < 0.8) break;
      locked = k;
    }
    const w = (arr: (number | null)[], h0: number, h1: number) => {
      const a = arr[WINDOW_HOURS + h0];
      const b = arr[WINDOW_HOURS + h1];
      return a && b ? Math.round(lr(a, b) * 100) / 100 : null;
    };
    return {
      id: m.id,
      label: m.label,
      decisionMs: m.decisionMs,
      outcome: m.outcome!,
      preE: m.preE,
      pBefore: m.priced[0] ?? null,
      locked,
      d2Y: bizByDate.get(etDate(m.decisionMs))?.d2Y ?? null,
      btc: w(m.btcH, -1, 24),
      ada: w(m.adaH, -1, 24),
      night: nightHours(m) ? w(nightHours(m)!, -1, 24) : null,
      btc2h: w(m.btcH, -1, 2),
    };
  });
  const pBefore = meetings.map((m) => m.pBefore).filter((p): p is number => p !== null);
  const curve: { k: number; p: number; n: number }[] = [];
  for (let k = 0; k <= 60; k++) {
    const ps = settled.map((m) => m.priced[k]).filter((p): p is number => p !== null && p !== undefined);
    if (ps.length >= 5) curve.push({ k, p: Math.round(mean(ps) * 1000) / 1000, n: ps.length });
  }
  const bigMiss = meetings.filter((m) => m.pBefore !== null && m.pBefore < 0.75);

  // ---- Meeting level: does the decision itself, or the day's path repricing, move crypto?
  const withMoves = meetings.filter((m) => m.btc !== null);
  const meetingFits = {
    btcOnDecision: fit(withMoves, (m) => m.btc, [(m) => m.outcome], ["decision bp"], 0),
    btcOnSurprise: fit(withMoves, (m) => m.btc, [(m) => (m.preE === null ? null : m.outcome - m.preE)], ["surprise bp"], 0),
    btcOn2Y: fit(withMoves, (m) => m.btc, [(m) => m.d2Y], ["d2Y"], 0),
  };

  // ---- FOMC days: the policy shock
  const fomcRows = biz.filter((r) => r.fomc);
  const calmRows = biz.filter((r) => !r.fomc);
  const fomcBtc = fit(fomcRows, (r) => r.rBTC, [(r) => r.d2Y], ["d2Y"], 0);
  const fomcAda = fit(fomcRows, (r) => r.rADA, [(r) => r.d2Y], ["d2Y"], 0);
  // Few meetings since NIGHT listed, so this fit is allowed down to six; the page says how few.
  const fomcNight = fit(fomcRows, (r) => r.rNIGHT, [(r) => r.d2Y], ["d2Y"], 0, 6);
  /** Share of random same-size sets of ordinary days whose slope is at least as negative as the FOMC days'. */
  const placeboFor = (y: (r: BizRow) => number | null, minFomc: number, minCalm: number) => {
    const fomc = fomcRows.filter((r) => y(r) !== null);
    const calm = calmRows.filter((r) => y(r) !== null);
    if (fomc.length < minFomc || calm.length < minCalm) return null;
    const observed = slope(fomc.map((r) => r.d2Y), fomc.map((r) => y(r)!));
    const rand = prng(20261216);
    let below = 0;
    const draws = 4000;
    for (let i = 0; i < draws; i++) {
      const pick: BizRow[] = [];
      const used = new Set<number>();
      while (pick.length < fomc.length) {
        const j = Math.floor(rand() * calm.length);
        if (used.has(j)) continue;
        used.add(j);
        pick.push(calm[j]);
      }
      if (slope(pick.map((r) => r.d2Y), pick.map((r) => y(r)!)) <= observed) below++;
    }
    return Math.round((below / draws) * 1000) / 1000;
  };
  const placebo = placeboFor((r) => r.rBTC, 10, 200);
  const placeboNight = placeboFor((r) => r.rNIGHT, 6, 100);

  // ---- Every day
  const daily = {
    btcOnE: fit(cal, (r) => r.rBTC, [(r) => r.dE], ["dE"], 5),
    adaOnE: fit(cal, (r) => r.rADA, [(r) => r.dE], ["dE"], 5),
    btcOnPath: fit(cal, (r) => r.rBTC, [(r) => r.dPath], ["dPath"], 5),
    adaOnPath: fit(cal, (r) => r.rADA, [(r) => r.dPath], ["dPath"], 5),
    btcOn2Y: fit(biz, (r) => r.rBTC, [(r) => r.d2Y], ["d2Y"], 5),
    adaOn2Y: fit(biz, (r) => r.rADA, [(r) => r.d2Y], ["d2Y"], 5),
    btcCalm: fit(calmRows, (r) => r.rBTC, [(r) => r.d2Y], ["d2Y"], 5),
    adaCalm: fit(calmRows, (r) => r.rADA, [(r) => r.d2Y], ["d2Y"], 5),
    btcFull: fit(biz, (r) => r.rBTC, [(r) => r.d2Y, (r) => r.rNDX, (r) => r.rDXY, (r) => r.dR10], ["d2Y", "Nasdaq", "Dollar", "Real 10y"], 5),
    adaFull: fit(biz, (r) => r.rADA, [(r) => r.d2Y, (r) => r.rNDX, (r) => r.rDXY, (r) => r.dR10], ["d2Y", "Nasdaq", "Dollar", "Real 10y"], 5),
    btcOnNdx: fit(biz, (r) => r.rBTC, [(r) => r.rNDX], ["Nasdaq"], 5),
    adaOnBtc: fit(cal, (r) => r.rADA, [(r) => r.rBTC, (r) => r.dE], ["BTC", "dE"], 5),
    nightOnE: fit(cal, (r) => r.rNIGHT, [(r) => r.dE], ["dE"], 5),
    nightOnPath: fit(cal, (r) => r.rNIGHT, [(r) => r.dPath], ["dPath"], 5),
    nightOn2Y: fit(biz, (r) => r.rNIGHT, [(r) => r.d2Y], ["d2Y"], 5),
    nightCalm: fit(calmRows, (r) => r.rNIGHT, [(r) => r.d2Y], ["d2Y"], 5),
    nightFull: fit(biz, (r) => r.rNIGHT, [(r) => r.d2Y, (r) => r.rNDX, (r) => r.rDXY, (r) => r.dR10], ["d2Y", "Nasdaq", "Dollar", "Real 10y"], 5),
    nightOnBtc: fit(cal, (r) => r.rNIGHT, [(r) => r.rBTC, (r) => r.dE], ["BTC", "dE"], 5),
    nightOnAda: fit(cal, (r) => r.rNIGHT, [(r) => r.rADA], ["ADA"], 5),
  };

  // ---- Who moves first
  const lead = {
    btc2Y: leadLag(biz, (r) => r.rBTC, (r) => r.d2Y),
    ada2Y: leadLag(biz, (r) => r.rADA, (r) => r.d2Y),
    btcE: leadLag(cal, (r) => r.rBTC, (r) => r.dE),
    adaE: leadLag(cal, (r) => r.rADA, (r) => r.dE),
    night2Y: leadLag(biz, (r) => r.rNIGHT, (r) => r.d2Y),
    nightE: leadLag(cal, (r) => r.rNIGHT, (r) => r.dE),
    bandBiz: Math.round((1.96 / Math.sqrt(biz.length)) * 1000) / 1000,
    bandCal: Math.round((1.96 / Math.sqrt(cal.length)) * 1000) / 1000,
    /** Do the past five days of 2-year moves still move BTC today? */
    ratesThenCrypto: lagTest(biz, (r) => r.rBTC, (r) => r.d2Y, 5, true),
    /** Do the past five days of BTC returns forecast the 2-year move? */
    cryptoThenRates: lagTest(biz, (r) => r.d2Y, (r) => r.rBTC, 5, false),
    expThenCrypto: lagTest(
      complete(cal, (r) => [r.dE]),
      (r) => r.rBTC,
      (r) => r.dE!,
      5,
      true
    ),
  };

  // ---- Around the 2pm statement, hour by hour
  const tone = (m: MeetingSummary) => {
    const d = bizByDate.get(etDate(m.decisionMs))?.d2Y;
    return d === undefined ? null : d >= 5 ? "hawkish" : d <= -5 ? "dovish" : "neutral";
  };
  const hours: number[] = [];
  for (let h = -24; h <= 24; h++) hours.push(h);
  const profile = hours.map((h) => {
    const absMoves = (key: HourKey) =>
      settled
        .map((m) => {
          const a = hoursOf(m, key)?.[WINDOW_HOURS + h - 1];
          const b = hoursOf(m, key)?.[WINDOW_HOURS + h];
          return a && b ? Math.abs(lr(a, b)) : null;
        })
        .filter((v): v is number => v !== null);
    return { h, btc: avg3(absMoves("btcH")) ?? 0, ada: avg3(absMoves("adaH")) ?? 0, night: avg3(absMoves("nightH")) };
  });
  const quiet = profile.filter((p) => p.h < -2 || p.h > 8);
  const quietAvg = (k: "btc" | "ada" | "night") => avg3(quiet.map((p) => p[k]).filter((v): v is number => v !== null));
  const baseline = { btc: quietAvg("btc") ?? 0, ada: quietAvg("ada") ?? 0, night: quietAvg("night") };
  const nightMeetings = settled.filter((m) => nightHours(m)?.[WINDOW_HOURS - 1]).length;
  const pathFor = (group: string | null, key: HourKey) =>
    hours.map((h) => {
      const vals = settled
        .filter((m) => group === null || tone(m) === group)
        .map((m) => {
          const a = hoursOf(m, key)?.[WINDOW_HOURS - 1];
          const b = hoursOf(m, key)?.[WINDOW_HOURS + h];
          return a && b ? lr(a, b) : null;
        })
        .filter((v): v is number => v !== null);
      return vals.length ? Math.round(mean(vals) * 100) / 100 : null;
    });
  const toneCount = (g: string, key: HourKey = "btcH") => settled.filter((m) => tone(m) === g && hoursOf(m, key)?.[WINDOW_HOURS - 1]).length;
  const group = (g: string) => ({
    n: toneCount(g),
    nNight: toneCount(g, "nightH"),
    btc: pathFor(g, "btcH"),
    ada: pathFor(g, "adaH"),
    night: pathFor(g, "nightH"),
  });
  const hourly = { hours, profile, baseline, nightMeetings, hawkish: group("hawkish"), dovish: group("dovish"), neutral: group("neutral") };

  // ---- Longer horizons (overlapping windows, Newey–West with lags = horizon)
  const horizons = [1, 5, 20, 60].map((h) => {
    const rows: { rb: number; ra: number; rn: number | null; dy: number; past: number }[] = [];
    for (let i = h; i + h < bdays.length; i++) {
      const a = bdays[i];
      const b = bdays[i + h];
      const p = bdays[i - h];
      rows.push({
        rb: lr(a.btc!, b.btc!),
        ra: lr(a.ada!, b.ada!),
        rn: nightOk(a.d) ? lrMaybe(a.night, b.night) : null,
        dy: 100 * (b.m!.y2! - a.m!.y2!),
        past: 100 * (a.m!.y2! - p.m!.y2!),
      });
    }
    return {
      h,
      btc: fit(rows, (r) => r.rb, [(r) => r.dy], ["d2Y"], h),
      ada: fit(rows, (r) => r.ra, [(r) => r.dy], ["d2Y"], h),
      night: fit(rows, (r) => r.rn, [(r) => r.dy], ["d2Y"], h),
      predictive: fit(rows, (r) => r.rb, [(r) => r.past], ["d2Y past"], h),
    };
  });

  // ---- Rolling relationship (120 trading days)
  const rolling: { d: string; r: number }[] = [];
  for (let i = 120; i <= biz.length; i += 5) {
    const w = biz.slice(i - 120, i);
    rolling.push({ d: w[w.length - 1].d, r: Math.round(corr(w.map((r) => r.rBTC), w.map((r) => r.d2Y)) * 1000) / 1000 });
  }

  // ---- Chart series
  let y2: number | null = null;
  const series = days.map((s) => {
    if (s.m?.y2 !== undefined) y2 = s.m.y2;
    const ids = ctx.nextIds(s, 3);
    return {
      d: s.d,
      btc: s.btc,
      ada: s.ada,
      night: s.night ?? null,
      e: s.n && s.e[s.n] !== undefined ? s.e[s.n] : null,
      hike: s.p?.[2] ?? null,
      cut: s.p?.[0] ?? null,
      path: ids.length === 3 ? Math.round(ids.reduce((sum, id) => sum + s.e[id], 0) * 10) / 10 : null,
      y2,
    };
  });

  const r2 = (v: number | null) => (v === null ? null : Math.round(v * 100) / 100);
  const recentFomc = fomcRows.map((r) => ({ d: r.d, d2Y: r.d2Y, btc: r2(r.rBTC)!, ada: r2(r.rADA)!, night: r2(r.rNIGHT) }));
  const nightFrom = days.find((s) => s.night !== undefined)?.d ?? null;

  return {
    builtAt: data.builtAt,
    sample: {
      from: data.from,
      to: data.to,
      days: cal.length,
      tradingDays: biz.length,
      meetings: settled.length,
      nightFrom,
      nightStatsFrom: NIGHT_STATS_FROM,
      nightDays: cal.filter((r) => r.rNIGHT !== null).length,
    },
    priced: {
      medianBefore: Math.round(median(pBefore) * 1000) / 1000,
      share90: Math.round((pBefore.filter((p) => p >= 0.9).length / Math.max(1, pBefore.length)) * 1000) / 1000,
      medianLocked: median(meetings.map((m) => m.locked ?? 0)),
      curve,
      misses: bigMiss.map((m) => ({ id: m.id, label: m.label, outcome: m.outcome, preE: m.preE, pBefore: m.pBefore })),
    },
    fomc: { btc: fomcBtc, ada: fomcAda, night: fomcNight, placebo, placeboNight, points: recentFomc, meetingFits },
    daily,
    lead,
    hourly,
    horizons,
    rolling,
    series,
    meetings,
  };
}

/** The window a fresh load re-reads: a few days before the shipped history ends. */
export function refreshFrom(history: Dataset) {
  return addDays(history.to, -3);
}
