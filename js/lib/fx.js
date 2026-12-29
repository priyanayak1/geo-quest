import confetti from 'canvas-confetti';
import { store } from '../store/progress.js';
import { buzz } from './dom.js';

let ctx = null;

function tone(freqs, dur = 0.12, type = 'sine', gain = 0.08) {
  if (!store.state.settings.sound) return;
  try {
    ctx ??= new AudioContext();
    const t0 = ctx.currentTime;
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = f;
      const start = t0 + i * dur * 0.8;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(gain, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(g).connect(ctx.destination);
      o.start(start);
      o.stop(start + dur + 0.02);
    });
  } catch {
    /* audio not available */
  }
}

/** Sound effects (+ a light haptic buzz on phones). */
export const sfx = {
  correct: () => (tone([660, 880], 0.12, 'triangle'), buzz(15)),
  close: () => (tone([520, 660], 0.12, 'triangle'), buzz(15)),
  wrong: () => (tone([220, 165], 0.16, 'sawtooth', 0.04), buzz([30, 40, 30])),
  tick: () => tone([880], 0.04, 'square', 0.02),
  big: () => (tone([523, 659, 784, 1047], 0.13, 'triangle'), buzz([20, 30, 20, 30, 60])),
};

export function celebrate(power = 1) {
  const colors = ['#0ea5e9', '#f59e0b', '#ef4444', '#10b981', '#8b5cf6'];
  confetti({ particleCount: Math.round(90 * power), spread: 75, origin: { y: 0.65 }, colors, disableForReducedMotion: true });
}
