import {
  addLearner,
  appendSession,
  buildBackup,
  cleanName,
  getActiveLearnerId,
  KeyValueStore,
  loadLearners,
  loadSessions,
  parseBackup,
  removeLearner,
  restoreBackup,
  SavedSession,
  setActiveLearnerId,
  toSavedSession,
} from '../learnerStore';
import type { ProblemRow, ScoredSession } from '../../timing/scorer';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async key => data.get(key) ?? null,
    setItem: async (key, value) => {
      data.set(key, value);
    },
    removeItem: async key => {
      data.delete(key);
    },
  };
}

const NOW = new Date('2026-12-01T15:00:00Z');

function row(left: number, right: number, attempts: number, firstMs: number | null): ProblemRow {
  return {
    problemId: `p${left}${right}`,
    index: 1,
    spec: { left, right, result: left + right, missing: 'result', correct: left + right },
    inputMode: 'keypad',
    outcome: attempts === 0 ? 'no_answer' : 'correct_first_try',
    attempts: Array.from({ length: attempts }, () => ({
      value: left + right,
      correct: true,
      via: 'keypad',
      responseMs: firstMs,
      captureLagMs: null,
      joinedTries: 0,
    })),
    firstResponseMs: firstMs,
    correctResponseMs: firstMs,
    captureLagMs: null,
    startupLagMs: 0,
    lostMs: 0,
    utterances: 0,
    unrecognized: 0,
    fragments: 0,
    digitTries: 0,
    restarts: 0,
    errors: {},
    flags: [],
    onsetSource: 'keypad',
    scorerVersion: 2,
  };
}

function scored(rows: ProblemRow[]): ScoredSession {
  return {
    scorerVersion: 2,
    engine: 'chrome',
    inputMode: 'keypad',
    onsetSource: 'keypad',
    rows,
    summary: {
      problems: rows.length,
      answeredCorrectly: rows.length,
      response: { count: 0, medianMs: null, spreadMs: null },
      captureLag: { count: 0, medianMs: null, spreadMs: null },
    },
  };
}

const meta = (learnerId: string, id = 's1') => ({
  id,
  learnerId,
  startedAt: '2026-12-01T14:58:00.000Z',
  endedAt: '2026-12-01T15:00:00.000Z',
  operation: 'addsub' as const,
  kind: 'learning' as const,
  plannedCards: 45,
});

describe('learnerStore', () => {
  it('adds learners with consent time and a cleaned name', async () => {
    const kv = memoryStore();
    const learner = await addLearner(kv, { name: '  Ada   Lovelace the Great Counter ', color: 'blue' }, NOW);
    expect(learner.name).toBe('Ada Lovelace the Gre');
    expect(learner.consentAt).toBe(NOW.toISOString());
    expect(await loadLearners(kv)).toEqual([learner]);
    expect(cleanName('  ')).toBe('');
  });

  it('saves only answered cards, with the fact family as a <= b', () => {
    const saved = toSavedSession(scored([row(7, 3, 1, 900), row(2, 2, 0, null)]), meta('L1'));
    expect(saved?.facts).toHaveLength(1);
    expect(saved?.facts[0]).toMatchObject({ a: 3, b: 7, left: 7, right: 3, firstMs: 900 });
    expect(toSavedSession(scored([row(2, 2, 0, null)]), meta('L1'))).toBeNull();
  });

  it('appends sessions once per id', async () => {
    const kv = memoryStore();
    const session = toSavedSession(scored([row(1, 2, 1, 800)]), meta('L1')) as SavedSession;
    await appendSession(kv, session);
    await appendSession(kv, session);
    expect(await loadSessions(kv, 'L1')).toHaveLength(1);
  });

  it('removes a learner with their sessions and active mark', async () => {
    const kv = memoryStore();
    const learner = await addLearner(kv, { name: 'Sam', color: 'green' }, NOW);
    await setActiveLearnerId(kv, learner.id);
    await appendSession(kv, toSavedSession(scored([row(1, 2, 1, 800)]), meta(learner.id)) as SavedSession);
    await removeLearner(kv, learner.id);
    expect(await loadLearners(kv)).toEqual([]);
    expect(await loadSessions(kv, learner.id)).toEqual([]);
    expect(await getActiveLearnerId(kv)).toBeNull();
  });

  it('round-trips a backup and merges without duplicates', async () => {
    const phone = memoryStore();
    const learner = await addLearner(phone, { name: 'Sam', color: 'green' }, NOW);
    await appendSession(phone, toSavedSession(scored([row(1, 2, 1, 800)]), meta(learner.id)) as SavedSession);
    const text = JSON.stringify(await buildBackup(phone, NOW));

    const laptop = memoryStore();
    const backup = parseBackup(text);
    if (typeof backup === 'string') throw new Error(backup);
    expect(await restoreBackup(laptop, backup)).toEqual({ learnersAdded: 1, sessionsAdded: 1 });
    expect(await restoreBackup(laptop, backup)).toEqual({ learnersAdded: 0, sessionsAdded: 0 });
    expect(await loadSessions(laptop, learner.id)).toHaveLength(1);
  });

  it('rejects files that are not backups', () => {
    expect(parseBackup('hello')).toBe('That file is not a mathflash backup.');
    expect(parseBackup('{"app":"other"}')).toBe('That file is not a mathflash backup.');
    expect(parseBackup('{"app":"mathflash","version":2}')).toBe(
      'That backup is from a newer version of mathflash.'
    );
  });

  it('survives damaged storage', async () => {
    const kv = memoryStore();
    kv.data.set('mf:v1:learners', '{not json');
    expect(await loadLearners(kv)).toEqual([]);
  });
});
