"use client";

import Link from "next/link";
import PageHeading from "../components/screening/PageHeading";
import { useEffect, useMemo, useState } from "react";
import type { AnalysisResponse, LiveResponse } from "../api/fed-crypto/data";
import type { Reg } from "../lib/fedCrypto/analysis";
import { BarChart, Legend, LineChart, Scatter, TableView, TipRow, type Marker } from "./charts";

const C = {
  btc: "var(--fx-btc)",
  ada: "var(--fx-ada)",
  night: "var(--fx-night)",
  rate: "var(--fx-rate)",
  hawk: "var(--fx-hawk)",
  dove: "var(--fx-dove)",
  hold: "var(--fx-hold)",
};

type Coin = "btc" | "ada" | "night";
const COINS: { v: Coin; label: string }[] = [
  { v: "btc", label: "BTC" },
  { v: "ada", label: "ADA" },
  { v: "night", label: "NIGHT" },
];
const COIN_NAME: Record<Coin, string> = { btc: "Bitcoin", ada: "Cardano", night: "Midnight" };
const coinColor = (c: Coin) => C[c];

const MINUS = "−";
const signed = (v: number, digits = 1) => `${v > 0 ? "+" : v < 0 ? MINUS : ""}${Math.abs(v).toFixed(digits)}`;
const pct = (v: number | null | undefined, digits = 1) => (v === null || v === undefined || !Number.isFinite(v) ? "—" : `${signed(v, digits)}%`);
const bp = (v: number | null | undefined, digits = 0) => (v === null || v === undefined || !Number.isFinite(v) ? "—" : `${signed(v, digits)} bp`);
const prob = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${Math.round(v * 100)}%`);
const pText = (p: number) => (p < 0.001 ? "p < 0.001" : `p = ${p.toFixed(p < 0.01 ? 3 : 2)}`);
const testText = (t: { p: number } | null) => (t ? pText(t.p) : "not enough data");
const usd = (v: number) => (v >= 1000 ? `$${Math.round(v).toLocaleString("en-US")}` : `$${v.toFixed(v < 1 ? 4 : 2)}`);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDate = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}, ${d.slice(0, 4)}`;
const moveName = (bps: number) => (bps === 0 ? "Hold" : `${bps > 0 ? "Hike" : "Cut"} ${Math.abs(bps)}`);
const moveColor = (bps: number) => (bps > 0 ? C.hawk : bps < 0 ? C.dove : C.hold);

function countdown(ms: number, now: number) {
  const left = ms - now;
  if (left <= 0) return "decision out";
  const days = Math.floor(left / 86_400_000);
  const hours = Math.floor((left % 86_400_000) / 3_600_000);
  if (days >= 2) return `in ${days} days`;
  if (days === 1) return `in 1 day ${hours} h`;
  return `in ${hours} h ${Math.floor((left % 3_600_000) / 60_000)} min`;
}

function ago(iso: string, now: number) {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
}

function coef(r: Reg | null, name?: string) {
  if (!r) return null;
  const i = name ? r.names.indexOf(name) : 0;
  return { beta: r.beta[i], t: r.t[i], p: r.p[i], r2: r.r2, n: r.n };
}

function OddsBar({ cut, hold, hike, label }: { cut: number; hold: number; hike: number; label: string }) {
  const parts = [
    { key: "Cut", v: cut, color: C.dove, ink: "#0b0b0b" },
    { key: "Hold", v: hold, color: C.hold, ink: "#0b0b0b" },
    { key: "Hike", v: hike, color: C.hawk, ink: "#ffffff" },
  ];
  return (
    <div className="fx-odds" role="img" aria-label={`${label}: cut ${prob(cut)}, hold ${prob(hold)}, hike ${prob(hike)}`}>
      {parts.map((p) =>
        p.v > 0.004 ? (
          <span key={p.key} style={{ flexGrow: p.v, background: p.color, color: p.ink }} title={`${p.key} ${prob(p.v)}`}>
            {p.v >= 0.12 ? `${p.key} ${prob(p.v)}` : ""}
          </span>
        ) : null
      )}
    </div>
  );
}

function Delta({ last, open }: { last: number; open: number }) {
  const ch = 100 * (last / open - 1);
  return <span className={ch >= 0 ? "fx-up" : "fx-down"}>{`${ch >= 0 ? "▲" : "▼"} ${pct(ch, 2)} · 24h`}</span>;
}

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="fx-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function FedCryptoPage() {
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [live, setLive] = useState<LiveResponse | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const [analysisError, setAnalysisError] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let liveRequest: AbortController | null = null;
    let analysisRequest: AbortController | null = null;
    let analysisCheckedAt = 0;
    let active = true;

    async function loadLive() {
      if (liveRequest || document.hidden) return;
      const controller = new AbortController();
      liveRequest = controller;
      const timeout = window.setTimeout(() => controller.abort(), 28_000);
      try {
        const res = await fetch("/api/fed-crypto/live", { cache: "no-store", signal: controller.signal });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (active) { setLive(data); setLiveError(null); }
      } catch {
        if (active) setLiveError("Live updates unavailable. Retrying shortly.");
      } finally {
        window.clearTimeout(timeout);
        liveRequest = null;
      }
    }

    async function loadAnalysis() {
      if (analysisRequest || document.hidden) return;
      const controller = new AbortController();
      analysisRequest = controller;
      const timeout = window.setTimeout(() => controller.abort(), 62_000);
      try {
        const res = await fetch("/api/fed-crypto/analysis", { signal: controller.signal });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (active) {
          setAnalysis(data);
          setAnalysisError(false);
          analysisCheckedAt = Date.now();
        }
      } catch {
        if (active) setAnalysisError(true);
      } finally {
        window.clearTimeout(timeout);
        analysisRequest = null;
      }
    }

    const slowPeriod = 15 * 60_000;
    const onVisible = () => {
      if (document.hidden) return;
      setNow(Date.now());
      void loadLive();
      if (Date.now() - analysisCheckedAt >= slowPeriod) void loadAnalysis();
    };
    void loadLive();
    void loadAnalysis();
    const fast = window.setInterval(loadLive, 30_000);
    const slow = window.setInterval(loadAnalysis, slowPeriod);
    const tick = window.setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 5_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      liveRequest?.abort();
      analysisRequest?.abort();
      clearInterval(fast);
      clearInterval(slow);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const next = live?.meetings[0];
  const pathTotal = live ? live.meetings.slice(0, 4).reduce((s, m) => s + (m.dist?.e ?? 0), 0) : null;

  return (
    <main className="fx-page">
      <PageHeading
        className="fx-hero"
        poster="ledger"
        kicker="Market notebook · FOMC × crypto"
        title={<>Does crypto trade the Fed, or <i>what people think the Fed will do?</i></>}
      >
        <p className="cs-intro">
          Live Fed-decision odds from Kalshi and Polymarket beside Bitcoin, Cardano and Midnight, and a running analysis of how, and how
          fast, one moves the other. Odds and prices refresh every 30 seconds. The statistics rebuild from the latest data every few hours.
        </p>
        <span className="fx-status">
          <span className={liveError ? "fx-dot off" : "fx-dot"} aria-hidden />
          {liveError ? liveError : live ? `Live · odds and prices ${ago(live.at, now)}` : "Connecting…"}
        </span>
      </PageHeading>

      <section className="fx-live" aria-label="Live">
        <div className="fx-tile wide">
          <div className="fx-tile-label">Next FOMC decision</div>
          {next ? (
            <>
              <div className="fx-tile-value">{next.label}</div>
              <div className="fx-tile-sub">2:00pm ET statement · {countdown(next.decisionMs, now)}</div>
              {next.dist && (
                <>
                  <OddsBar cut={next.dist.cut} hold={next.dist.hold} hike={next.dist.hike} label="Kalshi odds" />
                  <div className="fx-tile-sub">
                    Kalshi · expected move <b>{bp(next.dist.e, 1)}</b>
                    {live?.polymarket?.dist && (
                      <>
                        {" "}
                        · Polymarket: cut {prob(live.polymarket.dist.cut)}, hold {prob(live.polymarket.dist.hold)}, hike {prob(live.polymarket.dist.hike)} (
                        {bp(live.polymarket.dist.e, 1)})
                      </>
                    )}
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="fx-tile-value muted">{liveError ? "Unavailable" : "Loading…"}</div>
          )}
        </div>
        <div className="fx-tile">
          <div className="fx-tile-label">Effective fed funds</div>
          <div className="fx-tile-value">{live?.effr ? `${live.effr.rate.toFixed(2)}%` : "—"}</div>
          <div className="fx-tile-sub">{live?.effr ? `Target ${live.effr.lo.toFixed(2)}–${live.effr.hi.toFixed(2)}% · ${shortDate(live.effr.date)}` : ""}</div>
        </div>
        <div className="fx-tile">
          <div className="fx-tile-label">
            <span className="fx-key-rect" style={{ background: C.btc }} /> Bitcoin
          </div>
          <div className="fx-tile-value">{live?.btc ? usd(live.btc.last) : "—"}</div>
          <div className="fx-tile-sub">{live?.btc && <Delta last={live.btc.last} open={live.btc.open24h} />}</div>
        </div>
        <div className="fx-tile">
          <div className="fx-tile-label">
            <span className="fx-key-rect" style={{ background: C.ada }} /> Cardano
          </div>
          <div className="fx-tile-value">{live?.ada ? usd(live.ada.last) : "—"}</div>
          <div className="fx-tile-sub">{live?.ada && <Delta last={live.ada.last} open={live.ada.open24h} />}</div>
        </div>
        <div className="fx-tile">
          <div className="fx-tile-label">
            <span className="fx-key-rect" style={{ background: C.night }} /> Midnight
          </div>
          <div className="fx-tile-value">{live?.night ? usd(live.night.last) : "—"}</div>
          <div className="fx-tile-sub">{live?.night && <Delta last={live.night.last} open={live.night.open24h} />}</div>
        </div>
      </section>

      {live && live.meetings.length > 1 && (
        <section className="fx-card">
          <h2>The rate path the market is betting on</h2>
          <p className="fx-sub">
            Kalshi&apos;s expected move at each listed meeting, in basis points. Over the next {Math.min(4, live.meetings.length)} meetings that adds up to{" "}
            <b>{bp(pathTotal, 0)}</b>.
          </p>
          <BarChart
            labels={live.meetings.map((m) => m.label)}
            values={live.meetings.map((m) => (m.dist ? Math.round(m.dist.e * 10) / 10 : null))}
            colors={(v) => moveColor(Math.abs(v) < 0.5 ? 0 : v)}
            height={200}
            yFormat={(v) => `${signed(v, 0)}`}
            xTick={(l) => l.replace(/ \d+,/, "")}
            ariaLabel="Expected move at each upcoming FOMC meeting"
            tip={(i) => {
              const m = live.meetings[i];
              return (
                <>
                  <div className="fx-tip-head">{m.label}</div>
                  {m.dist ? (
                    <>
                      <TipRow color={moveColor(m.dist.e)} value={bp(m.dist.e, 1)} label="expected move" kind="dot" />
                      <div className="fx-tip-note">
                        Cut {prob(m.dist.cut)} · Hold {prob(m.dist.hold)} · Hike {prob(m.dist.hike)}
                      </div>
                    </>
                  ) : (
                    <div className="fx-tip-note">No reliable quote</div>
                  )}
                </>
              );
            }}
          />
          <Legend
            items={[
              { color: C.hawk, label: "Hike expected", kind: "rect" },
              { color: C.dove, label: "Cut expected", kind: "rect" },
            ]}
          />
          <TableView
            caption="Kalshi odds by meeting"
            head={["Meeting", "Expected move", "Cut", "Hold", "Hike"]}
            rows={live.meetings.map((m) => [m.label, bp(m.dist?.e, 1), prob(m.dist?.cut), prob(m.dist?.hold), prob(m.dist?.hike)])}
          />
        </section>
      )}

      {analysisError && (
        <section className="fx-card fx-loading" role="status">
          {analysis ? "Couldn’t refresh the analysis. The last result is still visible." : "The analysis couldn’t load."}{" "}
          <button type="button" className="underline" onClick={() => {
            setAnalysisError(false);
            setRefresh(n => n + 1);
          }}>Try again</button>
        </section>
      )}
      {analysis ? <Findings a={analysis} /> : !analysisError && (
        <section className="fx-card fx-loading" role="status">Building the analysis from hourly data…</section>
      )}

      <footer className="fx-foot">
        <p>
          Sources: Kalshi and Polymarket public market data · Coinbase Exchange · OKX and Kraken (Midnight) · U.S. Treasury daily yield curves · Yahoo Finance (Nasdaq-100, ICE dollar
          index) · Federal Reserve Bank of New York (EFFR). Not investment advice.
        </p>
        <p>
          <Link href="/">godisaloli.com</Link>
        </p>
      </footer>
    </main>
  );
}

type Range = "1y" | "2y" | "all";

function Findings({ a }: { a: AnalysisResponse }) {
  const [hover, setHover] = useState<number | null>(null);
  const [range, setRange] = useState<Range>("all");
  const [fomcAsset, setFomcAsset] = useState<Coin>("btc");
  const [pathAsset, setPathAsset] = useState<Coin>("btc");
  const [leadMeasure, setLeadMeasure] = useState<"2y" | "odds">("2y");
  const [leadAsset, setLeadAsset] = useState<Coin>("btc");

  const fomcB = coef(a.fomc.btc);
  const fomcA = coef(a.fomc.ada);
  const fomcN = coef(a.fomc.night);
  const calmB = coef(a.daily.btcCalm);
  const oddsB = coef(a.daily.btcOnE);
  const oddsA = coef(a.daily.adaOnE);
  const oddsN = coef(a.daily.nightOnE);
  const nightBtc = coef(a.daily.nightOnBtc, "BTC");
  const nightAda = coef(a.daily.nightOnAda);
  const nightNdx = coef(a.daily.nightFull, "Nasdaq");
  const nightMeetings = a.hourly.nightMeetings;
  const fullB = a.daily.btcFull;
  const ndx = coef(a.daily.btcOnNdx);
  const adaBeta = coef(a.daily.adaOnBtc, "BTC");
  const decisionFit = coef(a.fomc.meetingFits.btcOnDecision);
  const peak = a.hourly.profile.reduce((best, p) => (p.h > 0 && p.btc > best.btc ? p : best), a.hourly.profile[0]);
  const settle = a.hourly.profile.find((p) => p.h > peak.h && p.btc <= a.hourly.baseline.btc * 1.15)?.h ?? null;

  // ---- history panels
  const series = useMemo(() => {
    const cut = range === "all" ? 0 : Math.max(0, a.series.length - (range === "1y" ? 365 : 730));
    return a.series.slice(cut);
  }, [a.series, range]);
  const base = series.find((s) => s.btc && s.ada);
  const nightBase = series.find((s) => s.night);
  const labels = series.map((s) => shortDate(s.d));
  const markers: Marker[] = useMemo(() => {
    const idx = new Map(series.map((s, i) => [s.d, i]));
    return a.meetings
      .map((m) => {
        const d = new Date(m.decisionMs - 5 * 3_600_000).toISOString().slice(0, 10);
        const i = idx.get(d);
        return i === undefined ? null : { i, color: moveColor(m.outcome), label: `FOMC ${m.label}: ${moveName(m.outcome)}${m.outcome ? " bp" : ""}` };
      })
      .filter((m): m is Marker => m !== null);
  }, [a.meetings, series]);
  const xTick = (l: string, i: number) => {
    const d = series[i].d;
    const prev = series[i - 1]?.d;
    if (prev && prev.slice(0, 7) === d.slice(0, 7)) return null;
    const m = Number(d.slice(5, 7));
    if (range === "all" ? m === 1 || m === 7 : range === "2y" ? m % 3 === 1 : true) return m === 1 ? d.slice(0, 4) : MONTHS[m - 1];
    return null;
  };

  // ---- lead/lag
  const lead = a.lead[`${leadAsset}${leadMeasure === "2y" ? "2Y" : "E"}` as const];
  // The 95% band for a zero correlation depends on how many days the coin has (Midnight's are fewer).
  const band = Math.round((1.96 / Math.sqrt(Math.max(1, lead.find((l) => l.k === 0)?.n ?? 1))) * 1000) / 1000;
  const outside = lead.filter((l) => Math.abs(l.r) > band && l.k !== 0).length;

  // ---- event study
  const hrLabels = a.hourly.hours.map((h) => (h === 0 ? "2pm ET" : `${h > 0 ? "+" : MINUS}${Math.abs(h)}h`));
  const hrTick = (_: string, i: number) => {
    const h = a.hourly.hours[i];
    return h % 6 === 0 ? (h === 0 ? "2pm" : `${h > 0 ? "+" : MINUS}${Math.abs(h)}h`) : null;
  };
  const tones = a.hourly;

  const fomcPoints = a.fomc.points
    .filter((p) => p[fomcAsset] !== null)
    .map((p) => {
      const m = a.meetings.find((x) => new Date(x.decisionMs - 5 * 3_600_000).toISOString().slice(0, 10) === p.d);
      return {
        x: p.d2Y,
        y: p[fomcAsset]!,
        label: m?.label ?? shortDate(p.d),
        note: m ? `${moveName(m.outcome)}${m.outcome ? " bp" : ""} · market had ${prob(m.pBefore)} on it` : undefined,
      };
    });
  const fomcFit = { btc: fomcB, ada: fomcA, night: fomcN }[fomcAsset];
  const calmFit = coef({ btc: a.daily.btcCalm, ada: a.daily.adaCalm, night: a.daily.nightCalm }[fomcAsset]);
  const fitMeanX = fomcPoints.reduce((s, p) => s + p.x, 0) / Math.max(1, fomcPoints.length);
  const fitMeanY = fomcPoints.reduce((s, p) => s + p.y, 0) / Math.max(1, fomcPoints.length);
  // Label the three most extreme days, skipping any that sit close to one already labelled.
  const spanX = Math.max(1, ...fomcPoints.map((p) => Math.abs(p.x)));
  const spanY = Math.max(1, ...fomcPoints.map((p) => Math.abs(p.y)));
  const extremes: string[] = [];
  const picked: { x: number; y: number }[] = [];
  for (const p of [...fomcPoints].sort((p, q) => Math.abs(q.x) / spanX + Math.abs(q.y) / spanY - (Math.abs(p.x) / spanX + Math.abs(p.y) / spanY))) {
    if (picked.length >= 3) break;
    if (picked.some((q) => Math.abs(q.x - p.x) / spanX < 0.25 && Math.abs(q.y - p.y) / spanY < 0.25)) continue;
    picked.push(p);
    extremes.push(p.label);
  }

  const regRows: [string, Reg | null][] = [
    ["BTC on Kalshi next-meeting odds (every day)", a.daily.btcOnE],
    ["ADA on Kalshi next-meeting odds (every day)", a.daily.adaOnE],
    ["BTC on 3-meeting path (since late 2025)", a.daily.btcOnPath],
    ["ADA on 3-meeting path (since late 2025)", a.daily.adaOnPath],
    ["BTC on 2-year yield (trading days)", a.daily.btcOn2Y],
    ["BTC on 2-year yield, FOMC days only", a.fomc.btc],
    ["ADA on 2-year yield, FOMC days only", a.fomc.ada],
    ["BTC on 2-year yield, all other days", a.daily.btcCalm],
    ["BTC on 2-year + Nasdaq + dollar + real 10y", fullB],
    ["ADA on 2-year + Nasdaq + dollar + real 10y", a.daily.adaFull],
    ["ADA on BTC + Kalshi odds", a.daily.adaOnBtc],
    ["NIGHT on Kalshi next-meeting odds (every day)", a.daily.nightOnE],
    ["NIGHT on 3-meeting path", a.daily.nightOnPath],
    ["NIGHT on 2-year yield (trading days)", a.daily.nightOn2Y],
    ["NIGHT on 2-year yield, FOMC days only", a.fomc.night],
    ["NIGHT on 2-year yield, all other days", a.daily.nightCalm],
    ["NIGHT on 2-year + Nasdaq + dollar + real 10y", a.daily.nightFull],
    ["NIGHT on BTC + Kalshi odds", a.daily.nightOnBtc],
    ["NIGHT on ADA", a.daily.nightOnAda],
  ];

  return (
    <>
      {!a.fresh && (
        <p className="fx-warn" role="status">
          ⚠ Showing the stored history through {shortDate(a.sample.to)}: a live source didn&apos;t answer ({a.note}). It retries in a couple of minutes.
        </p>
      )}

      <section className="fx-answer" aria-labelledby="answer">
        <h2 id="answer">The short answer</h2>
        <div className="fx-stats">
          <div className="fx-stat">
            <div className="fx-stat-value">{prob(a.priced.medianBefore)}</div>
            <p>
              Median odds the market gave the Fed&apos;s <em>actual</em>{" "}decision just before 2pm, across {a.sample.meetings} meetings. In{" "}
              {prob(a.priced.share90)} of them it was 90%+. The decision is old news when it lands.
            </p>
          </div>
          <div className="fx-stat">
            <div className="fx-stat-value">{oddsB ? `${(oddsB.r2 * 100).toFixed(1)}%` : "—"}</div>
            <p>
              Share of Bitcoin&apos;s daily moves explained by shifts in those odds ({oddsA ? `${(oddsA.r2 * 100).toFixed(1)}%` : "—"} for Cardano,{" "}
              {oddsN ? `${(oddsN.r2 * 100).toFixed(1)}%` : "—"} for Midnight). Day to day, Fed betting barely registers in crypto.
            </p>
          </div>
          <div className="fx-stat">
            <div className="fx-stat-value">{fomcB ? pct(fomcB.beta * 10, 1) : "—"}</div>
            <p>
              Bitcoin&apos;s move per 10 bp hawkish jump in the 2-year yield <em>on FOMC days</em>{" "}({fomcA ? pct(fomcA.beta * 10, 1) : "—"} for Cardano,{" "}
              {fomcN ? `${pct(fomcN.beta * 10, 1)} for Midnight over ${fomcN.n} meetings` : "too few meetings yet for Midnight"}). What moves crypto is news about the
              path: the dots, the press conference.
            </p>
          </div>
          <div className="fx-stat">
            <div className="fx-stat-value">
              {peak.h}–{settle ?? "?"} h
            </div>
            <p>
              How long crypto takes to digest it. Hourly volatility runs about {(peak.btc / a.hourly.baseline.btc).toFixed(1)}× normal in the hours after the statement
              and is back to normal by hour {settle ?? "?"}. The hours before the statement are no busier than usual.
            </p>
          </div>
        </div>
        <div className="fx-prose">
          <p>
            <b>So, is the market forward-looking?</b>{" "}Thoroughly, about the decision itself. Kalshi traders had the eventual outcome at 80%+ for a median of{" "}
            {a.priced.medianLocked} days before each meeting
            {a.priced.misses.length > 0 && (
              <>
                , and only {a.priced.misses.length === 1 ? "one meeting" : `${a.priced.misses.length} meetings`} came in under 75%:{" "}
                {a.priced.misses.map((m) => `${m.label} (${moveName(m.outcome)} bp at ${prob(m.pBefore)})`).join(", ")}
              </>
            )}
            . So crypto has nothing left to react to in the decision itself: across meetings, the size of the actual move explains{" "}
            {decisionFit ? `${(decisionFit.r2 * 100).toFixed(0)}%` : "—"}{" "}of Bitcoin&apos;s next-day return
            {decisionFit ? ` (${pText(decisionFit.p)})` : ""}. It reacts to what the meeting changes about <em>future</em>{" "}meetings, priced within a few hours,
            through the same channel as tech stocks.
          </p>
          <p>
            <b>Does it go by what people believe the Fed will do?</b>{" "}Only on Fed days. On FOMC days a hawkish repricing of the path knocks crypto down (
            {fomcB ? `${pct(fomcB.beta * 10)} BTC per +10 bp, t = ${signed(fomcB.t, 1)}, R² ${fomcB.r2.toFixed(2)}` : "—"}). On every other day the same
            yield move comes with {calmB && calmB.beta > 0 ? "a slightly positive" : "no reliable"} crypto move (
            {calmB ? `${pct(calmB.beta * 10, 2)} per +10 bp, ${pText(calmB.p)}` : "—"}), because yields that day are reacting to jobs, inflation or growth news that
            is often good for risk assets too. The sign of &ldquo;rates vs crypto&rdquo; depends on <em>why</em>{" "}rates moved.
            {a.fomc.placebo !== null && (
              <>
                {" "}
                A placebo check agrees: random sets of {a.fomc.points.length} ordinary days produce an FOMC-sized negative slope only {prob(a.fomc.placebo)} of the
                time.
              </>
            )}
          </p>
          <p>
            <b>The broad &ldquo;monetary policy drives crypto&rdquo; story is weaker than it feels.</b>{" "}Over 20- and 60-day windows the 2-year yield explains{" "}
            {a.horizons
              .filter((h) => h.h >= 20)
              .map((h) => `${((h.btc?.r2 ?? 0) * 100).toFixed(0)}%`)
              .join(" and ")}{" "}
            of Bitcoin&apos;s move. The Nasdaq alone explains {ndx ? `${(ndx.r2 * 100).toFixed(0)}%` : "—"} of daily moves, and once it is in the regression the 2-year
            adds nothing. In this sample the crypto bear market began in autumn 2025, while the Fed was still <em>cutting</em>, months before hike odds appeared.
          </p>
          <p>
            <b>Where Midnight fits.</b>{" "}NIGHT has traded since {a.sample.nightFrom ? shortDate(a.sample.nightFrom) : "December 2025"}; its statistics start{" "}
            {shortDate(a.sample.nightStatsFrom)}, after two weeks of listing price discovery, which leaves {nightMeetings} Fed meetings.
            {fomcN && (
              <>
                {" "}
                On those days it moved {pct(fomcN.beta * 10)} per +10 bp of 2-year yield
                {fomcA && fomcB && fomcN.beta < Math.min(fomcA.beta, fomcB.beta) ? ", the steepest of the three" : ""}. But NIGHT is so volatile that random sets of {fomcN.n} ordinary days produce a slope that steep {a.fomc.placeboNight !== null ? prob(a.fomc.placeboNight) : "—"} of the time, so this is
                a hint, not a finding.
              </>
            )}{" "}
            Day to day, Fed odds explain {oddsN ? `${(oddsN.r2 * 100).toFixed(1)}%` : "—"} of its moves. It follows the Nasdaq ({nightNdx ? `${signed(nightNdx.beta, 2)}% per 1%` : "—"})
            and only loosely follows Bitcoin ({nightBtc ? `${nightBtc.beta.toFixed(2)}×, R² ${nightBtc.r2.toFixed(2)}` : "—"}) or Cardano (R²{" "}
            {nightAda ? nightAda.r2.toFixed(2) : "—"}). Most of what moves it is its own story.
          </p>
        </div>
      </section>

      <section className="fx-card">
        <div className="fx-card-head">
          <div>
            <h2>Expectations and prices, day by day</h2>
            <p className="fx-sub">
              Every reading is taken at 4pm ET so all three panels line up. Ticks along the top of the middle panel mark FOMC decisions. Hover for values; arrow
              keys step through days.
            </p>
          </div>
          <Seg
            label="Range"
            value={range}
            onChange={setRange}
            options={[
              { v: "1y", label: "1 year" },
              { v: "2y", label: "2 years" },
              { v: "all", label: `All (since ${a.sample.from.slice(0, 4)})` },
            ]}
          />
        </div>
        <h3 className="fx-panel-title">
          Prices indexed to 100 on {base ? shortDate(base.d) : "—"}
          {nightBase && base && nightBase.d !== base.d ? ` (Midnight on ${shortDate(nightBase.d)}, its first day of trading)` : ""}, log scale
        </h3>
        <Legend
          items={[
            { color: C.btc, label: "Bitcoin" },
            { color: C.ada, label: "Cardano" },
            { color: C.night, label: "Midnight" },
          ]}
        />
        <LineChart
          labels={labels}
          series={[
            { key: "btc", label: "Bitcoin", color: C.btc, values: series.map((s) => (s.btc && base?.btc ? (100 * s.btc) / base.btc : null)) },
            { key: "ada", label: "Cardano", color: C.ada, values: series.map((s) => (s.ada && base?.ada ? (100 * s.ada) / base.ada : null)) },
            { key: "night", label: "Midnight", color: C.night, values: series.map((s) => (s.night && nightBase?.night ? (100 * s.night) / nightBase.night : null)) },
          ]}
          log
          height={230}
          yFormat={(v) => String(Math.round(v))}
          tipFormat={(v, s) => {
            const i = hover ?? 0;
            const price = series[i]?.[s.key as Coin];
            return `${Math.round(v)}${price ? ` · ${usd(price)}` : ""}`;
          }}
          xTick={xTick}
          showXAxis={false}
          hover={hover}
          setHover={setHover}
          ariaLabel="Bitcoin, Cardano and Midnight indexed prices"
        />
        <h3 className="fx-panel-title">Expected move at the next meeting, basis points (Kalshi)</h3>
        <LineChart
          labels={labels}
          series={[{ key: "e", label: "expected move", color: C.rate, values: series.map((s) => s.e), area: true }]}
          zero
          height={150}
          yFormat={(v) => signed(v, 0)}
          tipFormat={(v) => {
            const s = series[hover ?? 0];
            return `${bp(v, 1)} (cut ${prob(s?.cut)}, hike ${prob(s?.hike)})`;
          }}
          xTick={xTick}
          showXAxis={false}
          markers={markers}
          hover={hover}
          setHover={setHover}
          ariaLabel="Expected move at the next FOMC meeting"
        />
        <h3 className="fx-panel-title">2-year Treasury yield, % (the market&apos;s read of the whole path)</h3>
        <LineChart
          labels={labels}
          series={[{ key: "y2", label: "2-year yield", color: C.rate, values: series.map((s) => s.y2) }]}
          height={150}
          yFormat={(v) => v.toFixed(1)}
          tipFormat={(v) => `${v.toFixed(2)}%`}
          xTick={xTick}
          hover={hover}
          setHover={setHover}
          ariaLabel="Two-year Treasury yield"
        />
        <Legend
          items={[
            { color: C.hawk, label: "FOMC hike", kind: "rect" },
            { color: C.dove, label: "FOMC cut", kind: "rect" },
            { color: C.hold, label: "FOMC hold", kind: "rect" },
          ]}
        />
        <TableView
          caption="Monthly readings (last day of each month, 4pm ET)"
          head={["Date", "BTC", "ADA", "NIGHT", "Expected next move", "P(cut)", "P(hike)", "2-year"]}
          rows={a.series
            .filter((s, i, arr) => i === arr.length - 1 || arr[i + 1].d.slice(0, 7) !== s.d.slice(0, 7))
            .map((s) => [s.d, s.btc ? usd(s.btc) : "—", s.ada ? usd(s.ada) : "—", s.night ? usd(s.night) : "—", bp(s.e, 1), prob(s.cut), prob(s.hike), s.y2 ? `${s.y2.toFixed(2)}%` : "—"])}
        />
      </section>

      <div className="fx-grid2">
        <section className="fx-card">
          <h2>How far ahead the decision is priced</h2>
          <p className="fx-sub">
            Average Kalshi probability on what the Fed eventually did, by days before the statement. Before late 2025 Kalshi listed each meeting only about six weeks
            ahead, so the left edge thins out.
          </p>
          <LineChart
            labels={a.priced.curve.map((c) => (c.k === 0 ? "Just before 2pm" : `${c.k} days before`)).reverse()}
            series={[{ key: "p", label: "probability on the eventual outcome", color: C.rate, values: a.priced.curve.map((c) => c.p * 100).reverse(), area: true }]}
            height={220}
            yDomain={[0, 100]}
            yFormat={(v) => `${Math.round(v)}%`}
            tipFormat={(v) => `${v.toFixed(0)}%`}
            refs={[{ y: 80, label: "80%" }]}
            xTick={(l) => {
              const k = l === "Just before 2pm" ? 0 : Number(l.split(" ")[0]);
              return k % 10 === 0 ? (k === 0 ? "2pm" : `−${k}d`) : null;
            }}
            hover={null}
            setHover={() => {}}
            ariaLabel="Average probability on the eventual outcome by days before the meeting"
          />
          <TableView
            caption="Average probability on the eventual decision"
            head={["Days before", "Probability", "Meetings"]}
            rows={a.priced.curve.filter((c) => c.k % 5 === 0).map((c) => [c.k, prob(c.p), c.n])}
          />
        </section>

        <section className="fx-card">
          <div className="fx-card-head">
            <div>
              <h2>Fed days: a hawkish path hurts</h2>
              <p className="fx-sub">Each dot is one FOMC day: the 2-year yield&apos;s move against the coin&apos;s 4pm-to-4pm return.</p>
            </div>
            <Seg label="Coin" value={fomcAsset} onChange={setFomcAsset} options={COINS} />
          </div>
          <Scatter
            points={fomcPoints}
            color={coinColor(fomcAsset)}
            fit={fomcFit ? { slope: fomcFit.beta, intercept: fitMeanY - fomcFit.beta * fitMeanX, label: `${pct(fomcFit.beta * 10)} per +10 bp` } : undefined}
            xFormat={(v) => signed(v, 0)}
            yFormat={(v) => `${signed(v, 0)}%`}
            xTitle="2-year yield change on the day (bp)"
            yTitle={`${COIN_NAME[fomcAsset]} return`}
            callouts={extremes}
            height={290}
            ariaLabel="FOMC-day 2-year yield change against crypto return"
          />
          <Legend
            items={[
              { color: coinColor(fomcAsset), label: "One FOMC day", kind: "dot" },
              { color: "var(--fx-ink-2)", label: fomcFit ? `Fitted line: ${pct(fomcFit.beta * 10)} per +10 bp` : "Fitted line" },
            ]}
          />
          <p className="fx-note">
            {fomcFit && (
              <>
                Slope {pct(fomcFit.beta * 10)} per +10 bp, t = {signed(fomcFit.t, 2)}, {pText(fomcFit.p)}, R² {fomcFit.r2.toFixed(2)}, n = {fomcFit.n} (robust errors). On
                non-FOMC days: {calmFit ? `${pct(calmFit.beta * 10, 2)} per +10 bp, ${pText(calmFit.p)}` : "—"}.
                {fomcAsset === "night" && (
                  <>
                    {" "}
                    Midnight has only {fomcFit.n} Fed days since it listed, too few for robust errors to be trusted: the placebo check (random sets of {fomcFit.n} ordinary
                    days give a slope this steep {a.fomc.placeboNight !== null ? prob(a.fomc.placeboNight) : "—"} of the time) is the fairer test.
                  </>
                )}
              </>
            )}
          </p>
          <TableView
            caption="FOMC days"
            head={["Date", "2-year change", "BTC", "ADA", "NIGHT"]}
            rows={a.fomc.points.map((p) => [p.d, bp(p.d2Y), pct(p.btc, 2), pct(p.ada, 2), pct(p.night, 2)])}
          />
        </section>
      </div>

      <div className="fx-grid2">
        <section className="fx-card">
          <h2>Hour by hour: when crypto reacts</h2>
          <p className="fx-sub">
            Average size of each hour&apos;s move (absolute % change) across {a.sample.meetings} meetings ({nightMeetings} for Midnight), from a day before the 2pm
            statement to a day after. Dashed lines are the normal hourly level.
          </p>
          <Legend
            items={[
              { color: C.btc, label: "Bitcoin" },
              { color: C.ada, label: "Cardano" },
              { color: C.night, label: "Midnight" },
              {
                color: "var(--fx-ink-2)",
                label: `Normal hour: BTC ${a.hourly.baseline.btc.toFixed(2)}%, ADA ${a.hourly.baseline.ada.toFixed(2)}%${
                  a.hourly.baseline.night !== null ? `, NIGHT ${a.hourly.baseline.night.toFixed(2)}%` : ""
                }`,
                kind: "dash",
              },
            ]}
          />
          <LineChart
            labels={hrLabels}
            series={[
              { key: "btc", label: "Bitcoin", color: C.btc, values: a.hourly.profile.map((p) => p.btc) },
              { key: "ada", label: "Cardano", color: C.ada, values: a.hourly.profile.map((p) => p.ada) },
              { key: "night", label: "Midnight", color: C.night, values: a.hourly.profile.map((p) => p.night) },
            ]}
            refs={[
              { y: a.hourly.baseline.btc, label: "" },
              { y: a.hourly.baseline.ada, label: "" },
              ...(a.hourly.baseline.night !== null ? [{ y: a.hourly.baseline.night, label: "" }] : []),
            ]}
            zero
            height={220}
            yFormat={(v) => `${v.toFixed(1)}%`}
            tipFormat={(v) => `${v.toFixed(2)}%`}
            xTick={hrTick}
            hover={null}
            setHover={() => {}}
            ariaLabel="Average absolute hourly return around FOMC statements"
          />
          <TableView
            caption="Average absolute hourly move around the statement"
            head={["Hour", "BTC", "ADA", "NIGHT"]}
            rows={a.hourly.profile.map((p, i) => [hrLabels[i], `${p.btc.toFixed(2)}%`, `${p.ada.toFixed(2)}%`, p.night === null ? "—" : `${p.night.toFixed(2)}%`])}
          />
        </section>

        <section className="fx-card">
          <div className="fx-card-head">
            <div>
              <h2>Hawkish vs dovish meetings</h2>
              <p className="fx-sub">
                Average return from 1pm ET, grouped by the 2-year yield&apos;s move that day (±5 bp). Few meetings per group, so read the shape more than the level.
              </p>
            </div>
            <Seg label="Coin" value={pathAsset} onChange={setPathAsset} options={COINS} />
          </div>
          <Legend
            items={[
              { color: C.hawk, label: `Hawkish (n=${pathAsset === "night" ? tones.hawkish.nNight : tones.hawkish.n})` },
              { color: C.dove, label: `Dovish (n=${pathAsset === "night" ? tones.dovish.nNight : tones.dovish.n})` },
              { color: C.hold, label: `Neither (n=${pathAsset === "night" ? tones.neutral.nNight : tones.neutral.n})` },
            ]}
          />
          <LineChart
            labels={hrLabels}
            series={[
              { key: "hawk", label: "Hawkish", color: C.hawk, values: tones.hawkish[pathAsset] },
              { key: "dove", label: "Dovish", color: C.dove, values: tones.dovish[pathAsset] },
              { key: "neutral", label: "Neither", color: C.hold, values: tones.neutral[pathAsset] },
            ]}
            zero
            endLabels
            height={240}
            yFormat={(v) => `${signed(v, 0)}%`}
            tipFormat={(v) => pct(v, 2)}
            xTick={hrTick}
            hover={null}
            setHover={() => {}}
            ariaLabel="Average cumulative return around FOMC statements by meeting tone"
          />
          {pathAsset === "night" && (
            <p className="fx-note">
              Midnight has only {tones.hawkish.nNight + tones.dovish.nNight + tones.neutral.nNight} meetings since it listed, so each line is one to a few meetings, not an
              average to lean on.
            </p>
          )}
          <TableView
            caption="Average cumulative return from 1pm ET"
            head={["Hour", "Hawkish", "Dovish", "Neither"]}
            rows={a.hourly.hours.map((_, i) => [hrLabels[i], pct(tones.hawkish[pathAsset][i], 2), pct(tones.dovish[pathAsset][i], 2), pct(tones.neutral[pathAsset][i], 2)])}
          />
        </section>
      </div>

      <section className="fx-card">
        <div className="fx-card-head">
          <div>
            <h2>Who moves first?</h2>
            <p className="fx-sub">
              Correlation between the coin&apos;s return on day <i>t</i>{" "}and the rate measure&apos;s change on day <i>t + k</i>. Bars to the right mean crypto moved{" "}
              <em>before</em>{" "}expectations did; bars to the left mean crypto lagged. Dashed lines are the 95% noise band.
            </p>
          </div>
          <div className="fx-controls">
            <Seg
              label="Rate measure"
              value={leadMeasure}
              onChange={setLeadMeasure}
              options={[
                { v: "2y", label: "2-year yield" },
                { v: "odds", label: "Kalshi odds" },
              ]}
            />
            <Seg label="Coin" value={leadAsset} onChange={setLeadAsset} options={COINS} />
          </div>
        </div>
        <BarChart
          labels={lead.map((l) => `k = ${l.k}`)}
          values={lead.map((l) => l.r)}
          colors={() => coinColor(leadAsset)}
          refs={[
            { y: band, label: "95% band" },
            { y: -band, label: " " },
          ]}
          height={220}
          highlight={10}
          yFormat={(v) => signed(v, 2)}
          xTick={(_, i) => {
            const k = lead[i].k;
            return k % 5 === 0 ? (k === 0 ? "same day" : `${k > 0 ? "+" : MINUS}${Math.abs(k)}d`) : null;
          }}
          ariaLabel="Lead-lag correlations"
          tip={(i) => (
            <>
              <div className="fx-tip-head">
                {lead[i].k === 0 ? "Same day" : lead[i].k > 0 ? `Crypto ${lead[i].k} day${lead[i].k > 1 ? "s" : ""} before` : `Crypto ${-lead[i].k} day${lead[i].k < -1 ? "s" : ""} after`}
              </div>
              <TipRow color={coinColor(leadAsset)} value={signed(lead[i].r, 3)} label={`correlation (n=${lead[i].n})`} kind="dot" />
            </>
          )}
        />
        <p className="fx-note">
          {outside === 0 ? "No lead or lag escapes the noise band. " : `${outside} of 20 leads/lags poke past the band, about what chance alone produces (1 in 20). `}Formal
          tests on Bitcoin, the longest series (do the previous five days add anything?): past 2-year moves → today&apos;s BTC, {testText(a.lead.ratesThenCrypto)}; past Kalshi odds → today&apos;s BTC,{" "}
          {testText(a.lead.expThenCrypto)}; past BTC → today&apos;s 2-year, {testText(a.lead.cryptoThenRates)}.{" "}
          {[a.lead.ratesThenCrypto, a.lead.expThenCrypto, a.lead.cryptoThenRates].every((x) => x && x.p > 0.05)
            ? "None is significant: whatever crypto takes from the Fed, it takes the same day."
            : "At least one is below 0.05 at the moment, so a lagged channel is worth watching."}
        </p>
        <TableView caption="Lead/lag correlations" head={["k (days)", "Correlation", "n"]} rows={lead.map((l) => [signed(l.k, 0) || "0", signed(l.r, 3), l.n])} />
      </section>

      <div className="fx-grid2">
        <section className="fx-card">
          <h2>Is the link stable?</h2>
          <p className="fx-sub">Correlation of daily BTC returns with 2-year yield changes over a rolling 120 trading days.</p>
          <LineChart
            labels={a.rolling.map((r) => shortDate(r.d))}
            series={[{ key: "r", label: "rolling correlation", color: C.btc, values: a.rolling.map((r) => r.r) }]}
            zero
            height={210}
            yDomain={[-0.5, 0.5]}
            yFormat={(v) => signed(v, 1)}
            tipFormat={(v) => signed(v, 2)}
            xTick={(_, i) => {
              const d = a.rolling[i].d;
              const p = a.rolling[i - 1]?.d;
              return !p || p.slice(0, 4) !== d.slice(0, 4) ? d.slice(0, 4) : null;
            }}
            hover={null}
            setHover={() => {}}
            ariaLabel="Rolling correlation between BTC and the 2-year yield"
          />
          <p className="fx-note">
            It swings between positive (rates up with good-news risk appetite) and negative (rates up because the Fed turned hawkish). A single &ldquo;crypto vs rates&rdquo;
            number averages over two opposite stories.
          </p>
          <TableView caption="Rolling correlation" head={["Window ends", "Correlation"]} rows={a.rolling.map((r) => [r.d, signed(r.r, 3)])} />
        </section>

        <section className="fx-card">
          <h2>Longer horizons</h2>
          <p className="fx-sub">
            BTC&apos;s return over <i>h</i>{" "}trading days on the 2-year yield&apos;s change over the same days, and on the <em>previous</em> <i>h</i>{" "}days (does a rate move
            predict the next stretch?). Overlapping windows, Newey–West errors.
          </p>
          <div className="fx-table-wrap">
            <table className="fx-table">
              <thead>
                <tr>
                  <th scope="col">Horizon</th>
                  <th scope="col">Same window: % per +10 bp</th>
                  <th scope="col">R²</th>
                  <th scope="col">Predictive: % per +10 bp</th>
                  <th scope="col">R²</th>
                </tr>
              </thead>
              <tbody>
                {a.horizons.map((h) => (
                  <tr key={h.h}>
                    <td>{h.h === 1 ? "1 day" : `${h.h} days`}</td>
                    <td>{h.btc ? `${pct(h.btc.beta[0] * 10, 2)} (t ${signed(h.btc.t[0], 1)})` : "—"}</td>
                    <td>{h.btc ? h.btc.r2.toFixed(3) : "—"}</td>
                    <td>{h.predictive ? `${pct(h.predictive.beta[0] * 10, 2)} (t ${signed(h.predictive.t[0], 1)})` : "—"}</td>
                    <td>{h.predictive ? h.predictive.r2.toFixed(3) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fx-note">
            The 60-day predictive row is the one hint of a slow liquidity channel, but 60-day windows give only a dozen or so independent observations in this sample. Treat it
            as a lead to watch, not a finding.
          </p>
        </section>
      </div>

      <section className="fx-card">
        <h2>The regressions</h2>
        <p className="fx-sub">
          4pm-to-4pm log returns in %, rate changes in bp. Coefficients are % per +1 bp (hawkish). Newey–West errors (5 lags) on daily data, robust errors on FOMC-day subsets.
          Sample {shortDate(a.sample.from)} to {shortDate(a.sample.to)}: {a.sample.days.toLocaleString()} days, {a.sample.tradingDays} trading days. Midnight rows start{" "}
          {shortDate(a.sample.nightStatsFrom)} ({a.sample.nightDays} days).
        </p>
        <div className="fx-table-wrap">
          <table className="fx-table">
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Coefficients (t)</th>
                <th scope="col">R²</th>
                <th scope="col">n</th>
              </tr>
            </thead>
            <tbody>
              {regRows.map(([name, r]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{r ? r.names.map((n, i) => `${n} ${signed(r.beta[i], 3)} (${signed(r.t[i], 1)})`).join(" · ") : "not enough data"}</td>
                  <td>{r ? r.r2.toFixed(3) : "—"}</td>
                  <td>{r ? r.n : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="fx-card">
        <h2>Every meeting</h2>
        <div className="fx-table-wrap">
          <table className="fx-table nowrap">
            <thead>
              <tr>
                <th scope="col">Meeting</th>
                <th scope="col">Decision</th>
                <th scope="col">Priced just before</th>
                <th scope="col">Locked in (80%+)</th>
                <th scope="col">Surprise</th>
                <th scope="col">2-year that day</th>
                <th scope="col">BTC, 1pm → next day</th>
                <th scope="col">ADA, 1pm → next day</th>
                <th scope="col">NIGHT, 1pm → next day</th>
              </tr>
            </thead>
            <tbody>
              {[...a.meetings].reverse().map((m) => (
                <tr key={m.id}>
                  <td>{m.label}</td>
                  <td>
                    <span className="fx-key-rect" style={{ background: moveColor(m.outcome) }} /> {moveName(m.outcome)}
                    {m.outcome ? " bp" : ""}
                  </td>
                  <td>{prob(m.pBefore)}</td>
                  <td>{m.locked === null ? "never" : m.locked === 0 ? "at the end" : `${m.locked} days`}</td>
                  <td>{m.preE === null ? "—" : bp(m.outcome - m.preE, 1)}</td>
                  <td>{bp(m.d2Y)}</td>
                  <td>{pct(m.btc, 2)}</td>
                  <td>{pct(m.ada, 2)}</td>
                  <td>{pct(m.night, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="fx-grid2">
        <section className="fx-card fx-prose">
          <h2>What else matters</h2>
          <ul>
            <li>
              <b>Surprise, not decision.</b>{" "}Markets move on the gap between what happened and what was priced. With the decision {prob(a.priced.medianBefore)}{" "}priced, the
              information is in the statement, the dot plot and the press conference. That is why the 2-year yield&apos;s move on the day, not the rate change, is the
              shock to watch.
            </li>
            <li>
              <b>Why rates moved.</b>{" "}A yield jump after a hot jobs report and a yield jump after a hawkish Powell are different events for risk assets. Pooled together they
              cancel, which is why the all-days correlation is near zero.
            </li>
            <li>
              <b>Equities are the transmission belt.</b>{" "}Bitcoin moves {ndx ? signed(ndx.beta, 2) : "—"}% per 1% on the Nasdaq-100 (R² {ndx ? ndx.r2.toFixed(2) : "—"}), and the
              Fed effect mostly travels through it. The dollar matters too: a 1% stronger dollar index comes with{" "}
              {fullB ? `${pct(fullB.beta[fullB.names.indexOf("Dollar")], 1)}` : "—"} on BTC, holding the rest fixed.
            </li>
            <li>
              <b>Cardano is leveraged Bitcoin.</b>{" "}ADA moves about {adaBeta ? adaBeta.beta.toFixed(2) : "—"}× BTC (R² {adaBeta ? adaBeta.r2.toFixed(2) : "—"}). Once BTC is
              in the regression, Fed odds add nothing to ADA. Its bigger FOMC-day reaction is that beta, not a separate rate story.
            </li>
            <li>
              <b>Midnight runs on its own clock.</b>{" "}NIGHT is a year old, and Bitcoin explains only{" "}
              {nightBtc ? `${(nightBtc.r2 * 100).toFixed(0)}%` : "—"}{" "}of its daily moves (Cardano {nightAda ? `${(nightAda.r2 * 100).toFixed(0)}%` : "—"}). Token-specific
              supply and news dominate: the staged release of its airdropped supply, new exchange listings, and Cardano-ecosystem and privacy-chain headlines. Its normal hour
              is already about {a.hourly.baseline.night !== null ? (a.hourly.baseline.night / a.hourly.baseline.btc).toFixed(0) : "—"}× Bitcoin&apos;s, so Fed-day effects
              need many more meetings to show through the noise.
            </li>
            <li>
              <b>Crypto&apos;s own cycle.</b>{" "}ETF flows, halving-cycle timing, leverage flushes and regulation drive most of the variance. Daily R² against rates is near zero;
              against the Nasdaq, about {ndx ? (ndx.r2 * 100).toFixed(0) : "—"}%. Even with the Nasdaq, the dollar and real yields together, about{" "}
              {fullB ? `${Math.round(100 - fullB.r2 * 100)}%` : "—"}{" "}of daily Bitcoin variance is left to crypto&apos;s own story.
            </li>
            <li>
              <b>Global liquidity and other central banks.</b>{" "}The Fed is not the only tap: BoJ moves (the August 2024 yen carry unwind), Treasury cash balances and the Fed&apos;s
              balance sheet change dollar liquidity without any rate decision.
            </li>
            <li>
              <b>Who sets the odds.</b>{" "}Polymarket settles in crypto and its traders overlap with crypto holders. Kalshi is a regulated U.S. exchange paid in dollars. When they
              disagree, that is information. Both were thin in 2023.
            </li>
          </ul>
        </section>

        <section className="fx-card fx-prose">
          <h2>Method and caveats</h2>
          <ul>
            <li>
              <b>Expectations.</b>{" "}Each Kalshi &ldquo;Fed decision&rdquo; contract (cut 50+, cut 25, hold, hike 25, hike 50+) is read hourly. A bucket&apos;s price is its
              bid/ask midpoint when the spread is under 25¢, else the last trade; the buckets are normalized to sum to one. Expected move = Σ probability × bp.
            </li>
            <li>
              <b>Changes.</b>{" "}A daily change in expectations is always for the same meeting (the one that was next the day before). On decision day that meeting&apos;s value
              becomes what the Fed actually did, so the change that day is the surprise.
            </li>
            <li>
              <b>Timing.</b>{" "}Every series is sampled at 4pm ET (Coinbase hourly candles for BTC and ADA, OKX NIGHT/USDT for Midnight with Kraken NIGHT/USD as the live
              fallback, Kalshi hourly quotes; Treasury yields are end of day). The statement lands at 2pm, inside the same 4pm-to-4pm window.
            </li>
            <li>
              <b>Sample.</b>{" "}Kalshi&apos;s Fed markets start in April 2023, so this is {a.sample.meetings} meetings over about{" "}
              {Math.round((Date.parse(a.sample.to) - Date.parse(a.sample.from)) / 3.15e10)} years: one late hike, a long hold, a cutting cycle and a 2026 hiking
              cycle. It contains only one genuine decision surprise (September 2024), so the reaction to <em>decision</em>{" "}surprises can&apos;t be pinned down. The FOMC-day
              result holds after dropping the two largest days. Midnight listed on {a.sample.nightFrom ? shortDate(a.sample.nightFrom) : "Dec 9, 2025"} and its first two weeks
              swung about 23% a day, so its statistics start {shortDate(a.sample.nightStatsFrom)}; its charts show prices from listing.
            </li>
            <li>
              <b>Statistics.</b>{" "}OLS with Newey–West (daily) or heteroskedasticity-robust (meeting-level) errors, cross-checked against statsmodels. Tests are
              two-sided, at normal critical values. With many tests on one page, expect about one in twenty to look &ldquo;significant&rdquo; by chance.
            </li>
          </ul>
          <p className="fx-note">
            Analysis built {new Date(a.builtAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. Data through {shortDate(a.sample.to)} at 4pm ET.
          </p>
        </section>
      </div>
    </>
  );
}
