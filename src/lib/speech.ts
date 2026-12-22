/**
 * Lightweight browser speech-synthesis helper for pronouncing
 * country names, capitals, states, and rivers.
 * Uses the built-in Web Speech API (works offline, no server needed).
 */

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

let cachedVoice: SpeechSynthesisVoice | null = null;

function pickVoice(): SpeechSynthesisVoice | null {
  if (!canSpeak()) return null;
  if (cachedVoice) return cachedVoice;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (!en.length) return null;
  // Prefer clear, natural-sounding English voices when available
  const preferred =
    en.find((v) => /google us english|samantha|daniel|aria|jenny|natural/i.test(v.name)) ??
    en.find((v) => v.lang === 'en-US' && v.default) ??
    en.find((v) => v.lang === 'en-US') ??
    en.find((v) => v.default) ??
    en[0];
  cachedVoice = preferred ?? null;
  return cachedVoice;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoice = null;
    pickVoice();
  };
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}

export function speak(text: string, onEnd?: () => void): boolean {
  const clean = text.trim();
  if (!clean || !canSpeak()) {
    onEnd?.();
    return false;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  const voice = pickVoice();
  if (voice) u.voice = voice;
  u.lang = voice?.lang || 'en-US';
  u.rate = 0.92; // slightly slower so unfamiliar place names are clearer
  u.pitch = 1;
  if (onEnd) {
    u.onend = onEnd;
    u.onerror = onEnd;
  }
  synth.speak(u);
  return true;
}
