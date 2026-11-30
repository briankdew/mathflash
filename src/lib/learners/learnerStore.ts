// Learner profiles and their saved sessions, kept on this device only
// (finishing plan, Phase 2). No server: a backup file moves data between
// devices. Pure functions over a small key-value interface, so tests can use a
// plain Map and the app uses AsyncStorage (localStorage on the web).

import type { OperationMode } from '../types';
import type { OnsetSource, ProblemOutcome, ScoredSession } from '../timing/scorer';
import type { RecordEngine, RecordInputMode } from '../timing/sessionRecord';

export interface KeyValueStore {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

export const LEARNER_COLORS = ['blue', 'green', 'red', 'beige', 'gray'] as const;
export type LearnerColor = (typeof LEARNER_COLORS)[number];

export interface Learner {
  id: string;
  name: string;
  color: LearnerColor;
  createdAt: string;
  /** When a parent, guardian or teacher accepted what is stored. */
  consentAt: string;
}

export type SessionKind = 'learning' | 'assessment';

/** One card of a saved session. `a <= b` names the fact family. */
export interface SavedFact {
  a: number;
  b: number;
  left: number;
  right: number;
  missing: 'left' | 'right' | 'result';
  correct: number;
  outcome: ProblemOutcome;
  firstMs: number | null;
  correctMs: number | null;
  attempts: number;
}

export interface SavedSession {
  id: string;
  learnerId: string;
  startedAt: string;
  endedAt: string;
  operation: OperationMode;
  inputMode: RecordInputMode;
  kind: SessionKind;
  engine: RecordEngine;
  onsetSource: OnsetSource;
  scorerVersion: number;
  /** Cards the session was set up with; fewer facts means it was ended early. */
  plannedCards: number;
  facts: SavedFact[];
}

export interface BackupFile {
  app: 'mathflash';
  version: 1;
  exportedAt: string;
  learners: Learner[];
  sessions: SavedSession[];
}

const KEY_LEARNERS = 'mf:v1:learners';
const KEY_ACTIVE = 'mf:v1:active';
const KEY_LAST_BACKUP = 'mf:v1:lastBackup';
const sessionsKey = (learnerId: string) => `mf:v1:sessions:${learnerId}`;

export const MAX_NAME_LENGTH = 20;

async function readJson<T>(kv: KeyValueStore, key: string, fallback: T): Promise<T> {
  try {
    const text = await kv.getItem(key);
    return text ? (JSON.parse(text) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function newId(prefix: string, now: Date = new Date()) {
  return `${prefix}-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function cleanName(name: string) {
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
}

export async function loadLearners(kv: KeyValueStore): Promise<Learner[]> {
  const learners = await readJson<Learner[]>(kv, KEY_LEARNERS, []);
  return Array.isArray(learners) ? learners : [];
}

export async function addLearner(
  kv: KeyValueStore,
  input: { name: string; color: LearnerColor },
  now: Date = new Date()
): Promise<Learner> {
  const learners = await loadLearners(kv);
  const learner: Learner = {
    id: newId('learner', now),
    name: cleanName(input.name),
    color: input.color,
    createdAt: now.toISOString(),
    consentAt: now.toISOString(),
  };
  await kv.setItem(KEY_LEARNERS, JSON.stringify([...learners, learner]));
  return learner;
}

/** Removes the learner and every session saved for them. */
export async function removeLearner(kv: KeyValueStore, learnerId: string) {
  const learners = await loadLearners(kv);
  await kv.setItem(
    KEY_LEARNERS,
    JSON.stringify(learners.filter(learner => learner.id !== learnerId))
  );
  await kv.removeItem(sessionsKey(learnerId));
  await kv.removeItem(`mf:v1:nudges:${learnerId}`);
  if ((await getActiveLearnerId(kv)) === learnerId) {
    await kv.removeItem(KEY_ACTIVE);
  }
}

export async function getActiveLearnerId(kv: KeyValueStore): Promise<string | null> {
  try {
    return await kv.getItem(KEY_ACTIVE);
  } catch {
    return null;
  }
}

export async function setActiveLearnerId(kv: KeyValueStore, learnerId: string | null) {
  if (learnerId) {
    await kv.setItem(KEY_ACTIVE, learnerId);
  } else {
    await kv.removeItem(KEY_ACTIVE);
  }
}

export async function loadSessions(
  kv: KeyValueStore,
  learnerId: string
): Promise<SavedSession[]> {
  const sessions = await readJson<SavedSession[]>(kv, sessionsKey(learnerId), []);
  return Array.isArray(sessions) ? sessions : [];
}

export async function appendSession(kv: KeyValueStore, session: SavedSession) {
  const sessions = await loadSessions(kv, session.learnerId);
  if (sessions.some(saved => saved.id === session.id)) {
    return;
  }
  await kv.setItem(
    sessionsKey(session.learnerId),
    JSON.stringify([...sessions, session])
  );
}

export interface SessionMeta {
  id: string;
  learnerId: string;
  startedAt: string;
  endedAt: string;
  operation: OperationMode;
  kind: SessionKind;
  plannedCards: number;
}

/** Turns a scored session into what is saved; null if nothing was answered. */
export function toSavedSession(
  scored: ScoredSession,
  meta: SessionMeta
): SavedSession | null {
  const facts: SavedFact[] = scored.rows
    .filter(row => row.attempts.length > 0)
    .map(row => {
      const left = row.spec.left ?? 0;
      const right = row.spec.right ?? 0;
      return {
        a: Math.min(left, right),
        b: Math.max(left, right),
        left,
        right,
        missing: row.spec.missing ?? 'result',
        correct: row.spec.correct ?? 0,
        outcome: row.outcome,
        firstMs: row.firstResponseMs,
        correctMs: row.correctResponseMs,
        attempts: row.attempts.length,
      };
    });
  if (facts.length === 0) {
    return null;
  }
  return {
    ...meta,
    inputMode: scored.inputMode,
    engine: scored.engine,
    onsetSource: scored.onsetSource,
    scorerVersion: scored.scorerVersion,
    facts,
  };
}

export async function buildBackup(
  kv: KeyValueStore,
  now: Date = new Date()
): Promise<BackupFile> {
  const learners = await loadLearners(kv);
  const sessions: SavedSession[] = [];
  for (const learner of learners) {
    sessions.push(...(await loadSessions(kv, learner.id)));
  }
  return { app: 'mathflash', version: 1, exportedAt: now.toISOString(), learners, sessions };
}

export async function markBackedUp(kv: KeyValueStore, now: Date = new Date()) {
  await kv.setItem(KEY_LAST_BACKUP, now.toISOString());
}

export async function getLastBackupAt(kv: KeyValueStore): Promise<string | null> {
  try {
    return await kv.getItem(KEY_LAST_BACKUP);
  } catch {
    return null;
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function isLearner(value: unknown): value is Learner {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    LEARNER_COLORS.includes(value.color as LearnerColor) &&
    typeof value.createdAt === 'string' &&
    typeof value.consentAt === 'string'
  );
}

function isSession(value: unknown): value is SavedSession {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.learnerId === 'string' &&
    (value.operation === 'addsub' || value.operation === 'multdiv') &&
    Array.isArray(value.facts)
  );
}

/** Reads a backup file's text; returns what to tell the user if it is not one. */
export function parseBackup(text: string): BackupFile | string {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return 'That file is not a mathflash backup.';
  }
  if (!isObject(data) || data.app !== 'mathflash') {
    return 'That file is not a mathflash backup.';
  }
  if (data.version !== 1) {
    return 'That backup is from a newer version of mathflash.';
  }
  const learners = Array.isArray(data.learners) ? data.learners.filter(isLearner) : [];
  const sessions = Array.isArray(data.sessions) ? data.sessions.filter(isSession) : [];
  return {
    app: 'mathflash',
    version: 1,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
    learners,
    sessions,
  };
}

/**
 * Adds a backup to what is on this device. Nothing is overwritten or lost:
 * learners and sessions already here (same id) are kept as they are.
 */
export async function restoreBackup(kv: KeyValueStore, backup: BackupFile) {
  const learners = await loadLearners(kv);
  const known = new Set(learners.map(learner => learner.id));
  const added = backup.learners.filter(learner => !known.has(learner.id));
  await kv.setItem(KEY_LEARNERS, JSON.stringify([...learners, ...added]));

  const allIds = new Set([...known, ...added.map(learner => learner.id)]);
  let sessionsAdded = 0;
  for (const learnerId of allIds) {
    const incoming = backup.sessions.filter(session => session.learnerId === learnerId);
    if (incoming.length === 0) continue;
    const current = await loadSessions(kv, learnerId);
    const have = new Set(current.map(session => session.id));
    const fresh = incoming.filter(session => !have.has(session.id));
    if (fresh.length === 0) continue;
    sessionsAdded += fresh.length;
    const merged = [...current, ...fresh].sort((x, y) =>
      x.startedAt.localeCompare(y.startedAt)
    );
    await kv.setItem(sessionsKey(learnerId), JSON.stringify(merged));
  }
  return { learnersAdded: added.length, sessionsAdded };
}

const nudgesKey = (learnerId: string) => `mf:v1:nudges:${learnerId}`;

/** Coach nudges this learner dismissed: nudge id -> when. */
export async function loadDismissedNudges(
  kv: KeyValueStore,
  learnerId: string
): Promise<Record<string, string>> {
  const value = await readJson<Record<string, string>>(kv, nudgesKey(learnerId), {});
  return isObject(value) ? (value as Record<string, string>) : {};
}

export async function dismissNudge(
  kv: KeyValueStore,
  learnerId: string,
  nudgeId: string,
  now: Date = new Date()
) {
  const dismissed = await loadDismissedNudges(kv, learnerId);
  await kv.setItem(
    nudgesKey(learnerId),
    JSON.stringify({ ...dismissed, [nudgeId]: now.toISOString() })
  );
}

const KEY_NOTICES = 'mf:v1:notices';

/** Device reminders dismissed (install, backup): id -> when. */
export async function loadDismissedNotices(kv: KeyValueStore): Promise<Record<string, string>> {
  const value = await readJson<Record<string, string>>(kv, KEY_NOTICES, {});
  return isObject(value) ? (value as Record<string, string>) : {};
}

export async function dismissNotice(kv: KeyValueStore, id: string, now: Date = new Date()) {
  const dismissed = await loadDismissedNotices(kv);
  await kv.setItem(KEY_NOTICES, JSON.stringify({ ...dismissed, [id]: now.toISOString() }));
}
