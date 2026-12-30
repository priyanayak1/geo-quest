/**
 * Fetch world news RSS feeds, tag mentioned countries, and write public/data/news.json.
 * Tolerates individual feed failures; if all fail, keeps existing news.json and exits 0.
 *
 * Usage: node scripts/fetch_news.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRss, selectStories } from '../js/lib/newsTagger.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_PATH = path.join(ROOT, 'public/data/news.json');

export const FEEDS = [
  { outlet: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { outlet: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml' },
  { outlet: 'NPR World', url: 'https://feeds.npr.org/1004/rss.xml' },
  { outlet: 'The Guardian', url: 'https://www.theguardian.com/world/rss' },
  { outlet: 'DW', url: 'https://rss.dw.com/xml/rss-en-world' },
];

async function fetchFeed(feed) {
  const res = await fetch(feed.url, {
    headers: { 'User-Agent': 'GeoQuest/1.0 (geography learning app)' },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`${feed.outlet}: HTTP ${res.status}`);
  const xml = await res.text();
  return parseRss(xml).map((it) => ({ ...it, outlet: feed.outlet }));
}

export async function runFetch(feeds = FEEDS, fetcher = fetchFeed) {
  const results = await Promise.allSettled(feeds.map((f) => fetcher(f)));
  const items = [];
  let okCount = 0;
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') {
      okCount++;
      items.push(...r.value);
    } else {
      console.warn(`Feed failed (${feeds[i].outlet}):`, r.reason?.message ?? r.reason);
    }
  });
  if (okCount === 0 || items.length === 0) return null;
  const stories = selectStories(items, { total: 15, maxPerOutlet: 4 });
  return { generatedAt: new Date().toISOString(), stories };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runFetch()
    .then(async (payload) => {
      if (!payload || payload.stories.length === 0) {
        console.warn('No feeds succeeded; keeping existing news.json');
        return;
      }
      await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
      await fs.writeFile(OUT_PATH, JSON.stringify(payload, null, 2) + '\n');
      console.log(`Wrote ${payload.stories.length} stories to ${OUT_PATH}`);
    })
    .catch((err) => {
      console.warn('fetch_news failed softly:', err.message);
    });
}
