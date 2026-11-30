import { createOnsetDetector } from '../onsetDetector';

// Feeds 10 ms frames from a list of [durationMs, level] pieces.
function run(pieces: [number, number][]) {
  const detector = createOnsetDetector();
  const events: { kind: string; t: number }[] = [];
  let t = 0;
  for (const [duration, level] of pieces) {
    for (let elapsed = 0; elapsed < duration; elapsed += 10) {
      const event = detector.feed(level, t);
      if (event) events.push({ kind: event.kind, t: event.t });
      t += 10;
    }
  }
  return { events, detector };
}

describe('onsetDetector', () => {
  it('learns the room, then marks where speech began and ended', () => {
    const { events, detector } = run([
      [1000, 0.004],
      [500, 0.005],
      [400, 0.08],
      [600, 0.005],
    ]);
    expect(detector.getNoiseFloor()).toBeLessThan(0.006);
    expect(events).toEqual([
      { kind: 'onset', t: 1500 },
      { kind: 'offset', t: 1900 },
    ]);
  });

  it('ignores a click shorter than 60 ms', () => {
    const { events } = run([
      [1000, 0.004],
      [30, 0.2],
      [500, 0.004],
    ]);
    expect(events).toEqual([]);
  });

  it('does not let a word during learning raise the noise floor', () => {
    const { detector, events } = run([
      [300, 0.004],
      [300, 0.1],
      [400, 0.004],
      [200, 0.004],
      [200, 0.05],
    ]);
    expect(detector.getNoiseFloor()).toBeLessThan(0.006);
    expect(events[0]).toEqual({ kind: 'onset', t: 1200 });
  });
});
