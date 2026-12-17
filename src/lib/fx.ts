import confetti from 'canvas-confetti';
import { useProgress } from '../store/progressStore';

let ctx: AudioContext | null = null;

function tone(freqs: number[], dur = 0.12, type: OscillatorType = 'sine', gain = 0.08) {
  if (!useProgress.getState().settings.sound) return;
  try {
    ctx ??= new AudioContext();
    const t0 = ctx.currentTime;
    freqs.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = type;
      o.frequency.value = f;
      const start = t0 + i * dur * 0.8;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(gain, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(g).connect(ctx!.destination);
      o.start(start);
      o.stop(start + dur + 0.02);
    });
  } catch {
    /* audio not available */
  }
}

export const sfx = {
  correct: () => tone([660, 880], 0.12, 'triangle'),
  close: () => tone([520, 660], 0.12, 'triangle'),
  wrong: () => tone([220, 165], 0.16, 'sawtooth', 0.04),
  tick: () => tone([880], 0.04, 'square', 0.02),
  big: () => tone([523, 659, 784, 1047], 0.13, 'triangle'),
};

export function celebrate(power = 1) {
  const colors = ['#0ea5e9', '#f59e0b', '#ef4444', '#10b981', '#8b5cf6'];
  confetti({ particleCount: Math.round(90 * power), spread: 75, origin: { y: 0.65 }, colors, disableForReducedMotion: true });
}
