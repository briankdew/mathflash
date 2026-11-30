// Coach nudges (finishing plan, Phase 5): at most one suggestion at a time to
// take a new skill check, with a friendly reason. Easy to dismiss; a dismissed
// nudge stays away for a few days, so it never nags.

import type { OperationMode } from '../types';
import { lastAssessment } from './facts';
import type { SavedSession } from './learnerStore';
import { typicalMs } from './progressText';

const DAY_MS = 24 * 60 * 60 * 1000;

export const NUDGE_RULES = {
  /** Days since the last skill check before suggesting another. */
  checkEveryDays: 14,
  /** Practice sessions since the last check needed for that. */
  minSessionsSince: 3,
  /** Days away from the app that count as a break. */
  awayDays: 7,
  /** Recent typical time this much faster than the last check (0.2 = 20%). */
  fasterBy: 0.2,
  /** Recent practice sessions compared with the last check. */
  recentSessions: 3,
  /** Days a dismissed nudge stays hidden. */
  snoozeDays: 3,
};

export type NudgeReason = 'faster' | 'away' | 'time';

export interface CoachNudge {
  /** The same reason for the same operation keeps the same id. */
  id: string;
  operation: OperationMode;
  reason: NudgeReason;
  text: string;
}

const OPERATION_NAMES: Record<OperationMode, string> = {
  addsub: 'addition and subtraction',
  multdiv: 'multiplication and division',
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((x, y) => x - y);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function nudgeFor(
  sessions: SavedSession[],
  operation: OperationMode,
  name: string,
  now: Date
): CoachNudge | null {
  const check = lastAssessment(sessions, operation);
  if (!check) {
    return null; // The home screen already recommends the placement check.
  }
  const since = sessions
    .filter(
      session =>
        session.operation === operation &&
        session.kind === 'learning' &&
        session.startedAt > check.startedAt
    )
    .sort((x, y) => x.startedAt.localeCompare(y.startedAt));
  const op = OPERATION_NAMES[operation];

  // 1. Detected improvement: recent practice clearly faster than the last check,
  //    compared in the same input mode.
  const recent = since.filter(session => session.inputMode === check.inputMode).slice(-NUDGE_RULES.recentSessions);
  const recentTypical = median(
    recent.map(typicalMs).filter((ms): ms is number => ms !== null)
  );
  const checkTypical = typicalMs(check);
  if (
    recent.length >= NUDGE_RULES.recentSessions &&
    recentTypical !== null &&
    checkTypical !== null &&
    recentTypical <= checkTypical * (1 - NUDGE_RULES.fasterBy)
  ) {
    return {
      id: `faster:${operation}:${check.id}`,
      operation,
      reason: 'faster',
      text: `You've been answering ${op} facts much faster lately, ${name}. Take a skill check to see how far you've come!`,
    };
  }

  // 2. Back after a break.
  const lastAny = [...sessions].sort((x, y) => x.startedAt.localeCompare(y.startedAt)).pop();
  const lastOp = since.length > 0 ? since[since.length - 1] : check;
  if (lastAny && now.getTime() - Date.parse(lastAny.startedAt) >= NUDGE_RULES.awayDays * DAY_MS) {
    return {
      id: `away:${operation}:${lastOp.id}`,
      operation,
      reason: 'away',
      text: `Welcome back, ${name}! A quick ${op} skill check will show what stuck while you were away.`,
    };
  }

  // 3. Time for a regular check.
  const days = Math.floor((now.getTime() - Date.parse(check.startedAt)) / DAY_MS);
  if (days >= NUDGE_RULES.checkEveryDays && since.length >= NUDGE_RULES.minSessionsSince) {
    return {
      id: `time:${operation}:${check.id}`,
      operation,
      reason: 'time',
      text: `It's been ${days} days since your last ${op} skill check, ${name}. A new one shows your progress.`,
    };
  }
  return null;
}

/** The one nudge to show now, or null. `dismissed` maps nudge id -> ISO time. */
export function chooseNudge(
  sessions: SavedSession[],
  learnerName: string,
  dismissed: Record<string, string>,
  now: Date = new Date()
): CoachNudge | null {
  const order: NudgeReason[] = ['faster', 'away', 'time'];
  const candidates = (['addsub', 'multdiv'] as OperationMode[])
    .map(operation => nudgeFor(sessions, operation, learnerName, now))
    .filter((nudge): nudge is CoachNudge => nudge !== null)
    .filter(nudge => {
      const at = dismissed[nudge.id];
      return !at || now.getTime() - Date.parse(at) >= NUDGE_RULES.snoozeDays * DAY_MS;
    })
    .sort((x, y) => order.indexOf(x.reason) - order.indexOf(y.reason));
  return candidates[0] ?? null;
}
