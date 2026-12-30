import countriesRaw from '../data/countries.json' with { type: 'json' };

const DEMONYMS = {
  USA: ['US', 'U.S.', 'American', 'Americans'],
  GBR: ['UK', 'U.K.', 'British', 'Britons'],
  FRA: ['French'],
  DEU: ['German', 'Germans'],
  JPN: ['Japanese'],
  CHN: ['Chinese'],
  RUS: ['Russian', 'Russians'],
  UKR: ['Ukrainian', 'Ukrainians'],
  ISR: ['Israeli', 'Israelis'],
  PSE: ['Palestinian', 'Palestinians', 'Gaza', 'West Bank'],
  IRN: ['Iranian', 'Iranians'],
  TUR: ['Turkish', 'Türkiye'],
  IND: ['Indian', 'Indians'],
  BRA: ['Brazilian', 'Brazilians'],
  MEX: ['Mexican', 'Mexicans'],
  CAN: ['Canadian', 'Canadians'],
  AUS: ['Australian', 'Australians'],
  KOR: ['South Korean'],
  PRK: ['North Korean'],
  POL: ['Polish'],
  ESP: ['Spanish'],
  ITA: ['Italian', 'Italiana'],
  EGY: ['Egyptian', 'Egyptians'],
  SYR: ['Syrian', 'Syrians'],
  SDN: ['Sudanese'],
  SSD: ['South Sudanese'],
  NGA: ['Nigerian', 'Nigerians'],
  NER: ['Nigerien', 'Nigeriens'],
  KEN: ['Kenyan', 'Kenyans'],
  ZAF: ['South African'],
  SAU: ['Saudi', 'Saudi Arabian'],
  ARE: ['Emirati'],
  PAK: ['Pakistani'],
  AFG: ['Afghan'],
  IRQ: ['Iraqi'],
  LBN: ['Lebanese'],
  YEM: ['Yemeni'],
  ETH: ['Ethiopian'],
  SOM: ['Somali'],
  TWN: ['Taiwanese'],
  VNM: ['Vietnamese'],
  THA: ['Thai'],
  IDN: ['Indonesian'],
  PHL: ['Filipino', 'Philippine'],
  ARG: ['Argentine', 'Argentinian'],
  COL: ['Colombian'],
  VEN: ['Venezuelan'],
  PER: ['Peruvian'],
  CHL: ['Chilean'],
  CUB: ['Cuban'],
  GRC: ['Greek'],
  SWE: ['Swedish'],
  NOR: ['Norwegian'],
  DNK: ['Danish'],
  FIN: ['Finnish'],
  NLD: ['Dutch'],
  BEL: ['Belgian'],
  CHE: ['Swiss'],
  AUT: ['Austrian'],
  PRT: ['Portuguese'],
  IRL: ['Irish'],
  NZL: ['New Zealander'],
  SGP: ['Singaporean'],
  MYS: ['Malaysian'],
  BGD: ['Bangladeshi'],
  LKA: ['Sri Lankan'],
  MMR: ['Myanmar', 'Burmese'],
};

const AMBIGUOUS_CAPITALS = new Set(['Male', 'San', 'La', 'Victoria', 'George Town', 'Orange']);

function escRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function decodeEntities(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

export function stripHtml(s) {
  return decodeEntities(String(s ?? ''))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function makeBlurb(raw, maxLen = 200) {
  const clean = stripHtml(raw);
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export function parseRss(xml) {
  const items = [];
  const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = itemRe.exec(xml))) {
    const block = m[1];
    const tag = (name) => {
      const r = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i').exec(block);
      return r ? decodeEntities(r[1]).trim() : '';
    };
    const title = stripHtml(tag('title'));
    const link = tag('link').replace(/<[^>]+>/g, '').trim();
    const pubDate = tag('pubDate') || tag('dc:date');
    const description = tag('description') || tag('media:description') || '';
    if (title && link) items.push({ title, link, pubDate, description });
  }
  return items;
}

// Multi-word / prefix patterns checked BEFORE bare names to avoid substring collisions.
const COMPOUND_RULES = [
  { id: 'PNG', re: /\bPapua New Guinea\b/i },
  { id: 'GNQ', re: /\bEquatorial Guinea\b/i },
  { id: 'GNB', re: /\bGuinea-Bissau\b/i },
  { id: 'COD', re: /\b(?:Democratic Republic of (?:the )?Congo|DR Congo|DRC|Congo-Kinshasa)\b/i },
  { id: 'COG', re: /\b(?:Republic of (?:the )?Congo|Congo-Brazzaville)\b/i },
  { id: 'SSD', re: /\b(?:South Sudan|South Sudanese|Juba)\b/i },
  { id: 'PRK', re: /\b(?:North Korea|North Korean|DPRK|Pyongyang)\b/i },
  { id: 'KOR', re: /\b(?:South Korea|South Korean|Seoul)\b/i },
];

const COUNTRY_TERMS = countriesRaw.map((c) => {
  const terms = new Set([c.name, ...(c.aliases ?? []), ...(DEMONYMS[c.id] ?? [])]);
  for (const cap of c.capitals ?? []) {
    if (cap.length >= 4 && !AMBIGUOUS_CAPITALS.has(cap)) terms.add(cap);
  }
  // Remove overly short 2-letter acronyms except US/UK handled explicitly
  const list = [...terms].filter((t) => t.length >= 3 || t === 'US' || t === 'UK');
  const caseSensitive = new Set(['US', 'UK', 'Turkey', 'Georgia', 'Chad', 'Jordan']);
  const sensitive = list.filter((t) => caseSensitive.has(t));
  const insensitive = list.filter((t) => !caseSensitive.has(t) && !['Guinea', 'Congo', 'Sudan', 'Korea'].includes(t));
  return {
    id: c.id,
    reInsensitive: insensitive.length ? new RegExp(`\\b(?:${insensitive.map(escRe).join('|')})\\b`, 'i') : null,
    reSensitive: sensitive.length ? new RegExp(`\\b(?:${sensitive.map(escRe).join('|')})\\b`) : null,
  };
});

function disambiguate(id, text) {
  if (id === 'GEO') {
    if (/\b(?:Atlanta|Savannah|Athens,\s*Ga|Georgia Tech|U\.S\. state|US state|state of Georgia|Governor Kemp)\b/i.test(text)) return false;
  }
  if (id === 'TCD') {
    // Reject person names like "Chad Smith" unless African/country context is present
    if (/\bChad\s+[A-Z][a-z]+\b/.test(text) && !/\b(?:N'Djamena|Sahel|Africa|Sudan|Cameroon|Niger|Libya|in Chad|Chad's)\b/i.test(text)) return false;
  }
  if (id === 'JOR') {
    if (/\b(?:Michael Jordan|Jim Jordan|Jordan [A-Z][a-z]+)\b/.test(text) && !/\b(?:Amman|Jordanian|King Abdullah|in Jordan|Jordan's)\b/i.test(text)) return false;
  }
  return true;
}

/**
 * Tag ISO-3 country codes mentioned in headline + blurb, ordered by relevance (headline first).
 */
export function tagPlaces(title, blurb = '') {
  const full = `${title} ${blurb}`.trim();
  const scores = new Map();
  const add = (id, pts) => {
    if (!disambiguate(id, full)) return;
    scores.set(id, (scores.get(id) ?? 0) + pts);
  };

  let maskedTitle = title;
  let maskedBlurb = blurb;
  for (const rule of COMPOUND_RULES) {
    if (rule.re.test(maskedTitle)) {
      add(rule.id, 3);
      maskedTitle = maskedTitle.replace(new RegExp(rule.re.source, 'gi'), ' ');
    }
    if (rule.re.test(maskedBlurb)) {
      add(rule.id, 1);
      maskedBlurb = maskedBlurb.replace(new RegExp(rule.re.source, 'gi'), ' ');
    }
  }

  for (const entry of COUNTRY_TERMS) {
    if (entry.reInsensitive?.test(maskedTitle) || entry.reSensitive?.test(maskedTitle)) add(entry.id, 3);
    if (entry.reInsensitive?.test(maskedBlurb) || entry.reSensitive?.test(maskedBlurb)) add(entry.id, 1);
  }

  // Handle bare Guinea / Congo / Sudan only if compound rules didn't consume them
  if (/\bGuinea\b/i.test(maskedTitle)) add('GIN', 3);
  else if (/\bGuinea\b/i.test(maskedBlurb)) add('GIN', 1);
  if (/\bCongo\b/i.test(maskedTitle)) add('COG', 3);
  else if (/\bCongo\b/i.test(maskedBlurb)) add('COG', 1);
  if (/\bSudan\b/i.test(maskedTitle)) add('SDN', 3);
  else if (/\bSudan\b/i.test(maskedBlurb)) add('SDN', 1);

  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
}

/**
 * Filter to geographically tagged stories, sort newest first, cap per outlet and total.
 */
export function selectStories(rawItems, { total = 15, maxPerOutlet = 4 } = {}) {
  const tagged = [];
  for (const it of rawItems) {
    const blurb = makeBlurb(it.description ?? it.blurb ?? '', 200);
    const countries = tagPlaces(it.title, blurb);
    if (!countries.length) continue;
    const ts = it.pubDate ? Date.parse(it.pubDate) : 0;
    tagged.push({
      headline: it.title,
      outlet: it.outlet,
      publishedAt: Number.isFinite(ts) && ts > 0 ? new Date(ts).toISOString() : new Date().toISOString(),
      blurb,
      link: it.link,
      countries: countries.slice(0, 4),
    });
  }

  tagged.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

  const picked = [];
  const counts = {};
  const seenTitles = new Set();
  for (const s of tagged) {
    const normTitle = s.headline.toLowerCase().slice(0, 48);
    if (seenTitles.has(normTitle)) continue;
    if ((counts[s.outlet] ?? 0) >= maxPerOutlet) continue;
    seenTitles.add(normTitle);
    counts[s.outlet] = (counts[s.outlet] ?? 0) + 1;
    picked.push(s);
    if (picked.length >= total) break;
  }
  return picked;
}
