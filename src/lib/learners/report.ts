// The printable progress report for a parent or teacher (finishing plan,
// Phase 5). Pure: builds the numbers and sentences; the screen lays them out.

import type { OperationMode } from '../types';
import { factStats, FactStat, InputMode, isMastered, summarize } from './facts';
import type { SavedSession } from './learnerStore';
import { factName, formatSeconds, typicalMs } from './progressText';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface CheckLine {
  date: string;
  typical: string;
  rightFirstTime: string;
}

export interface ModeReport {
  inputMode: InputMode;
  stats: Map<string, FactStat>;
  practiced: number;
  mastered: number;
  firstCheck: CheckLine | null;
  latestCheck: CheckLine | null;
  /** e.g. "0.6 s faster than the first skill check" */
  change: string | null;
  strengths: string[];
  workOn: string[];
}

export interface OperationReport {
  operation: OperationMode;
  modes: ModeReport[];
  sessionsLast30: number;
  cardsLast30: number;
}

function day(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function checkLine(session: SavedSession): CheckLine {
  const typical = typicalMs(session);
  const right = session.facts.filter(fact => fact.outcome === 'correct_first_try').length;
  return {
    date: day(session.startedAt),
    typical: typical === null ? 'no right answers' : formatSeconds(typical),
    rightFirstTime: `${right} of ${session.facts.length}`,
  };
}

function modeReport(
  sessions: SavedSession[],
  operation: OperationMode,
  inputMode: InputMode
): ModeReport | null {
  const mine = sessions
    .filter(session => session.operation === operation && session.inputMode === inputMode)
    .sort((x, y) => x.startedAt.localeCompare(y.startedAt));
  if (mine.length === 0) return null;
  const stats = factStats(mine, { operation, inputMode });
  const summary = summarize(stats);
  const checks = mine.filter(session => session.kind === 'assessment');
  const first = checks[0] ?? null;
  const latest = checks.length > 1 ? checks[checks.length - 1] : null;
  const firstTypical = first ? typicalMs(first) : null;
  const latestTypical = latest ? typicalMs(latest) : null;
  let change: string | null = null;
  if (firstTypical !== null && latestTypical !== null) {
    const diff = firstTypical - latestTypical;
    change =
      Math.abs(diff) < 50
        ? 'About the same speed as the first skill check'
        : diff > 0
          ? `${formatSeconds(diff)} faster than the first skill check`
          : `${formatSeconds(-diff)} slower than the first skill check`;
  }

  const all = [...stats.values()];
  const strengths = all
    .filter(stat => stat.band && isMastered(stat.band.id) && !stat.shaky && stat.medianMs !== null)
    .sort((x, y) => (x.medianMs as number) - (y.medianMs as number))
    .slice(0, 6)
    .map(stat => `${factName(stat, operation)} (${formatSeconds(stat.medianMs as number)})`);
  const missed = all.filter(stat => stat.shaky).map(stat => `${factName(stat, operation)} (missed recently)`);
  const slow = all
    .filter(stat => !stat.shaky && stat.band && !isMastered(stat.band.id) && stat.medianMs !== null)
    .sort((x, y) => (y.medianMs as number) - (x.medianMs as number))
    .map(stat => `${factName(stat, operation)} (${formatSeconds(stat.medianMs as number)})`);

  return {
    inputMode,
    stats,
    practiced: summary.practiced,
    mastered: summary.mastered,
    firstCheck: first ? checkLine(first) : null,
    latestCheck: latest ? checkLine(latest) : null,
    change,
    strengths,
    workOn: [...missed, ...slow].slice(0, 8),
  };
}

export function buildReport(
  sessions: SavedSession[],
  now: Date = new Date()
): OperationReport[] {
  const since = now.getTime() - 30 * DAY_MS;
  return (['addsub', 'multdiv'] as OperationMode[])
    .map(operation => {
      const modes = (['keypad', 'voice'] as InputMode[])
        .map(inputMode => modeReport(sessions, operation, inputMode))
        .filter((report): report is ModeReport => report !== null);
      const recent = sessions.filter(
        session => session.operation === operation && Date.parse(session.startedAt) >= since
      );
      return {
        operation,
        modes,
        sessionsLast30: recent.length,
        cardsLast30: recent.reduce((total, session) => total + session.facts.length, 0),
      };
    })
    .filter(report => report.modes.length > 0);
}

export const reportDate = (now: Date = new Date()) =>
  now.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
