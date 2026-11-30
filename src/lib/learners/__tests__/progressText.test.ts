import { sessionFeedback } from '../progressText';
import type { SavedFact, SavedSession } from '../learnerStore';

const fact = (a: number, b: number, firstMs: number, ok = true): SavedFact => ({
  a,
  b,
  left: a,
  right: b,
  missing: 'result',
  correct: a + b,
  outcome: ok ? 'correct_first_try' : 'wrong_then_correct',
  firstMs,
  correctMs: firstMs,
  attempts: ok ? 1 : 2,
});

const session = (id: string, day: number, facts: SavedFact[]): SavedSession => ({
  id,
  learnerId: 'L1',
  startedAt: `2026-12-0${day}T10:00:00.000Z`,
  endedAt: '',
  operation: 'addsub',
  inputMode: 'keypad',
  kind: 'learning',
  engine: 'chrome',
  onsetSource: 'keypad',
  scorerVersion: 2,
  plannedCards: facts.length,
  facts,
});

describe('sessionFeedback', () => {
  it('praises personal bests and improvement, and names what to work on', () => {
    const first = session('s1', 1, [fact(7, 8, 2600), fact(6, 9, 2400), fact(2, 3, 900)]);
    const second = session('s2', 2, [fact(7, 8, 1300), fact(6, 9, 3000, false), fact(2, 3, 2200)]);
    const feedback = sessionFeedback(second, [first, second], 'Sam');
    expect(feedback.headline).toBe("You're getting faster, Sam!");
    expect(feedback.accuracyLine).toBe('2 of 3 right the first time');
    expect(feedback.didWell[0]).toBe('New personal best: 7 + 8 (1.3 s)');
    expect(feedback.workOn).toEqual(['Missed: 6 + 9', 'Speed up: 2 + 3 (2.2 s)']);
    expect(feedback.ceilingNote).toBeNull();
  });

  it('adds the speed-ceiling note when answers are near the limit', () => {
    const fast = session('s1', 1, [fact(1, 1, 700), fact(1, 2, 800), fact(2, 2, 750)]);
    const feedback = sessionFeedback(fast, [fast], 'Sam');
    expect(feedback.speedLine).toBe('Typical answer: 0.8 s (Exceptional)');
    expect(feedback.ceilingNote).toMatch(/fastest time the app can measure/);
    expect(feedback.didWell).toContain('Every fact right the first time');
  });
});
