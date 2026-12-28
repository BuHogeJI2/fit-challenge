export function enableAudio() {
  try {
    const audio = new AudioContext();
    void audio.resume().catch(() => undefined);
    return audio;
  } catch {
    return null;
  }
}

export function signal(audio: AudioContext | null, phase: string, vibrate: boolean) {
  if (vibrate && navigator.vibrate) {
    try {
      navigator.vibrate(phase === "Warning" ? 70 : 180);
    } catch {
      /* The visual countdown is independent of vibration. */
    }
  }
  if (!audio || audio.state !== "running") return;
  try {
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    const start = audio.currentTime;
    oscillator.frequency.value = phase === "Warning" ? 640 : phase === "Work" ? 980 : 430;
    envelope.gain.setValueAtTime(0.001, start);
    envelope.gain.linearRampToValueAtTime(0.15, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + 0.27);
    oscillator.connect(envelope).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.29);
  } catch {
    return;
  }
}
