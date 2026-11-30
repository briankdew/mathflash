// Friendly words about progress: the end-of-session summary (finishing plan,
// Phase 4). Pure, so the wording can be tested.

import type { OperationMode } from '../types';
import { bandFor, factStats, familyKey, isMastered } from './facts';
import type { SavedFact, SavedSession } from './learnerStore';

export function formatSeconds(ms: number) {
  return `${(ms / 1000).toFixed(1)} s`;
}

export function factName(fact: { a: number; b: number }, operation: OperationMode) {
  const sign = operation === 'addsub' ? '+' : '×';
  return `${fact.a} ${sign} ${fact.b}`;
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

export function typicalMs(session: SavedSession): number | null {
  return median(
    session.facts
      .filter(fact => rightFirstTime(fact) && fact.firstMs !== null)
      .map(fact => fact.firstMs as number)
  );
}

/** Near this, timing is at the edge of what a browser can measure reliably. */
export const SPEED_CEILING_MS = 950;

export interface SessionFeedback {
  headline: string;
  /** e.g. "14 of 15 right the first time" */
  accuracyLine: string;
  /** e.g. "Typical answer: 1.6 s (Proficient)" */
  speedLine: string | null;
  didWell: string[];
  workOn: string[];
  /** Shown near the speed ceiling. */
  ceilingNote: string | null;
}

export function sessionFeedback(
  session: SavedSession,
  history: SavedSession[],
  learnerName: string
): SessionFeedback {
  const { operation } = session;
  const before = history.filter(
    other => other.id !== session.id && other.startedAt < session.startedAt
  );
  const total = session.facts.length;
  const firstTime = session.facts.filter(rightFirstTime).length;
  const accuracy = total === 0 ? 0 : firstTime / total;
  const typical = typicalMs(session);

  const didWell: string[] = [];
  const workOn: string[] = [];

  // Personal bests: faster than ever before on that family, same input mode.
  const previous = factStats(before, { operation, inputMode: session.inputMode });
  const bests = session.facts
    .filter(fact => rightFirstTime(fact) && fact.firstMs !== null)
    .filter(fact => {
      const best = previous.get(familyKey(fact.a, fact.b))?.bestMs;
      return best !== null && best !== undefined && (fact.firstMs as number) < best;
    })
    .sort((x, y) => (x.firstMs as number) - (y.firstMs as number));
  if (bests.length > 0) {
    const names = bests
      .slice(0, 3)
      .map(fact => `${factName(fact, operation)} (${formatSeconds(fact.firstMs as number)})`)
      .join(', ');
    didWell.push(
      bests.length === 1
        ? `New personal best: ${names}`
        : `${bests.length} new personal bests, including ${names}`
    );
  }

  // Compared with the last session of the same kind, operation and input mode.
  const last = [...before]
    .filter(
      other =>
        other.operation === operation &&
        other.inputMode === session.inputMode &&
        other.kind === session.kind
    )
    .sort((x, y) => x.startedAt.localeCompare(y.startedAt))
    .pop();
  const lastTypical = last ? typicalMs(last) : null;
  if (typical !== null && lastTypical !== null && lastTypical - typical >= 100) {
    didWell.push(`${formatSeconds(lastTypical - typical)} faster than last time`);
  }

  const fastCount = session.facts.filter(
    fact =>
      rightFirstTime(fact) &&
      fact.firstMs !== null &&
      isMastered(bandFor(fact.firstMs, operation).id)
  ).length;
  if (fastCount > 0) {
    didWell.push(`${fastCount} ${fastCount === 1 ? 'fact' : 'facts'} at Proficient speed or faster`);
  }
  if (firstTime === total && total > 0) {
    didWell.push('Every fact right the first time');
  }

  const missed = session.facts.filter(fact => !rightFirstTime(fact));
  if (missed.length > 0) {
    const names = [...new Set(missed.map(fact => factName(fact, operation)))].slice(0, 4);
    workOn.push(`Missed: ${names.join(', ')}`);
  }
  const slowest = session.facts
    .filter(
      fact =>
        rightFirstTime(fact) &&
        fact.firstMs !== null &&
        !isMastered(bandFor(fact.firstMs, operation).id)
    )
    .sort((x, y) => (y.firstMs as number) - (x.firstMs as number))
    .slice(0, 3);
  if (slowest.length > 0) {
    workOn.push(
      `Speed up: ${slowest
        .map(fact => `${factName(fact, operation)} (${formatSeconds(fact.firstMs as number)})`)
        .join(', ')}`
    );
  }

  let headline: string;
  if (bests.length > 0 || didWell.some(line => line.includes('faster than last time'))) {
    headline = `You're getting faster, ${learnerName}!`;
  } else if (accuracy >= 0.9) {
    headline = `Great work, ${learnerName}!`;
  } else if (accuracy >= 0.7) {
    headline = `Good practice, ${learnerName}!`;
  } else {
    headline = `Nice effort, ${learnerName}. Practice makes it automatic.`;
  }

  return {
    headline,
    accuracyLine: `${firstTime} of ${total} right the first time`,
    speedLine:
      typical === null
        ? null
        : `Typical answer: ${formatSeconds(typical)} (${bandFor(typical, operation).label})`,
    didWell,
    workOn,
    ceilingNote:
      typical !== null && typical < SPEED_CEILING_MS
        ? 'You are close to the fastest time the app can measure reliably. You may still be getting faster. Keep practicing to stay blazingly fast and deadly accurate.'
        : null,
  };
}
