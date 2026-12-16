/** Small, dependency-free statistics for the tracker: OLS with robust errors, correlation, normal tails. */

export type Fit = {
  n: number;
  r2: number;
  /** One entry per regressor, intercept first. */
  coef: number[];
  se: number[];
  t: number[];
  p: number[];
  /** Covariance of the coefficients (robust), intercept first. */
  cov: number[][];
};

function invert(a: number[][]): number[][] {
  const n = a.length;
  const m = a.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    if (Math.abs(m[pivot][col]) < 1e-12) throw new Error("Singular matrix.");
    [m[col], m[pivot]] = [m[pivot], m[col]];
    const div = m[col][col];
    for (let j = 0; j < 2 * n; j++) m[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = m[r][col];
      if (f !== 0) for (let j = 0; j < 2 * n; j++) m[r][j] -= f * m[col][j];
    }
  }
  return m.map((row) => row.slice(n));
}

const matmul = (a: number[][], b: number[][]) => a.map((row) => b[0].map((_, j) => row.reduce((s, x, k) => s + x * b[k][j], 0)));

/** Standard normal CDF (Abramowitz–Stegun 7.1.26 via erf, |error| < 1.5e-7). */
export function normCdf(z: number) {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

/**
 * Least squares of y on an intercept plus the columns of x. Errors are heteroskedasticity-robust
 * (HC1, with the n/(n-k) correction) when `hacLags` is 0, else Newey–West with Bartlett weights,
 * matching statsmodels' cov_type="HC1" / "HAC". p-values use the normal distribution, as
 * statsmodels does for robust covariances.
 */
export function ols(y: number[], x: number[][], hacLags = 0): Fit {
  const n = y.length;
  const X = x.map((row) => [1, ...row]);
  const k = X[0].length;
  const xtx = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => X.reduce((s, row) => s + row[i] * row[j], 0)));
  const xty = Array.from({ length: k }, (_, i) => X.reduce((s, row, r) => s + row[i] * y[r], 0));
  const inv = invert(xtx);
  const coef = inv.map((row) => row.reduce((s, v, j) => s + v * xty[j], 0));
  const resid = y.map((v, r) => v - X[r].reduce((s, xv, j) => s + xv * coef[j], 0));
  const mean = y.reduce((s, v) => s + v, 0) / n;
  const sst = y.reduce((s, v) => s + (v - mean) ** 2, 0);
  const sse = resid.reduce((s, e) => s + e * e, 0);

  const meat = Array.from({ length: k }, () => new Array(k).fill(0));
  for (let r = 0; r < n; r++) for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) meat[i][j] += resid[r] ** 2 * X[r][i] * X[r][j];
  for (let lag = 1; lag <= hacLags; lag++) {
    const w = 1 - lag / (hacLags + 1);
    for (let r = lag; r < n; r++) {
      const u = resid[r] * resid[r - lag];
      for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) meat[i][j] += w * u * (X[r][i] * X[r - lag][j] + X[r - lag][i] * X[r][j]);
    }
  }
  // statsmodels scales HC1 by n/(n-k) but leaves Newey–West uncorrected.
  const scale = hacLags > 0 ? 1 : n / (n - k);
  const cov = matmul(matmul(inv, meat), inv).map((row) => row.map((v) => v * scale));
  const se = cov.map((row, i) => Math.sqrt(Math.max(row[i], 0)));
  const t = coef.map((c, i) => c / se[i]);
  return { n, r2: sst > 0 ? 1 - sse / sst : 0, coef, se, t, p: t.map((v) => 2 * (1 - normCdf(Math.abs(v)))), cov };
}

/** Wald test that the listed coefficients (indices into coef) are all zero; returns the chi-square p-value. */
export function waldP(fit: Fit, indices: number[]) {
  const b = indices.map((i) => fit.coef[i]);
  const v = indices.map((i) => indices.map((j) => fit.cov[i][j]));
  const vi = invert(v);
  const w = b.reduce((s, bi, i) => s + bi * vi[i].reduce((t, x, j) => t + x * b[j], 0), 0);
  return chi2Sf(w, indices.length);
}

/** Upper tail of the chi-square distribution (regularized incomplete gamma, series / continued fraction). */
export function chi2Sf(x: number, k: number) {
  if (x <= 0) return 1;
  const a = k / 2;
  const z = x / 2;
  const lnGamma = (v: number) => {
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = v;
    const tmp = v + 5.5 - (v + 0.5) * Math.log(v + 5.5);
    let ser = 1.000000000190015;
    for (const ci of c) ser += ci / ++y;
    return -tmp + Math.log((2.5066282746310005 * ser) / v);
  };
  if (z < a + 1) {
    let sum = 1 / a;
    let term = sum;
    for (let n = 1; n < 500; n++) {
      term *= z / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-14) break;
    }
    return 1 - sum * Math.exp(-z + a * Math.log(z) - lnGamma(a));
  }
  let b = z + 1 - a;
  let c = 1e300;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return Math.exp(-z + a * Math.log(z) - lnGamma(a)) * h;
}

export function corr(a: number[], b: number[]) {
  const n = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / n;
  const mb = b.reduce((s, v) => s + v, 0) / n;
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < n; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0;
}

export function slope(x: number[], y: number[]) {
  const n = x.length;
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
  }
  return sxx > 0 ? sxy / sxx : 0;
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : NaN);
export function median(xs: number[]) {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Deterministic PRNG (mulberry32), so the placebo test gives the same answer on every load. */
export function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rows where every listed value is a finite number. */
export function complete<T>(rows: T[], pick: (row: T) => (number | null | undefined)[]): T[] {
  return rows.filter((row) => pick(row).every((v) => typeof v === "number" && Number.isFinite(v)));
}
