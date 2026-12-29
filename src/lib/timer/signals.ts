import type { TCue } from "./rounds";

type TPartial = readonly [frequency: number, peak: number, decay: number];

// Inharmonic overtones die away faster than the body of the bell.
const bell: TPartial[] = [
  [825, 0.32, 1.65],
  [832, 0.085, 1.32],
  [1390, 0.21, 1.1],
  [2165, 0.15, 0.72],
  [3120, 0.105, 0.36],
  [4590, 0.06, 0.09],
];
const clapper: TPartial[] = [
  [540, 0.32, 0.13],
  [1210, 0.33, 0.11],
  [2460, 0.22, 0.075],
  [3870, 0.12, 0.04],
];

export function playCue(audio: BaseAudioContext, tone: TCue) {
  const output = audio.createGain();
  const start = audio.currentTime;
  const warning = tone === "Warning";
  const strikes = tone === "Work" ? [0] : [0, warning ? 0.19 : 0.38];

  for (const delay of strikes) {
    const at = start + delay;
    for (const [frequency, peak, decay] of warning ? clapper : bell) {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(peak, at + 0.002);
      envelope.gain.exponentialRampToValueAtTime(peak * 0.32, at + decay * 0.3);
      envelope.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      oscillator.connect(envelope).connect(output);
      oscillator.start(at);
      oscillator.stop(at + decay);
    }
  }

  output.connect(audio.destination);
  return () => output.disconnect();
}

export function createTimerSignals(onUnavailable: (value: boolean) => void) {
  let audio: AudioContext | null = null;
  let silence: (() => void) | undefined;

  function stop() {
    silence?.();
    silence = undefined;
  }

  function enable() {
    try {
      audio ??= new AudioContext();
      onUnavailable(false);
      if (audio.state !== "running") void audio.resume().catch(() => onUnavailable(true));
    } catch {
      onUnavailable(true);
    }
  }

  function signal(tone: TCue, sound: boolean, vibrate: boolean) {
    stop();
    if (vibrate && navigator.vibrate) {
      try {
        navigator.vibrate(tone === "Warning" ? 70 : 180);
      } catch {
        /* Vibration can be denied independently of audio. */
      }
    }
    if (!sound || !audio) return;
    try {
      // The first strike can be scheduled while the start gesture unlocks audio.
      silence = playCue(audio, tone);
    } catch {
      onUnavailable(true);
    }
  }

  function close() {
    stop();
    void audio?.close().catch(() => undefined);
    audio = null;
  }

  return { enable, signal, stop, close };
}
