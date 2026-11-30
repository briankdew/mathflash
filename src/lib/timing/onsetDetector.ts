// Speech onset from the microphone's sound level (docs/timing-core-design.md,
// section 7; finishing plan, Phase 6). Pure: it is fed one level reading per
// small audio frame and says when sound clearly rises above the room's noise.
// Logged beside the recognizer's speechstart (`&vad=1`) so we can measure, per
// device, whether it is earlier and steadier before using it for timing.

export interface OnsetDetectorOptions {
  /** Time spent learning the room's noise level before detecting. */
  learnMs: number;
  /** Level must stay above the threshold this long to count as speech. */
  minSpeechMs: number;
  /** Level must stay below it this long to count as the end of speech. */
  minSilenceMs: number;
  /** Threshold = max(noise x ratio, noise + margin). Levels are RMS, 0-1. */
  ratio: number;
  margin: number;
}

export const DEFAULT_ONSET_OPTIONS: OnsetDetectorOptions = {
  learnMs: 1000,
  minSpeechMs: 60,
  minSilenceMs: 250,
  ratio: 3,
  margin: 0.01,
};

export interface OnsetEvent {
  kind: 'onset' | 'offset';
  /** When the level first crossed the threshold (onset) or fell below it (offset). */
  t: number;
  level: number;
  noiseFloor: number;
}

export function createOnsetDetector(options: OnsetDetectorOptions = DEFAULT_ONSET_OPTIONS) {
  let startT: number | null = null;
  let learned: number[] = [];
  let noiseFloor: number | null = null;
  let inSpeech = false;
  let candidateT: number | null = null;
  let candidatePeak = 0;

  const threshold = () =>
    Math.max((noiseFloor ?? 0) * options.ratio, (noiseFloor ?? 0) + options.margin);

  return {
    getNoiseFloor: () => noiseFloor,

    /** One frame's RMS level at time `t` (ms). Returns an event when one happens. */
    feed(level: number, t: number): OnsetEvent | null {
      if (startT === null) startT = t;
      if (noiseFloor === null) {
        learned.push(level);
        if (t - startT >= options.learnMs) {
          const sorted = [...learned].sort((x, y) => x - y);
          // The quieter half: a word said during learning must not raise the floor.
          noiseFloor = sorted[Math.floor(sorted.length / 4)] ?? 0;
          learned = [];
        }
        return null;
      }

      const above = level > threshold();
      if (!inSpeech) {
        if (!above) {
          candidateT = null;
          candidatePeak = 0;
          // Slowly follow the room when it is quiet.
          noiseFloor = noiseFloor * 0.995 + level * 0.005;
          return null;
        }
        if (candidateT === null) candidateT = t;
        candidatePeak = Math.max(candidatePeak, level);
        if (t - candidateT >= options.minSpeechMs) {
          inSpeech = true;
          const event: OnsetEvent = { kind: 'onset', t: candidateT, level: candidatePeak, noiseFloor };
          candidateT = null;
          return event;
        }
        return null;
      }

      if (above) {
        candidateT = null;
        return null;
      }
      if (candidateT === null) candidateT = t;
      if (t - candidateT >= options.minSilenceMs) {
        inSpeech = false;
        const event: OnsetEvent = { kind: 'offset', t: candidateT, level, noiseFloor };
        candidateT = null;
        candidatePeak = 0;
        return event;
      }
      return null;
    },
  };
}
