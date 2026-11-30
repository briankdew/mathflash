import {
  allFamilies,
  assessmentPlan,
  bandFor,
  factStats,
  familyKey,
  recommend,
  summarize,
} from '../facts';
import type { SavedFact, SavedSession } from '../learnerStore';

function fact(a: number, b: number, firstMs: number | null, ok = true): SavedFact {
  return {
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
  };
}

function session(
  id: string,
  facts: SavedFact[],
  extra: Partial<SavedSession> = {}
): SavedSession {
  return {
    id,
    learnerId: 'L1',
    startedAt: `2026-12-0${id.length}T10:00:00.000Z`,
    endedAt: '',
    operation: 'addsub',
    inputMode: 'keypad',
    kind: 'learning',
    engine: 'chrome',
    onsetSource: 'keypad',
    scorerVersion: 2,
    plannedCards: facts.length,
    facts,
    ...extra,
  };
}

const fixedRandom = () => 0.3;

describe('facts', () => {
  it("uses Brian's bands, rounded to tenths as the old report did", () => {
    expect(bandFor(949, 'addsub').label).toBe('Exceptional');
    expect(bandFor(950, 'addsub').label).toBe('Advanced');
    expect(bandFor(1900, 'addsub').label).toBe('Proficient');
    expect(bandFor(3500, 'addsub').label).toBe('Slow');
    expect(bandFor(3500, 'multdiv').label).toBe('Moderate');
    expect(bandFor(20000, 'multdiv').label).toBe('Very slow');
  });

  it('has 45 families and a fixed placement check covering each once', () => {
    expect(allFamilies()).toHaveLength(45);
    const plan = assessmentPlan();
    expect(plan).toEqual(assessmentPlan());
    expect(new Set(plan.map(card => familyKey(card.left, card.right))).size).toBe(45);
    expect(new Set(plan.map(card => card.missing))).toEqual(new Set(['result', 'left', 'right']));
  });

  it('rates a family by the median of recent right-first-time answers', () => {
    const stats = factStats(
      [
        session('a', [fact(3, 4, 4000), fact(2, 2, 800)]),
        session('bb', [fact(4, 3, 1200), fact(3, 4, 1000)]),
        session('ccc', [fact(3, 4, 900, false)]),
      ],
      { operation: 'addsub' }
    );
    const family = stats.get('3,4');
    expect(family).toMatchObject({ seen: 4, medianMs: 1200, shaky: true, bestMs: 1000 });
    expect(family?.accuracy).toBeCloseTo(0.75);
    expect(stats.get('1,1')?.seen).toBe(0);
    expect(summarize(stats)).toEqual({ practiced: 2, mastered: 1, shaky: 1, total: 45 });
  });

  it('keeps keypad and voice apart when asked', () => {
    const sessions = [
      session('a', [fact(1, 2, 700)]),
      session('bb', [fact(1, 2, 2500)], { inputMode: 'voice' }),
    ];
    expect(factStats(sessions, { operation: 'addsub', inputMode: 'keypad' }).get('1,2')?.medianMs).toBe(700);
    expect(factStats(sessions, { operation: 'addsub', inputMode: 'voice' }).get('1,2')?.medianMs).toBe(2500);
  });

  it('suggests the placement check first', () => {
    expect(recommend([], 'addsub', fixedRandom).kind).toBe('placement');
  });

  it('after placement: misses, then slowest, then a little review', () => {
    const placement = allFamilies().map(({ a, b }) => fact(a, b, 1000 + a * 100 + b * 10));
    placement[0] = fact(1, 1, 900, false);
    const rec = recommend(
      [session('a', placement, { kind: 'assessment' })],
      'addsub',
      fixedRandom
    );
    expect(rec.kind).toBe('practice');
    expect(rec.cards).toHaveLength(15);
    const keys = rec.cards.map(card => familyKey(card.left, card.right));
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain('1,1');
    expect(keys).toContain('9,9');
  });
});
