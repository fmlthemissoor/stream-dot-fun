/*
  Trending scorer utilities
  -------------------------
  This module computes a dynamic “trending” score for live streams/tokens.
  It consumes periodic snapshots (viewers, chat speed, market cap, etc.),
  keeps a short rolling history, derives signals (levels and growth),
  normalizes them against the current cohort via percentiles, applies
  weights, and finally smooths the score with an EWMA to reduce noise.
*/

export interface StreamSnapshot {
  /** Unique stream identifier (token mint/CA). */
  address: string;
  /** Current number of live viewers. */
  numParticipants?: number; // current viewers
  /** Current market cap (USD). */
  usdMarketCap?: number; // current MC in USD
  /** Optional price if available from another feed. */
  price?: number; // optional, if available
  /** Messages per minute estimated at this tick. */
  messagesPerMinute?: number; // optional chat speed
  /** When the stream went live (ms). */
  startedAtMs?: number; // optional stream start timestamp (ms)
}

// Signals used to form the final score. Some are levels, some are growth.
export interface ScoreComponents {
  /** Current viewers. */
  viewers: number;
  /** Per-minute growth in viewers (adaptive ~5m window). */
  viewerGrowth: number;
  /** Current messages per minute. */
  mpm: number;
  /** Per-minute growth in MPM (adaptive ~5m window). */
  mpmGrowth: number;
  /** Market cap change per minute over ~5m. */
  mcChange: number;
  /** Price % change over ~5m (if price available). */
  priceChange: number;
  /** Recency boost that decays with minutes live. */
  recency: number;
  // 5-minute deltas for UI display
  /** Viewers absolute delta over last ~5 minutes. */
  viewerDelta5m: number;
  /** Viewers percentage delta over last ~5 minutes (e.g., 0.25 = +25%). */
  viewerDeltaPct5m: number; // 0..1 for +100%, negative for decline
  /** MPM absolute delta over last ~5 minutes. */
  mpmDelta5m: number;
  /** MPM percentage delta over last ~5 minutes. */
  mpmDeltaPct5m: number; // 0..1
  /** Market cap absolute delta over last ~5 minutes. */
  mcDelta5m: number;
  /** Market cap percentage delta over last ~5 minutes. */
  mcDeltaPct5m: number; // 0..1
}

// A computed score for a stream at the current tick.
export interface StreamScore {
  address: string;
  /** Final smoothed score in [0..1] after normalization + weights. */
  score: number; // 0..1 after cohort-relative normalization & weights
  components: ScoreComponents;
}

// Internal history point — stored per stream.
interface HistoryPoint {
  /** Snapshot timestamp (ms). */
  t: number;
  /** Viewers at t. */
  viewers?: number;
  /** Messages per minute at t. */
  mpm?: number;
  /** Market cap (USD) at t. */
  usdMc?: number;
  /** Price at t (optional). */
  price?: number;
}

// Internal scorer state per stream.
interface InternalState {
  /** EWMA-smoothed score. */
  ewmaScore: number;
  /** Rolling history buffer (trimmed to ~10m). */
  history: HistoryPoint[]; // capped buffer
}

// Simple EWMA helper
function ewma(prev: number | undefined, value: number, alpha: number): number {
  if (prev === undefined) return value;
  return prev * (1 - alpha) + value * alpha;
}

// Percentile rank in [0,1]
function toPercentiles(values: number[]): (v: number) => number {
  const filtered = values.filter((v) => Number.isFinite(v));
  if (filtered.length === 0) return () => 0;
  const sorted = [...filtered].sort((a, b) => a - b);
  return (v: number) => {
    if (!Number.isFinite(v)) return 0;
    let lo = 0,
      hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (sorted[mid] < v) lo = mid + 1;
      else hi = mid;
    }
    if (sorted.length === 1) return 1; // avoid div by zero
    return lo / (sorted.length - 1);
  };
}

// Compute per-minute delta using a fixed window by looking back ~windowMs in history
function deltaOverWindow(
  history: HistoryPoint[],
  now: number,
  windowMs: number,
  pick: (p: HistoryPoint) => number | undefined,
): number {
  if (history.length === 0) return 0;
  const current = pick(history[history.length - 1]);
  if (!Number.isFinite(current)) return 0;
  // find first point older than window
  for (let i = history.length - 1; i >= 0; i--) {
    const p = history[i];
    if (now - p.t >= windowMs) {
      const past = pick(p);
      if (!Number.isFinite(past)) return 0;
      return (current! - past!) / Math.max(windowMs / 60000, 1e-6); // per-minute delta
    }
  }
  // If not enough history, no growth yet
  return 0;
}

// Helper to get absolute and percentage deltas over windowMs (for UI)
function absoluteAndPercentDelta(
  history: HistoryPoint[],
  now: number,
  windowMs: number,
  pick: (p: HistoryPoint) => number | undefined,
): { abs: number; pct: number } {
  if (history.length === 0) return { abs: 0, pct: 0 };
  const current = pick(history[history.length - 1]);
  if (!Number.isFinite(current)) return { abs: 0, pct: 0 };
  for (let i = history.length - 1; i >= 0; i--) {
    const p = history[i];
    if (now - p.t >= windowMs) {
      const past = pick(p);
      if (!Number.isFinite(past)) return { abs: 0, pct: 0 };
      const abs = current! - past!;
      const pct = past! !== 0 ? abs / Math.abs(past!) : 0;
      return { abs, pct };
    }
  }
  return { abs: 0, pct: 0 };
}

// Adaptive per-minute delta: prefer targetWindowMs, fall back to closest >= minWindowMs; if none, oldest point
function deltaPerMinAdaptive(
  history: HistoryPoint[],
  now: number,
  targetWindowMs: number,
  minWindowMs: number,
  pick: (p: HistoryPoint) => number | undefined,
): number {
  if (history.length === 0) return 0;
  const curVal = pick(history[history.length - 1]);
  if (!Number.isFinite(curVal)) return 0;

  let bestIdx = -1;
  let bestScore = Number.POSITIVE_INFINITY; // smaller is better (distance to target)
  for (let i = history.length - 2; i >= 0; i--) {
    const age = now - history[i].t;
    if (age >= minWindowMs) {
      const dist = Math.abs(age - targetWindowMs);
      if (dist < bestScore) {
        bestScore = dist;
        bestIdx = i;
      }
    }
  }

  let pastIdx = bestIdx;
  if (pastIdx === -1 && history.length >= 2) {
    // fallback to the oldest available point (if at least one exists)
    pastIdx = 0;
  }
  if (pastIdx === -1) return 0;

  const pastVal = pick(history[pastIdx]);
  if (!Number.isFinite(pastVal)) return 0;

  const ageMs = now - history[pastIdx].t;
  const perMin = (curVal! - pastVal!) / Math.max(ageMs / 60000, 1e-6);
  return perMin;
}

export class TrendingScorer {
  /**
   * Internal per-stream state: EWMA score + short history.
   */
  private state: Map<string, InternalState> = new Map();
  /** Max history retained per stream (ms). */
  private maxHistoryMs = 10 * 60 * 1000; // keep 10 minutes
  /** EWMA smoothing strength (0..1). */
  private alpha = 0.3; // EWMA smoothing

  /**
   * Update scores for the given cohort of live streams.
   * - Appends the new snapshot to each stream's history
   * - Derives raw signals (levels + growth)
   * - Normalizes each signal to a cohort-relative percentile
   * - Applies weights and EWMA-smooths the final score
   */
  update(cohort: StreamSnapshot[], now: number = Date.now()): Map<string, StreamScore> {
    // Update histories with the latest snapshot
    for (const s of cohort) {
      const key = s.address;
      const st = this.state.get(key) || { ewmaScore: 0, history: [] };
      st.history.push({
        t: now,
        viewers: s.numParticipants,
        mpm: s.messagesPerMinute,
        usdMc: s.usdMarketCap,
        price: s.price,
      });
      // trim old history
      while (st.history.length > 0 && now - st.history[0].t > this.maxHistoryMs) st.history.shift();
      this.state.set(key, st);
    }

    // Build raw signals
    const viewers: number[] = [];
    const viewerGrowths: number[] = [];
    const mpms: number[] = [];
    const mpmGrowths: number[] = [];
    const mcChanges: number[] = [];
    const priceChanges: number[] = [];
    const recencies: number[] = [];

    const rawMap = new Map<string, ScoreComponents>();

    for (const s of cohort) {
      const st = this.state.get(s.address)!;
      const h = st.history;
      const cur = h[h.length - 1] || { t: now };

      // Levels
      const vNow = cur.viewers ?? 0;
      const mNow = cur.mpm ?? 0;

      // Adaptive per-minute growth over ~5m (falls back to >=1m when short)
      const vGrowth = deltaPerMinAdaptive(h, now, 5 * 60 * 1000, 60 * 1000, (p) => p.viewers);
      const mGrowth = deltaPerMinAdaptive(h, now, 5 * 60 * 1000, 60 * 1000, (p) => p.mpm);

      // Market cap change per minute (~5m)
      const mcDeltaPerMin = deltaPerMinAdaptive(h, now, 5 * 60 * 1000, 60 * 1000, (p) => p.usdMc);

      // 5-minute absolute and percentage deltas (for UI)
      const vDelta5 = absoluteAndPercentDelta(h, now, 5 * 60 * 1000, (p) => p.viewers);
      const mDelta5 = absoluteAndPercentDelta(h, now, 5 * 60 * 1000, (p) => p.mpm);
      const mcDelta5 = absoluteAndPercentDelta(h, now, 5 * 60 * 1000, (p) => p.usdMc);

      // % price change over 5 min
      let priceChg = 0;
      const priceNow = cur.price;
      if (Number.isFinite(priceNow)) {
        for (let i = h.length - 1; i >= 0; i--) {
          if (now - h[i].t >= 5 * 60 * 1000 && Number.isFinite(h[i].price)) {
            const past = h[i].price as number;
            if (past !== 0) priceChg = (priceNow! - past) / Math.abs(past);
            break;
          }
        }
      }

      // Recency: prefer newer streams if available (decays ~20 minutes)
      const minutesLive = s.startedAtMs ? Math.max((now - s.startedAtMs) / 60000, 0) : undefined;
      const recency = minutesLive !== undefined ? Math.exp(-minutesLive / 20) : 0;

      const comp: ScoreComponents = {
        viewers: vNow,
        viewerGrowth: vGrowth,
        mpm: mNow,
        mpmGrowth: mGrowth,
        mcChange: mcDeltaPerMin,
        priceChange: priceChg,
        recency,
        viewerDelta5m: vDelta5.abs,
        viewerDeltaPct5m: vDelta5.pct,
        mpmDelta5m: mDelta5.abs,
        mpmDeltaPct5m: mDelta5.pct,
        mcDelta5m: mcDelta5.abs,
        mcDeltaPct5m: mcDelta5.pct,
      };
      rawMap.set(s.address, comp);

      // Collect for cohort normalization
      viewers.push(vNow);
      viewerGrowths.push(vGrowth);
      mpms.push(mNow);
      mpmGrowths.push(mGrowth);
      mcChanges.push(mcDeltaPerMin);
      priceChanges.push(priceChg);
      recencies.push(recency);
    }

    // Build percentile mappers for cohort-relative normalization
    const pv = toPercentiles(viewers);
    const pg = toPercentiles(viewerGrowths);
    const pm = toPercentiles(mpms);
    const pmg = toPercentiles(mpmGrowths);
    const pmc = toPercentiles(mcChanges);
    const ppc = toPercentiles(priceChanges);
    const prc = toPercentiles(recencies);

    // Feature weights (sum ~1)
    const W = {
      viewers: 0.3,
      viewerGrowth: 0.3,
      mpm: 0.15,
      mpmGrowth: 0.1,
      mcChange: 0.075,
      priceChange: 0.05,
      recency: 0.025,
    };

    const scores = new Map<string, StreamScore>();

    for (const s of cohort) {
      const comp = rawMap.get(s.address)!;
      const norm = {
        viewers: pv(comp.viewers),
        viewerGrowth: pg(comp.viewerGrowth),
        mpm: pm(comp.mpm),
        mpmGrowth: pmg(comp.mpmGrowth),
        mcChange: pmc(comp.mcChange),
        priceChange: ppc(comp.priceChange),
        recency: prc(comp.recency),
      };

      // Weighted sum → EWMA smoothing
      const rawScore =
        W.viewers * norm.viewers +
        W.viewerGrowth * norm.viewerGrowth +
        W.mpm * norm.mpm +
        W.mpmGrowth * norm.mpmGrowth +
        W.mcChange * norm.mcChange +
        W.priceChange * norm.priceChange +
        W.recency * norm.recency;

      const st = this.state.get(s.address)!;
      st.ewmaScore = ewma(st.ewmaScore, rawScore, this.alpha);
      this.state.set(s.address, st);

      scores.set(s.address, { address: s.address, score: st.ewmaScore, components: comp });
    }

    return scores;
  }
}
