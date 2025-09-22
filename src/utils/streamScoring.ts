/*
  Trending scorer utilities
  -------------------------
  Purpose: Compute a dynamic 0..1 “trending” score from short-term live signals.

  How it works (MVP):
  1) Keep a 10-minute rolling history per token (viewers, mpm, market cap, volume)
  2) Derive level + growth signals (e.g., viewers, viewerGrowth, marketCap, mcChange)
  3) Normalize each signal by cohort percentiles (adaptive to who’s live now)
  4) Combine with simple linear weights (favor viewers + market cap)
  5) EWMA-smooth the score (alpha = 0.3) to reduce flicker

  Output also includes:
  - `components`: raw values at this tick
  - `norm`: 0..1 normalized values per metric
  - `contrib`: weighted contributions per metric (sum ≈ raw score)
*/

import { getBoostFor } from "../constants/boostedTokens";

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
  /** 5-minute trading volume (USD). */
  volume5m?: number;
  /** 1-hour trading volume (USD). */
  volume1h?: number;
  /** 24-hour trading volume (USD). */
  volume24h?: number;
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
  /** Current market cap (USD). */
  marketCap: number;
  /** Market cap change per minute over ~5m. */
  mcChange: number;
  /** Recency boost that decays with minutes live. */
  recency: number;
  /** Current 5-minute volume level (USD). */
  volume5m: number;
  /** Volume growth per minute over ~5m window. */
  volumeGrowth: number;
  /** Volume acceleration - rate of volume growth change. */
  volumeAcceleration: number;
  /** Volume momentum - 5m volume relative to 1h average. */
  volumeMomentum: number;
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
  /** 5m volume absolute delta over last ~5 minutes. */
  volumeDelta5m: number;
  /** 5m volume percentage delta over last ~5 minutes. */
  volumeDeltaPct5m: number; // 0..1
}

// A computed score for a stream at the current tick.
export interface StreamScore {
  address: string;
  /** Final smoothed score in [0..1] after normalization + weights. */
  score: number; // 0..1 after cohort-relative normalization & weights
  components: ScoreComponents;
  norm: Normalized;
  contrib: Normalized;
}

// after ScoreComponents interface definition add NormalizedComponents type alias maybe reusing keys
export type MetricKey = keyof Pick<
  ScoreComponents,
  "viewers" | "viewerGrowth" | "marketCap" | "mcChange" | "volume5m" | "volumeGrowth" | "mpm" | "mpmGrowth"
>;

export type Normalized = Record<MetricKey, number>;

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
  /** 5-minute volume (USD) at t. */
  volume5m?: number;
  /** 1-hour volume (USD) at t. */
  volume1h?: number;
  /** 24-hour volume (USD) at t. */
  volume24h?: number;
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
        volume5m: s.volume5m,
        volume1h: s.volume1h,
        volume24h: s.volume24h,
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
    const mcLevels: number[] = [];
    const mcChanges: number[] = [];
    const recencies: number[] = [];
    const volume5ms: number[] = [];
    const volumeGrowths: number[] = [];
    const volumeAccelerations: number[] = [];
    const volumeMomentums: number[] = [];

    const rawMap = new Map<string, ScoreComponents>();

    for (const s of cohort) {
      const st = this.state.get(s.address)!;
      const h = st.history;
      const cur = h[h.length - 1] || { t: now };

      // Levels
      const vNow = cur.viewers ?? 0;
      const mNow = cur.mpm ?? 0;
      const mcNow = cur.usdMc ?? 0;

      // Adaptive per-minute growth over ~5m (falls back to >=1m when short)
      const vGrowth = deltaPerMinAdaptive(h, now, 5 * 60 * 1000, 60 * 1000, (p) => p.viewers);
      const mGrowth = deltaPerMinAdaptive(h, now, 5 * 60 * 1000, 60 * 1000, (p) => p.mpm);

      // Market cap change per minute (~5m)
      const mcDeltaPerMin = deltaPerMinAdaptive(h, now, 5 * 60 * 1000, 60 * 1000, (p) => p.usdMc);

      // 5-minute absolute and percentage deltas (for UI)
      const vDelta5 = absoluteAndPercentDelta(h, now, 5 * 60 * 1000, (p) => p.viewers);
      const mDelta5 = absoluteAndPercentDelta(h, now, 5 * 60 * 1000, (p) => p.mpm);
      const mcDelta5 = absoluteAndPercentDelta(h, now, 5 * 60 * 1000, (p) => p.usdMc);

      // Recency: prefer newer streams if available (decays ~20 minutes)
      const minutesLive = s.startedAtMs ? Math.max((now - s.startedAtMs) / 60000, 0) : undefined;
      const recency = minutesLive !== undefined ? Math.exp(-minutesLive / 20) : 0;

      // Volume signals
      const vol5mNow = cur.volume5m ?? 0;
      const vol1hNow = cur.volume1h ?? 0;

      // Volume growth per minute over ~5m window
      const volGrowth = deltaPerMinAdaptive(h, now, 5 * 60 * 1000, 60 * 1000, (p) => p.volume5m);

      // Volume acceleration - change in volume growth rate
      let volAcceleration = 0;
      if (h.length >= 3) {
        const recentGrowth = deltaPerMinAdaptive(h, now, 2.5 * 60 * 1000, 60 * 1000, (p) => p.volume5m);
        const olderGrowth = deltaPerMinAdaptive(
          h,
          now - 2.5 * 60 * 1000,
          2.5 * 60 * 1000,
          60 * 1000,
          (p) => p.volume5m,
        );
        volAcceleration = recentGrowth - olderGrowth;
      }

      // Volume momentum - 5m volume relative to 1h average
      let volMomentum = 0;
      if (vol1hNow > 0) {
        const avg1hVol = vol1hNow / 12; // 1h divided by 12 five-minute periods
        volMomentum = avg1hVol > 0 ? (vol5mNow - avg1hVol) / avg1hVol : 0;
      }

      // Volume deltas for UI
      const volDelta5 = absoluteAndPercentDelta(h, now, 5 * 60 * 1000, (p) => p.volume5m);

      const comp: ScoreComponents = {
        viewers: vNow,
        viewerGrowth: vGrowth,
        mpm: mNow,
        mpmGrowth: mGrowth,
        marketCap: mcNow,
        mcChange: mcDeltaPerMin,
        recency,
        volume5m: vol5mNow,
        volumeGrowth: volGrowth,
        volumeAcceleration: volAcceleration,
        volumeMomentum: volMomentum,
        viewerDelta5m: vDelta5.abs,
        viewerDeltaPct5m: vDelta5.pct,
        mpmDelta5m: mDelta5.abs,
        mpmDeltaPct5m: mDelta5.pct,
        mcDelta5m: mcDelta5.abs,
        mcDeltaPct5m: mcDelta5.pct,
        volumeDelta5m: volDelta5.abs,
        volumeDeltaPct5m: volDelta5.pct,
      };
      rawMap.set(s.address, comp);

      // Collect for cohort normalization
      viewers.push(vNow);
      viewerGrowths.push(vGrowth);
      mpms.push(mNow);
      mpmGrowths.push(mGrowth);
      mcLevels.push(mcNow);
      mcChanges.push(mcDeltaPerMin);
      recencies.push(recency);
      volume5ms.push(vol5mNow);
      volumeGrowths.push(volGrowth);
      volumeAccelerations.push(volAcceleration);
      volumeMomentums.push(volMomentum);
    }

    // Build percentile mappers for cohort-relative normalization
    const pv = toPercentiles(viewers);
    const pg = toPercentiles(viewerGrowths);
    const pm = toPercentiles(mpms);
    const pmg = toPercentiles(mpmGrowths);
    const pml = toPercentiles(mcLevels);
    const pmc = toPercentiles(mcChanges);
    const prc = toPercentiles(recencies);
    const pvol = toPercentiles(volume5ms);
    const pvg = toPercentiles(volumeGrowths);
    const pva = toPercentiles(volumeAccelerations);
    const pvm = toPercentiles(volumeMomentums);

    // Simplified weight set for MVP release (sums to 1.00)
    const W = {
      viewers: 0.28,
      viewerGrowth: 0.18,
      marketCap: 0.15,
      mcChange: 0.17,
      volume5m: 0.1,
      volumeGrowth: 0.07,
      mpm: 0.03,
      mpmGrowth: 0.02,
    } as const;

    const scores = new Map<string, StreamScore>();

    for (const s of cohort) {
      const comp = rawMap.get(s.address)!;
      const norm = {
        viewers: pv(comp.viewers),
        viewerGrowth: pg(comp.viewerGrowth),
        mpm: pm(comp.mpm),
        mpmGrowth: pmg(comp.mpmGrowth),
        marketCap: pml(comp.marketCap),
        mcChange: pmc(comp.mcChange),
        recency: prc(comp.recency),
        volume5m: pvol(comp.volume5m),
        volumeGrowth: pvg(comp.volumeGrowth),
        volumeAcceleration: pva(comp.volumeAcceleration),
        volumeMomentum: pvm(comp.volumeMomentum),
      };

      // Weighted sum → EWMA smoothing
      const rawScore =
        W.viewers * norm.viewers +
        W.viewerGrowth * norm.viewerGrowth +
        W.marketCap * norm.marketCap +
        W.mcChange * norm.mcChange +
        W.volume5m * norm.volume5m +
        W.volumeGrowth * norm.volumeGrowth +
        W.mpm * norm.mpm +
        W.mpmGrowth * norm.mpmGrowth;

      const st = this.state.get(s.address)!;
      st.ewmaScore = ewma(st.ewmaScore, rawScore, this.alpha); // Apply EWMA smoothing
      this.state.set(s.address, st);

      // Apply optional boost (additive) defined in constants. The boosted score is clamped to 1.
      const boost = getBoostFor(s.address);
      const finalScore = Math.min(st.ewmaScore + boost, 1);

      // Calculate contribution of each metric to the raw score for debugging/transparency
      const contrib: Normalized = {
        viewers: W.viewers * norm.viewers,
        viewerGrowth: W.viewerGrowth * norm.viewerGrowth,
        marketCap: W.marketCap * norm.marketCap,
        mcChange: W.mcChange * norm.mcChange,
        volume5m: W.volume5m * norm.volume5m,
        volumeGrowth: W.volumeGrowth * norm.volumeGrowth,
        mpm: W.mpm * norm.mpm,
        mpmGrowth: W.mpmGrowth * norm.mpmGrowth,
      };

      // --- Step 6: Store and return the final score and all components ---
      scores.set(s.address, { address: s.address, score: finalScore, components: comp, norm, contrib });
    }

    return scores;
  }
}
