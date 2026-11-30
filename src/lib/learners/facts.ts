// Per-fact progress, speed bands, the placement check and recommended
// sessions (finishing plan, Phases 3 and 4). Pure functions over saved sessions.
//
// A fact family is the triad of two numbers 1-9 and their sum or product,
// named by `a <= b`; 45 per operation. Every card of a family (any missing
// member, either order) counts toward that family.

import type { OperationMode } from '../types';
import type { SavedFact, SavedSession } from './learnerStore';

export type InputMode = 'keypad' | 'voice';
export type Missing = 'left' | 'right' | 'result';

export interface PlannedCard {
  left: number;
  right: number;
  missing: Missing;
}

export type BandId =
  | 'exceptional'
  | 'advanced'
  | 'proficient'
  | 'moderate'
  | 'slow'
  | 'verySlow';

export interface SpeedBand {
  id: BandId;
  label: string;
  /** Upper limit in ms, per operation; the last band has none. */
  maxMs: Record<OperationMode, number>;
}

// Brian's bands from the original app's session report (archive/web-version,
// "General assessment"), in seconds per problem. Rechecked after the beta,
// because the new timing measures the start of the answer, not its end.
export const SPEED_BANDS: SpeedBand[] = [
  { id: 'exceptional', label: 'Exceptional', maxMs: { addsub: 949, multdiv: 949 } },
  { id: 'advanced', label: 'Advanced', maxMs: { addsub: 1449, multdiv: 1449 } },
  { id: 'proficient', label: 'Proficient', maxMs: { addsub: 1949, multdiv: 1949 } },
  { id: 'moderate', label: 'Moderate', maxMs: { addsub: 3049, multdiv: 4049 } },
  { id: 'slow', label: 'Slow', maxMs: { addsub: 6249, multdiv: 13249 } },
  {
    id: 'verySlow',
    label: 'Very slow',
    maxMs: { addsub: Number.POSITIVE_INFINITY, multdiv: Number.POSITIVE_INFINITY },
  },
];

export function bandFor(ms: number, operation: OperationMode): SpeedBand {
  return SPEED_BANDS.find(band => ms <= band.maxMs[operation]) ?? SPEED_BANDS[SPEED_BANDS.length - 1];
}

/** 0 = fastest band. */
export const bandRank = (id: BandId) => SPEED_BANDS.findIndex(band => band.id === id);

/** Proficient or faster: what the app treats as "automatic". */
export const isMastered = (id: BandId) => bandRank(id) <= bandRank('proficient');

export const familyKey = (a: number, b: number) =>
  `${Math.min(a, b)},${Math.max(a, b)}`;

export function allFamilies(): { a: number; b: number }[] {
  const families: { a: number; b: number }[] = [];
  for (let a = 1; a <= 9; a += 1) {
    for (let b = a; b <= 9; b += 1) {
      families.push({ a, b });
    }
  }
  return families;
}

/** How many recent cards of a family decide its speed and accuracy. */
export const RECENT_CARDS = 5;

export interface FactStat {
  a: number;
  b: number;
  /** Cards of this family answered, all time. */
  seen: number;
  /** Median first-response time of recent right-first-time cards. */
  medianMs: number | null;
  band: SpeedBand | null;
  /** Share of recent cards answered right the first time, 0-1. */
  accuracy: number | null;
  /** A recent card was missed: practice it whatever its speed. */
  shaky: boolean;
  lastSeenAt: string | null;
  /** The fastest single right-first-time answer, all time. */
  bestMs: number | null;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((x, y) => x - y);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

const rightFirstTime = (fact: SavedFact) => fact.outcome === 'correct_first_try';

export interface StatsFilter {
  operation: OperationMode;
  /** Leave out to combine keypad and voice. */
  inputMode?: InputMode;
}

export function factStats(
  sessions: SavedSession[],
  filter: StatsFilter
): Map<string, FactStat> {
  const byFamily = new Map<string, { fact: SavedFact; at: string }[]>();
  const ordered = [...sessions]
    .filter(
      session =>
        session.operation === filter.operation &&
        (!filter.inputMode || session.inputMode === filter.inputMode)
    )
    .sort((x, y) => x.startedAt.localeCompare(y.startedAt));
  for (const session of ordered) {
    for (const fact of session.facts) {
      const key = familyKey(fact.a, fact.b);
      const list = byFamily.get(key) ?? [];
      list.push({ fact, at: session.startedAt });
      byFamily.set(key, list);
    }
  }

  const stats = new Map<string, FactStat>();
  for (const { a, b } of allFamilies()) {
    const key = familyKey(a, b);
    const list = byFamily.get(key) ?? [];
    const recent = list.slice(-RECENT_CARDS).map(entry => entry.fact);
    const times = recent
      .filter(fact => rightFirstTime(fact) && fact.firstMs !== null)
      .map(fact => fact.firstMs as number);
    const allTimes = list
      .map(entry => entry.fact)
      .filter(fact => rightFirstTime(fact) && fact.firstMs !== null)
      .map(fact => fact.firstMs as number);
    const medianMs = median(times);
    stats.set(key, {
      a,
      b,
      seen: list.length,
      medianMs,
      band: medianMs === null ? null : bandFor(medianMs, filter.operation),
      accuracy:
        recent.length === 0 ? null : recent.filter(rightFirstTime).length / recent.length,
      shaky: recent.slice(-3).some(fact => !rightFirstTime(fact)),
      lastSeenAt: list.length === 0 ? null : list[list.length - 1].at,
      bestMs: allTimes.length === 0 ? null : Math.min(...allTimes),
    });
  }
  return stats;
}

export interface ProgressSummary {
  practiced: number;
  mastered: number;
  shaky: number;
  total: number;
}

export function summarize(stats: Map<string, FactStat>): ProgressSummary {
  let practiced = 0;
  let mastered = 0;
  let shaky = 0;
  stats.forEach(stat => {
    if (stat.seen > 0) practiced += 1;
    if (stat.band && isMastered(stat.band.id) && !stat.shaky) mastered += 1;
    if (stat.shaky) shaky += 1;
  });
  return { practiced, mastered, shaky, total: stats.size };
}

// Small seeded generator, so the placement check is the same every time.
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const MISSING_ORDER: Missing[] = ['result', 'left', 'right'];

/**
 * The placement check and every later skill check: all 45 families once, in
 * the same order, with the same missing member and operand order, so results
 * compare like with like over time.
 */
export function assessmentPlan(): PlannedCard[] {
  const random = seeded(20261130);
  const families = allFamilies();
  for (let i = families.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [families[i], families[j]] = [families[j], families[i]];
  }
  return families.map(({ a, b }, index) => {
    const swap = index % 2 === 1;
    return {
      left: swap ? b : a,
      right: swap ? a : b,
      missing: MISSING_ORDER[index % 3],
    };
  });
}

export function hasAssessment(sessions: SavedSession[], operation: OperationMode) {
  return sessions.some(session => session.kind === 'assessment' && session.operation === operation);
}

export function lastAssessment(
  sessions: SavedSession[],
  operation: OperationMode,
  inputMode?: InputMode
): SavedSession | null {
  const list = sessions
    .filter(
      session =>
        session.kind === 'assessment' &&
        session.operation === operation &&
        (!inputMode || session.inputMode === inputMode)
    )
    .sort((x, y) => x.startedAt.localeCompare(y.startedAt));
  return list.length > 0 ? list[list.length - 1] : null;
}

export const RECOMMENDED_CARDS = 15;
const REVIEW_CARDS = 3;

export interface Recommendation {
  kind: 'placement' | 'practice';
  cards: PlannedCard[];
  /** Short title for the button. */
  title: string;
  /** One friendly sentence on why. */
  reason: string;
}

function cardFor(a: number, b: number, random: () => number): PlannedCard {
  const swap = random() < 0.5;
  return {
    left: swap ? b : a,
    right: swap ? a : b,
    missing: MISSING_ORDER[Math.floor(random() * 3)],
  };
}

/**
 * The next session to suggest. Before any placement check, the check itself.
 * After it: missed facts first, then the slowest, then a few fast ones not seen
 * for a while (spaced review). Each family appears once; order is mixed.
 */
export function recommend(
  sessions: SavedSession[],
  operation: OperationMode,
  random: () => number = Math.random
): Recommendation {
  if (!hasAssessment(sessions, operation)) {
    return {
      kind: 'placement',
      cards: assessmentPlan(),
      title: 'Placement Check',
      reason: 'A quick check of all 45 facts shows where to start. Go at your best speed.',
    };
  }

  const stats = [...factStats(sessions, { operation }).values()];
  const slowFirst = (x: FactStat, y: FactStat) =>
    (y.medianMs ?? Number.POSITIVE_INFINITY) - (x.medianMs ?? Number.POSITIVE_INFINITY);
  const notMastered = (stat: FactStat) => !stat.band || !isMastered(stat.band.id);

  const shaky = stats.filter(stat => stat.shaky).sort(slowFirst);
  const slow = stats.filter(stat => !stat.shaky && notMastered(stat)).sort(slowFirst);
  const review = stats
    .filter(stat => !stat.shaky && !notMastered(stat))
    .sort((x, y) => (x.lastSeenAt ?? '').localeCompare(y.lastSeenAt ?? ''));

  const work = [...shaky, ...slow].slice(0, RECOMMENDED_CARDS - REVIEW_CARDS);
  // Few facts left to work on: top up with the oldest-seen review facts.
  const reviewCount = Math.min(review.length, RECOMMENDED_CARDS - work.length);
  const picked = [...work, ...review.slice(0, reviewCount)];

  for (let i = picked.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }
  const cards = picked.map(stat => cardFor(stat.a, stat.b, random));

  let reason: string;
  if (work.length === 0) {
    reason = 'Every fact is Proficient or faster. Keep them sharp with a quick review.';
  } else if (shaky.length > 0) {
    const misses = Math.min(shaky.length, work.length);
    reason = `${misses === 1 ? 'A recent miss' : `${misses} recent misses`}, the slowest facts, and a few you know well.`;
  } else {
    reason = `Your ${work.length} slowest facts, plus a few you know well to keep them fresh.`;
  }
  return {
    kind: 'practice',
    cards,
    title: `Practice ${cards.length} Facts`,
    reason,
  };
}
