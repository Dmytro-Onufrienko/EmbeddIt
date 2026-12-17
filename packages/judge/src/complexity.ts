/**
 * Classifies how a measured quantity (deterministic work, peak memory) grows with the input size n.
 *
 * Method. The measurements are exact (work units, bytes), so even a small growth on top of a large constant cost
 * is real signal. Every polynomial class is fitted as y ≈ a·f(n) + b, superlinear ones with an extra c·n term
 * (programs often read O(n) input before the algorithm), by least squares with a, c ≥ 0. Exponential growth is
 * fitted as y ≈ e^(αn+β) with a free base. The error of a fit is the RMS residual divided by the range of the
 * measured values (max − min), so constant offsets neither hide nor fake growth.
 * The simplest class whose error is within SLACK of the best wins. If even the best fit is poor (irregular
 * growth such as table resizes, or growth between two classes like n√n), the result is `null` ("between classes")
 * with the nearest classes and the effective exponent of n, so the UI can say so honestly.
 *
 * Requirements on sizes: at least MIN_SIZES distinct n. For telling n from n log n, sizes should span ≥ 16×; the
 * Judge checks task sizes (`span` is reported).
 * Measuring a whole stdin program also measures reading the input (about 17 work units per number with scanf),
 * which dilutes a log factor of the algorithm. Tasks that grade complexity measure only the call (function
 * tasks); CI checks that every reference solution gets its declared class.
 * Known limits: n² log n is reported as O(n²), n log log n as O(n log n), a constant that wobbles with n (digit
 * counts) as between classes. Logarithmic tasks should use sizes that are powers of two (the work of binary
 * search steps at powers of two).
 */

export const COMPLEXITY_CLASSES = ["O(1)", "O(log n)", "O(√n)", "O(n)", "O(n log n)", "O(n²)", "O(n³)", "O(cⁿ)"] as const;
export type ComplexityClass = (typeof COMPLEXITY_CLASSES)[number];

export const MIN_SIZES = 5;
/** Best fits with a larger error (fraction of the value range) are "between classes". */
const UNCERTAIN_ERROR = 0.03;
/** A simpler class wins when its error is within SLACK_FACTOR × best + SLACK_FLOOR. */
const SLACK_FACTOR = 1.5;
const SLACK_FLOOR = 0.002;
/** The measured exponent may differ from the chosen class's exponent over the same sizes by at most this much. */
const EXPONENT_TOLERANCE = 0.2;
/** A more expensive class that fits this many times better makes a simpler choice "between classes". */
const COMPETING_RATIO = 10;
/** Fits this close are exact: no exponent veto, no competing class (exact counters, no noise). */
const EXACT_ERROR = 1e-6;

const POLYNOMIAL: Record<Exclude<ComplexityClass, "O(1)" | "O(cⁿ)">, (n: number) => number> = {
  "O(log n)": (n) => Math.log2(n),
  "O(√n)": (n) => Math.sqrt(n),
  "O(n)": (n) => n,
  "O(n log n)": (n) => n * Math.log2(n),
  "O(n²)": (n) => n * n,
  "O(n³)": (n) => n * n * n,
};
const SUPERLINEAR = new Set<ComplexityClass>(["O(n log n)", "O(n²)", "O(n³)"]);

export type Sample = { n: number; value: number };
export type Fit = { class: ComplexityClass; error: number };
export type Classification = {
  /** null when no class describes the growth well ("between classes"). */
  class: ComplexityClass | null;
  /** Error of the chosen (or best) fit, as a fraction of the value range; 0 is exact. */
  error: number;
  /** The two best-fitting classes, best first. */
  nearest: [ComplexityClass, ComplexityClass];
  /** Effective exponent k in value − value(smallest n) ≈ C·n^k over the largest sizes (≈1.05 for n log n). */
  exponent: number | null;
  /** max n / min n. */
  span: number;
  fits: Fit[];
};

/** Solves the small linear system M·x = v by Gaussian elimination with partial pivoting; null if singular. */
const solve = (m: number[][], v: number[]): number[] | null => {
  const k = v.length;
  const a = m.map((row, i) => [...row, v[i]!]);
  for (let col = 0; col < k; col++) {
    let pivot = col;
    for (let r = col + 1; r < k; r++) if (Math.abs(a[r]![col]!) > Math.abs(a[pivot]![col]!)) pivot = r;
    if (Math.abs(a[pivot]![col]!) < 1e-12) return null;
    [a[col], a[pivot]] = [a[pivot]!, a[col]!];
    for (let r = 0; r < k; r++) {
      if (r === col) continue;
      const factor = a[r]![col]! / a[col]![col]!;
      for (let c = col; c <= k; c++) a[r]![c]! -= factor * a[col]![c]!;
    }
  }
  return a.map((row, i) => row[k]! / row[i]!);
};

/**
 * Least squares y ≈ Σ coef·basis + b with every basis coefficient ≥ 0 (a basis with a negative coefficient is
 * dropped and the fit repeated). Returns the RMS residual, or Infinity when the first (class) term is dropped.
 */
const fitPolynomial = (ns: number[], ys: number[], bases: ((n: number) => number)[]): number => {
  // Columns scaled to [0, 1] before any product, so large n³ values cannot overflow or lose precision.
  const columns = bases.map((f) => ns.map(f));
  const scales = columns.map((col) => Math.max(...col.map(Math.abs)) || 1);
  const scaled = columns.map((col, j) => col.map((x) => x / scales[j]!));
  const yScale = Math.max(...ys.map(Math.abs)) || 1;
  const y = ys.map((v) => v / yScale);
  const design = [...scaled, ns.map(() => 1)];
  const k = design.length;
  const m = design.map((p) => design.map((q) => p.reduce((s, x, i) => s + x * q[i]!, 0)));
  const v = design.map((p) => p.reduce((s, x, i) => s + x * y[i]!, 0));
  const coef = solve(m, v);
  if (!coef) return bases.length > 1 ? fitPolynomial(ns, ys, bases.slice(0, -1)) : Number.POSITIVE_INFINITY;
  const negative = coef.slice(0, k - 1).findIndex((c) => c < 0);
  if (negative === 0) return Number.POSITIVE_INFINITY;
  if (negative > 0) return fitPolynomial(ns, ys, bases.filter((_, j) => j !== negative));
  let sum = 0;
  for (let i = 0; i < ns.length; i++) {
    const predicted = design.reduce((s, col, j) => s + coef[j]! * col[i]!, 0);
    sum += (predicted - y[i]!) ** 2;
  }
  return Math.sqrt(sum / ns.length) * yScale;
};

/** y ≈ e^(αn+β) fitted on ln y; Infinity unless it grows with a base of at least 1.1. */
const fitExponential = (ns: number[], ys: number[]): number => {
  if (ys.some((v) => v <= 0)) return Number.POSITIVE_INFINITY;
  const ln = ys.map(Math.log);
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const [mn, my] = [mean(ns), mean(ln)];
  const sxx = ns.reduce((s, n) => s + (n - mn) ** 2, 0);
  const alpha = ns.reduce((s, n, i) => s + (n - mn) * (ln[i]! - my), 0) / sxx;
  if (!(alpha >= Math.log(1.1))) return Number.POSITIVE_INFINITY;
  const beta = my - alpha * mn;
  let sum = 0;
  for (let i = 0; i < ns.length; i++) sum += (Math.exp(alpha * ns[i]! + beta) - ys[i]!) ** 2;
  return Math.sqrt(sum / ns.length);
};

/** Slope of ln(y − y₀) against ln n over the three largest sizes (far from n₀, where the subtraction distorts). */
const effectiveExponent = (ns: number[], ys: number[]): number | null => {
  const points = ns
    .map((n, i) => [Math.log(n), Math.log(ys[i]! - ys[0]!)] as const)
    .slice(-3)
    .filter(([, d]) => Number.isFinite(d));
  if (points.length < 2) return null;
  const mx = points.reduce((s, [x]) => s + x, 0) / points.length;
  const my = points.reduce((s, [, y]) => s + y, 0) / points.length;
  const sxx = points.reduce((s, [x]) => s + (x - mx) ** 2, 0);
  return sxx ? points.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / sxx : null;
};

export const classify = (samples: Sample[]): Classification => {
  if (samples.some((s) => !(s.n >= 1 && Number.isFinite(s.n)) || !(s.value >= 0 && Number.isFinite(s.value)))) {
    throw new Error("sizes must be finite and ≥ 1, values finite and ≥ 0");
  }
  const sorted = [...samples].sort((a, b) => a.n - b.n);
  const ns = sorted.map((s) => s.n);
  if (new Set(ns).size !== ns.length) throw new Error("sizes must be distinct");
  if (ns.length < MIN_SIZES) throw new Error(`need at least ${MIN_SIZES} distinct sizes`);
  const ys = sorted.map((s) => s.value);
  const span = ns.at(-1)! / ns[0]!;
  const range = Math.max(...ys) - Math.min(...ys);

  if (range === 0) {
    const fits = COMPLEXITY_CLASSES.map((c) => ({ class: c, error: c === "O(1)" ? 0 : Number.POSITIVE_INFINITY }));
    return { class: "O(1)", error: 0, nearest: ["O(1)", "O(log n)"], exponent: 0, span, fits };
  }

  const fits: Fit[] = COMPLEXITY_CLASSES.map((c) => {
    let residual: number;
    if (c === "O(1)") {
      const mean = ys.reduce((s, y) => s + y, 0) / ys.length;
      residual = Math.sqrt(ys.reduce((s, y) => s + (y - mean) ** 2, 0) / ys.length);
    } else if (c === "O(cⁿ)") residual = fitExponential(ns, ys);
    else {
      const linear = (n: number) => n;
      residual = fitPolynomial(ns, ys, SUPERLINEAR.has(c) ? [POLYNOMIAL[c], linear] : [POLYNOMIAL[c]]);
    }
    return { class: c, error: residual / range };
  });

  const ranked = [...fits].sort((a, b) => a.error - b.error);
  const best = ranked[0]!.error;
  const chosen = fits.find((f) => f.error <= best * SLACK_FACTOR + SLACK_FLOOR)!;
  const exponent = effectiveExponent(ns, ys);
  // A flexible model can fit growth between classes (n² with a linear term fits n√n): the measured exponent
  // must match the chosen class's own exponent over the same sizes.
  const classFunction = chosen.class === "O(1)" || chosen.class === "O(cⁿ)" ? null : POLYNOMIAL[chosen.class];
  const classExponent = classFunction ? effectiveExponent(ns, ns.map(classFunction)) : null;
  const exact = chosen.error <= EXACT_ERROR;
  const consistent = exact || exponent === null || classExponent === null || Math.abs(exponent - classExponent) <= EXPONENT_TOLERANCE;
  // A more expensive class that fits much better means the simpler choice hides real growth (100n + n log n).
  const index = COMPLEXITY_CLASSES.indexOf(chosen.class);
  const outcompeted = !exact && fits.some((f, i) => i > index && f.error * COMPETING_RATIO < chosen.error);
  const certain = best <= UNCERTAIN_ERROR && consistent && !outcompeted;
  return {
    class: certain ? chosen.class : null,
    error: certain ? chosen.error : best,
    nearest: [ranked[0]!.class, ranked[1]!.class],
    exponent,
    span,
    fits,
  };
};

/** -1: better than the ideal, 0: equal, 1: worse. */
export const compareClasses = (measured: ComplexityClass, ideal: ComplexityClass): -1 | 0 | 1 => {
  return Math.sign(COMPLEXITY_CLASSES.indexOf(measured) - COMPLEXITY_CLASSES.indexOf(ideal)) as -1 | 0 | 1;
};
