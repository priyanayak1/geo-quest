import type { Country } from '../data/countries';
import type { RegionKey } from '../data/subdivisions';

/**
 * Lightweight browser speech-synthesis helper for pronouncing
 * country names, capitals, states, and rivers — with regional accents
 * where supported by the user's browser/OS voices.
 */

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

const normLang = (l: string) => l.replace('_', '-').toLowerCase();
const baseLang = (l: string) => normLang(l).split('-')[0];

const PREFERRED_VOICE_RE = /google|samantha|paulina|monica|jorge|thomas|amelie|anna|alice|luciana|daniel|rishi|veena|lekha|karen|moira|aria|jenny|natural|enhanced|premium/i;

const voiceCache = new Map<string, SpeechSynthesisVoice | null>();

function bestFrom(list: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!list.length) return null;
  return (
    list.find((v) => PREFERRED_VOICE_RE.test(v.name)) ??
    list.find((v) => v.default) ??
    list[0]
  );
}

export function pickVoice(lang = 'en-US'): SpeechSynthesisVoice | null {
  if (!canSpeak()) return null;
  const key = normLang(lang);
  if (voiceCache.has(key)) return voiceCache.get(key)!;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  // 1. Exact locale match (e.g. es-MX, en-IN, fr-CA)
  const exact = voices.filter((v) => normLang(v.lang) === key);
  let chosen = bestFrom(exact);

  // 2. Same primary language (e.g. es-ES when es-MX isn't installed)
  if (!chosen) {
    const base = baseLang(key);
    const sameLang = voices.filter((v) => baseLang(v.lang) === base);
    chosen = bestFrom(sameLang);
  }

  // 3. Fallback to English if the device has no voice for the regional language
  if (!chosen && baseLang(key) !== 'en') {
    const enUS = voices.filter((v) => normLang(v.lang) === 'en-us');
    const enAny = voices.filter((v) => baseLang(v.lang) === 'en');
    chosen = bestFrom(enUS) ?? bestFrom(enAny);
  }

  voiceCache.set(key, chosen ?? null);
  return chosen ?? null;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    voiceCache.clear();
  };
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}

export interface SpeakOptions {
  lang?: string;
  onEnd?: () => void;
}

export function speak(text: string, opts?: SpeakOptions | (() => void)): boolean {
  const clean = text.trim();
  const { lang = 'en-US', onEnd } = typeof opts === 'function' ? { onEnd: opts } : (opts ?? {});
  if (!clean || !canSpeak()) {
    onEnd?.();
    return false;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  const voice = pickVoice(lang);
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang;
  } else {
    u.lang = lang;
  }
  u.rate = 0.92; // slightly slower so unfamiliar place names are clearer
  u.pitch = 1;
  if (onEnd) {
    u.onend = onEnd;
    u.onerror = onEnd;
  }
  synth.speak(u);
  return true;
}

// ---------- Regional accent mapping ----------

const ENGLISH_ACCENTS: Record<string, string> = {
  USA: 'en-US',
  GBR: 'en-GB',
  IRL: 'en-IE',
  AUS: 'en-AU',
  NZL: 'en-NZ',
  CAN: 'en-CA',
  IND: 'en-IN',
  ZAF: 'en-ZA',
};

/** Spanish-speaking countries whose English country name matches Spanish pronunciation well. */
const SPANISH_NAME_OK = new Set([
  'MEX', 'GTM', 'HND', 'SLV', 'NIC', 'CRI', 'PAN', 'CUB',
  'COL', 'VEN', 'ECU', 'PER', 'BOL', 'PRY', 'URY', 'ARG', 'CHL',
]);

/** BCP-47 locale for a country's cities/capitals (local accent for Latin-script languages) or its country name. */
export function langForCountry(c: Pick<Country, 'id' | 'languages'>, kind: 'country' | 'city' = 'city'): string {
  if (ENGLISH_ACCENTS[c.id]) return ENGLISH_ACCENTS[c.id];
  const langs = c.languages ?? [];

  if (kind === 'country') {
    if (SPANISH_NAME_OK.has(c.id)) return 'es-MX';
    return 'en-US';
  }

  // Cities & capitals: use the local language for Latin-script languages where spellings match local pronunciation
  if (langs.includes('Spanish')) return c.id === 'ESP' ? 'es-ES' : 'es-MX';
  if (langs.includes('Portuguese')) return c.id === 'BRA' ? 'pt-BR' : 'pt-PT';
  if (langs.includes('French')) return 'fr-FR';
  if (langs.includes('Italian')) return 'it-IT';
  if (langs.includes('German')) return 'de-DE';
  if (langs.includes('Dutch')) return 'nl-NL';
  if (langs.includes('Polish')) return 'pl-PL';
  if (langs.includes('Swedish')) return 'sv-SE';
  if (langs.includes('Norwegian') || langs.includes('Norwegian Bokmål')) return 'nb-NO';
  if (langs.includes('Danish')) return 'da-DK';
  if (langs.includes('Finnish')) return 'fi-FI';
  if (langs.includes('Czech')) return 'cs-CZ';
  if (langs.includes('Hungarian')) return 'hu-HU';
  if (langs.includes('Romanian')) return 'ro-RO';
  if (langs.includes('Turkish')) return 'tr-TR';
  if (langs.includes('Indonesian') || langs.includes('Malay')) return 'id-ID';
  return 'en-US';
}

/** BCP-47 locale for a state/province/UT and its cities. */
export function langForSubdivision(region: RegionKey, subdivisionId?: string): string {
  switch (region) {
    case 'mx': return 'es-MX';
    case 'in': return 'en-IN';
    case 'ca': return subdivisionId === 'CA-QC' ? 'fr-CA' : 'en-CA';
    case 'us': return 'en-US';
  }
}

const LANG_LABELS: Record<string, string> = {
  'es-mx': 'Mexican Spanish',
  'es-es': 'Spanish',
  'en-in': 'Indian English',
  'en-gb': 'British English',
  'en-au': 'Australian English',
  'en-nz': 'New Zealand English',
  'en-ie': 'Irish English',
  'en-ca': 'Canadian English',
  'en-za': 'South African English',
  'fr-ca': 'Canadian French',
  'fr-fr': 'French',
  'pt-br': 'Brazilian Portuguese',
  'pt-pt': 'Portuguese',
  'it-it': 'Italian',
  'de-de': 'German',
  'nl-nl': 'Dutch',
  'pl-pl': 'Polish',
  'sv-se': 'Swedish',
  'nb-no': 'Norwegian',
  'da-dk': 'Danish',
  'fi-fi': 'Finnish',
  'cs-cz': 'Czech',
  'hu-hu': 'Hungarian',
  'ro-ro': 'Romanian',
  'tr-TR': 'Turkish',
  'tr-tr': 'Turkish',
  'id-id': 'Indonesian',
};

export function langLabel(lang?: string): string | null {
  if (!lang) return null;
  return LANG_LABELS[normLang(lang)] ?? null;
}
