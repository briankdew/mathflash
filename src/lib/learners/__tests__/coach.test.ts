import { chooseNudge } from '../coach';
import type { SavedFact, SavedSession } from '../learnerStore';

const fact = (ms: number): SavedFact => ({
  a: 2,
  b: 3,
  left: 2,
  right: 3,
  missing: 'result',
  correct: 5,
  outcome: 'correct_first_try',
  firstMs: ms,
  correctMs: ms,
  attempts: 1,
});

const session = (id: string, day: number, ms: number, kind: 'learning' | 'assessment' = 'learning'): SavedSession => ({
  id,
  learnerId: 'L1',
  startedAt: new Date(Date.UTC(2026, 11, day, 10)).toISOString(),
  endedAt: '',
  operation: 'addsub',
  inputMode: 'keypad',
  kind,
  engine: 'chrome',
  onsetSource: 'keypad',
  scorerVersion: 2,
  plannedCards: 3,
  facts: [fact(ms), fact(ms), fact(ms)],
});

const on = (day: number) => new Date(Date.UTC(2026, 11, day, 12));

describe('chooseNudge', () => {
  it('says nothing before a placement check or right after one', () => {
    expect(chooseNudge([session('a', 1, 2000)], 'Sam', {}, on(2))).toBeNull();
    expect(chooseNudge([session('c', 1, 2000, 'assessment')], 'Sam', {}, on(2))).toBeNull();
  });

  it('notices clearly faster practice first', () => {
    const sessions = [
      session('c', 1, 2000, 'assessment'),
      session('p1', 2, 1500),
      session('p2', 3, 1400),
      session('p3', 4, 1500),
    ];
    const nudge = chooseNudge(sessions, 'Sam', {}, on(4));
    expect(nudge?.reason).toBe('faster');
    expect(nudge?.text).toMatch(/much faster lately, Sam/);
  });

  it('welcomes back after a week away, and stays quiet for 3 days once dismissed', () => {
    const sessions = [session('c', 1, 2000, 'assessment')];
    const nudge = chooseNudge(sessions, 'Sam', {}, on(10));
    expect(nudge?.reason).toBe('away');
    const dismissed = { [nudge!.id]: on(10).toISOString() };
    expect(chooseNudge(sessions, 'Sam', dismissed, on(12))).toBeNull();
    expect(chooseNudge(sessions, 'Sam', dismissed, on(14))?.reason).toBe('away');
  });

  it('suggests a regular check after two weeks of practice', () => {
    const sessions = [
      session('c', 1, 2000, 'assessment'),
      session('p1', 13, 1900),
      session('p2', 14, 1950),
      session('p3', 15, 2000),
    ];
    expect(chooseNudge(sessions, 'Sam', {}, on(16))?.text).toBe(
      "It's been 15 days since your last addition and subtraction skill check, Sam. A new one shows your progress."
    );
  });
});
