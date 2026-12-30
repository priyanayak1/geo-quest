import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { makeBlurb, parseRss, selectStories, tagPlaces } from '../js/lib/newsTagger.js';
import { runFetch } from '../scripts/fetch_news.mjs';

const SAMPLE_XML = fs.readFileSync(path.resolve('tests/fixtures/feeds/sample.xml'), 'utf8');

describe('newsTagger & fetch_news', () => {
  it('parses RSS items and sanitizes/truncates blurbs to <= 200 chars', () => {
    const items = parseRss(SAMPLE_XML);
    expect(items.length).toBe(8);
    expect(makeBlurb('<p>Hello <b>world</b> &amp; friends</p>')).toBe('Hello world & friends');
    const long = 'word '.repeat(60);
    const b = makeBlurb(long, 200);
    expect(b.length).toBeLessThanOrEqual(200);
    expect(b.endsWith('…')).toBe(true);
  });

  it('disambiguates Georgia, Chad, Jordan, Turkey, Guinea, and Niger/Nigeria', () => {
    expect(tagPlaces('Flooding hits Atlanta, Georgia after heavy storms', 'Atlanta and Savannah')).toEqual([]);
    expect(tagPlaces('Tbilisi protests continue in Georgia over election law')).toContain('GEO');
    expect(tagPlaces('Chad Miller won the race')).toEqual([]);
    expect(tagPlaces('Summit opens in Chad', 'Leaders met in N\'Djamena')).toContain('TCD');
    expect(tagPlaces('Thanksgiving turkey prices drop')).toEqual([]);
    expect(tagPlaces('Michael Jordan auctions sneakers')).toEqual([]);
    expect(tagPlaces('Papua New Guinea signs Pacific pact with Japan')).toEqual(['PNG', 'JPN']);
    const nn = tagPlaces('Niger and Nigeria agree on border trade corridor');
    expect(nn).toContain('NER');
    expect(nn).toContain('NGA');
  });

  it('enforces per-outlet cap and total story cap', () => {
    const items = Array.from({ length: 10 }, (_, i) => ({
      title: `France story ${i}`,
      link: `https://example.com/${i}`,
      pubDate: new Date(Date.now() - i * 1000).toUTCString(),
      description: 'Paris update',
      outlet: i < 6 ? 'BBC World' : 'DW',
    }));
    const picked = selectStories(items, { total: 15, maxPerOutlet: 4 });
    expect(picked.filter((s) => s.outlet === 'BBC World').length).toBe(4);
    expect(picked.filter((s) => s.outlet === 'DW').length).toBe(4);
  });

  it('tolerates feed failures and returns null when all feeds fail', async () => {
    const feeds = [
      { outlet: 'Good', url: 'https://good.test/rss' },
      { outlet: 'Bad', url: 'https://bad.test/rss' },
    ];
    const partial = await runFetch(feeds, async (f) => {
      if (f.outlet === 'Bad') throw new Error('timeout');
      return parseRss(SAMPLE_XML).map((it) => ({ ...it, outlet: f.outlet }));
    });
    expect(partial.stories.length).toBeGreaterThan(0);

    const allFailed = await runFetch(feeds, async () => { throw new Error('offline'); });
    expect(allFailed).toBeNull();
  });
});
