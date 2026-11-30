// Reads the microphone's sound level in small frames and runs the onset
// detector on it (web only, `&vad=1`). Started with the session, stopped when
// it ends. Readings are timed with performance.now(), the record's clock.

import { createOnsetDetector, OnsetEvent } from './timing/onsetDetector';
import { logVoiceDebug } from './voiceDebugLog';

const FRAME_MS = 10;

type AudioContextClass = typeof AudioContext;

export function startAudioLevelMonitor(
  stream: MediaStream,
  onEvent: (event: OnsetEvent) => void
): () => void {
  const Context: AudioContextClass | undefined =
    globalThis.AudioContext ??
    (globalThis as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext;
  if (!Context) {
    logVoiceDebug('vad', 'no AudioContext');
    return () => undefined;
  }
  const context = new Context();
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);
  const buffer = new Float32Array(analyser.fftSize);
  const detector = createOnsetDetector();
  context.resume().catch(() => undefined);

  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(buffer);
    let sum = 0;
    for (let i = 0; i < buffer.length; i += 1) {
      sum += buffer[i] * buffer[i];
    }
    const level = Math.sqrt(sum / buffer.length);
    const event = detector.feed(level, globalThis.performance.now());
    if (event) {
      onEvent(event);
    }
  }, FRAME_MS);
  logVoiceDebug('vad', 'started');

  return () => {
    clearInterval(timer);
    source.disconnect();
    context.close().catch(() => undefined);
    logVoiceDebug('vad', `stopped noiseFloor=${detector.getNoiseFloor()?.toFixed(4) ?? '?'}`);
  };
}
