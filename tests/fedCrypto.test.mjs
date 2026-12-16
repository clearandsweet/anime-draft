import assert from 'node:assert/strict';
import test from 'node:test';
import { bucketBps } from '../app/lib/fedCrypto/sources.ts';
import { buildDataset, distribution, mergeDatasets } from '../app/lib/fedCrypto/sample.ts';
import { chi2Sf, ols } from '../app/lib/fedCrypto/stats.ts';
import { addDays, etDate, etInstant } from '../app/lib/fedCrypto/time.ts';
import { analyze } from '../app/lib/fedCrypto/analysis.ts';

const close = (a, b, tol = 1e-5) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('outcome bucket titles map to basis points', () => {
  assert.equal(bucketBps('Cut >25bps'), -50);
  assert.equal(bucketBps('Cut 25bps'), -25);
  assert.equal(bucketBps('Fed maintains rate'), 0);
  assert.equal(bucketBps('No change'), 0);
  assert.equal(bucketBps('Hike 25bps'), 25);
  assert.equal(bucketBps('Hike >25bps'), 50);
  assert.equal(bucketBps('Hike >50bps'), 75);
  assert.equal(bucketBps('50+ bps decrease'), -50);
  assert.equal(bucketBps('25+ bps increase'), 25);
  assert.equal(bucketBps('Something else'), null);
});

test('distribution normalizes prices and uses tight mids', () => {
  const d = distribution([
    { bps: -25, title: '', bid: 0.0, ask: 0.02, last: 0.01 },
    { bps: 0, title: '', bid: 0.18, ask: 0.2, last: 0.2 },
    { bps: 25, title: '', bid: 0.78, ask: 0.8, last: 0.79 },
  ]);
  const sum = 0.01 + 0.19 + 0.79;
  close(d.cut, 0.01 / sum);
  close(d.hike, 0.79 / sum);
  close(d.e, (-25 * 0.01 + 25 * 0.79) / sum);
  // A wide book falls back to the last trade.
  const wide = distribution([
    { bps: 0, title: '', bid: 0.1, ask: 0.9, last: 0.3 },
    { bps: 25, title: '', bid: 0.65, ask: 0.72, last: 0.7 },
  ]);
  close(wide.hold, 0.3 / (0.3 + 0.685));
  // Nothing usable at all.
  assert.equal(distribution([{ bps: 0, title: '', bid: null, ask: null, last: null }]), null);
});

test('4pm Eastern follows daylight saving time', () => {
  assert.equal(new Date(etInstant('2026-07-01', 16)).toISOString(), '2026-07-01T20:00:00.000Z');
  assert.equal(new Date(etInstant('2026-12-01', 16)).toISOString(), '2026-12-01T21:00:00.000Z');
  assert.equal(new Date(etInstant('2026-03-09', 16)).toISOString(), '2026-03-09T20:00:00.000Z');
  assert.equal(etDate(Date.parse('2026-12-10T03:30:00Z')), '2026-12-09');
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
});

test('OLS robust errors match statsmodels', () => {
  const y = [1.2, -0.4, 0.3, 2.1, -1.5, 0.8, 0.1, -0.9, 1.7, -0.2, 0.6, -1.1];
  const x1 = [0.5, -0.2, 0.1, 1.0, -0.8, 0.3, 0.0, -0.5, 0.9, -0.1, 0.4, -0.6];
  const x2 = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0];
  const X = x1.map((v, i) => [v, x2[i]]);
  const hc1 = ols(y, X, 0);
  [0.082756, 1.965366, -0.043073].forEach((b, i) => close(hc1.coef[i], b));
  [0.035914, 0.044742, 0.067914].forEach((s, i) => close(hc1.se[i], s));
  close(hc1.r2, 0.98996);
  const hac = ols(y, X, 2);
  [0.031796, 0.038838, 0.054542].forEach((s, i) => close(hac.se[i], s));
});

test('chi-square tail matches scipy', () => {
  close(chi2Sf(11.0705, 5), 0.05, 1e-6);
  close(chi2Sf(3.2, 2), 0.2018965, 1e-6);
  close(chi2Sf(25, 10), 0.0053455, 1e-6);
});

/** A two-meeting toy market: a hold that was certain, then a hike that firmed up. */
function toyRaw() {
  const H = 3_600_000;
  const start = etInstant('2026-01-01', 0);
  const m1 = etInstant('2026-01-20', 14);
  const m2 = etInstant('2026-02-10', 14);
  const bucket = (id, bps) => ({ ticker: `${id}-${bps}`, title: '', bps, openMs: start, closeMs: id === 'A' ? m1 : m2 });
  const meetings = [
    { id: 'A', event: 'X-A', label: 'Jan 20, 2026', decisionMs: m1, outcome: 0, historical: true, buckets: [bucket('A', 0), bucket('A', 25)] },
    { id: 'B', event: 'X-B', label: 'Feb 10, 2026', decisionMs: m2, outcome: 25, historical: true, buckets: [bucket('B', 0), bucket('B', 25)] },
  ];
  const quotes = new Map();
  const btc = new Map();
  const ada = new Map();
  for (let t = start; t <= m2 + 60 * H; t += H) {
    const day = (t - start) / (24 * H);
    const pHike = Math.min(0.97, 0.3 + day * 0.02);
    const push = (ticker, p) => quotes.set(ticker, [...(quotes.get(ticker) ?? []), { t, bid: p - 0.01, ask: p + 0.01, last: p }]);
    push('A-0', 0.96);
    push('A-25', 0.04);
    push('B-0', 1 - pHike);
    push('B-25', pHike);
    btc.set(t, 40000 * (1 + 0.001 * Math.sin(day)));
    ada.set(t, 0.2 * (1 + 0.002 * Math.cos(day)));
  }
  return { meetings, quotes, btc, ada, closes: new Map() };
}

test('daily readings track the next meeting and meeting summaries record the surprise', () => {
  const raw = toyRaw();
  const now = etInstant('2026-02-14', 18);
  const data = buildDataset(raw, '2026-01-02', '2026-02-13', now);
  const jan10 = data.days.find((d) => d.d === '2026-01-10');
  assert.equal(jan10.n, 'A');
  assert.ok(Math.abs(jan10.e.A - 1) < 0.01, 'a 4% hike bucket is about +1bp');
  assert.deepEqual(Object.keys(jan10.e), ['A', 'B']);
  const feb1 = data.days.find((d) => d.d === '2026-02-01');
  assert.equal(feb1.n, 'B');
  const b = data.meetings.find((m) => m.id === 'B');
  assert.equal(b.priced[0] > 0.9, true);
  assert.equal(b.btcH.length, 97);
  assert.ok(b.preE > 20 && b.preE <= 25);

  const merged = mergeDatasets({ ...data, days: data.days.slice(0, 10) }, { ...data, days: data.days.slice(5) });
  assert.equal(merged.days.length, data.days.length);

  const a = analyze(data);
  assert.equal(a.sample.meetings, 2);
  assert.equal(a.meetings.length, 2);
  assert.equal(a.series.length, data.days.length);
});

test('Midnight is optional: absent before it lists, kept when a refresh cannot reach it', () => {
  const raw = toyRaw();
  const listed = etInstant('2026-01-25', 0);
  raw.night = new Map([...raw.btc.keys()].filter((t) => t >= listed).map((t, i) => [t, 0.05 * (1 + 0.01 * Math.sin(i / 24))]));
  const now = etInstant('2026-02-14', 18);
  const data = buildDataset(raw, '2026-01-02', '2026-02-13', now);
  assert.equal(data.days.find((d) => d.d === '2026-01-20').night, undefined);
  assert.ok(data.days.find((d) => d.d === '2026-02-01').night > 0);
  assert.equal(data.meetings.find((m) => m.id === 'A').nightH, undefined, 'no NIGHT hours before it listed');
  assert.equal(data.meetings.find((m) => m.id === 'B').nightH.length, 97);

  // A refresh without NIGHT keeps the shipped readings.
  const noNight = { ...raw };
  delete noNight.night;
  const fresh = buildDataset(noNight, '2026-02-05', '2026-02-13', now);
  const merged = mergeDatasets(data, fresh);
  assert.ok(merged.days.find((d) => d.d === '2026-02-10').night > 0);
  assert.equal(merged.meetings.find((m) => m.id === 'B').nightH.length, 97);

  const a = analyze(merged);
  assert.equal(a.sample.nightFrom, '2026-01-25');
  assert.ok(a.sample.nightDays > 0 && a.sample.nightDays < a.sample.days);
  assert.equal(a.meetings.find((m) => m.id === 'A').night, null);
  assert.ok(Number.isFinite(a.meetings.find((m) => m.id === 'B').night));
  assert.equal(a.hourly.nightMeetings, 1);
  assert.ok(a.series.some((s) => s.night === null) && a.series.some((s) => s.night !== null));
});
