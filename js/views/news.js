import '../../css/views/news.css';
import { h, mount } from '../lib/dom.js';
import { COUNTRY_BY_ID } from '../data/countries.js';
import { FUN_FACTS } from '../data/funFacts.js';
import { capitalQuestion, flagQuestion } from '../engine/quizBuilder.js';
import { runQuiz } from '../components/quizRunner.js';
import { createGeoMap } from '../components/geoMap.js';
import { langForCountry } from '../lib/speech.js';
import { flag, pageHead, speakButton } from '../components/ui.js';

const BASE = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';

function relativeTime(iso) {
  const diff = Math.max(0, Date.now() - Date.parse(iso));
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function render(root) {
  let cancelled = false;
  let map = null;
  let quizCleanup = null;

  function stopAll() {
    map?.destroy();
    map = null;
    quizCleanup?.();
    quizCleanup = null;
  }

  async function loadAndRender() {
    stopAll();
    mount(root, h('div', { class: 'card' }, 'Loading today’s world news… 📰'));

    let data;
    try {
      const res = await fetch(`${BASE}data/news.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
    } catch {
      if (cancelled) return;
      mount(root, h('div', { class: 'fade-in' },
        pageHead({ emoji: '📰', color: 'var(--coral-soft, var(--sun-soft))', title: 'Daily News Geography', sub: 'World headlines mapped to the countries in the news.' }),
        h('div', { class: 'card stack' },
          h('strong', null, 'Could not load today’s news feed right now.'),
          h('p', { class: 'muted' }, 'Check your connection and try again, or jump into a map or capitals quiz.'),
          h('div', { class: 'row' },
            h('button', { type: 'button', class: 'btn coral', onclick: loadAndRender }, 'Try again'),
            h('a', { class: 'btn ghost', href: '#/capitals' }, 'Capitals quiz')))));
      return;
    }
    if (cancelled) return;

    const stories = data.stories ?? [];
    const allTagged = Array.from(new Set(stories.flatMap((s) => s.countries))).filter((id) => COUNTRY_BY_ID.has(id));
    let selectedId = allTagged[0] ?? null;

    const placeCard = h('div', { class: 'card news-place-card' });
    const listEl = h('div', { class: 'news-list' });

    function marksFor(sel) {
      const m = {};
      for (const id of allTagged) m[id] = 'hl';
      if (sel) m[sel] = 'ok';
      return m;
    }

    function renderPlace(id) {
      const c = id ? COUNTRY_BY_ID.get(id) : null;
      if (!c) {
        placeCard.replaceChildren(h('p', { class: 'muted' }, 'Tap any highlighted country on the map or on a story card to explore it.'));
        return;
      }
      const fact = FUN_FACTS[c.id];
      placeCard.replaceChildren(
        h('div', { class: 'news-place-head' },
          flag(c.iso2, true),
          h('div', { class: 'grow' },
            h('h3', null, c.name),
            h('div', { class: 'tiny' }, `${c.continent} · Capital: ${c.capitals.join(' / ') || '—'}`)),
          speakButton(c.name, { lang: langForCountry(c, 'country') })),
        fact ? h('p', { class: 'muted', style: { margin: 0 } }, fact) : null,
        h('div', { class: 'row' },
          h('a', { class: 'btn coral', href: '#/capitals' }, 'Practice this country →'),
          h('a', { class: 'btn ghost', href: '#/explorer' }, 'Open in Explorer')));
    }

    function renderStories() {
      if (!stories.length) {
        listEl.replaceChildren(h('div', { class: 'card' }, 'No tagged world stories available yet.'));
        return;
      }
      listEl.replaceChildren(...stories.map((s) =>
        h('article', { class: 'card news-card' },
          h('div', { class: 'news-meta' },
            h('span', { class: 'news-outlet' }, s.outlet),
            h('span', { class: 'tiny' }, relativeTime(s.publishedAt))),
          h('h3', { class: 'news-headline' }, s.headline),
          s.blurb ? h('p', { class: 'news-blurb' }, s.blurb) : null,
          h('div', { class: 'news-foot' },
            h('div', { class: 'news-tags' }, s.countries.map((id) => {
              const c = COUNTRY_BY_ID.get(id);
              return h('button', {
                type: 'button',
                class: `news-tag ${id === selectedId ? 'active' : ''}`,
                onclick: () => selectCountry(id),
              }, c ? c.name : id);
            })),
            h('a', {
              class: 'news-read',
              href: s.link,
              target: '_blank',
              rel: 'noopener noreferrer',
            }, `Read at ${s.outlet} ↗`)))));
    }

    function selectCountry(id) {
      if (!COUNTRY_BY_ID.has(id)) return;
      selectedId = id;
      map?.update({ marks: marksFor(id), focusId: id });
      renderPlace(id);
      renderStories();
    }

    function startNewsQuiz() {
      const pool = allTagged.map((id) => COUNTRY_BY_ID.get(id)).filter(Boolean).slice(0, 5);
      if (!pool.length) return;
      stopAll();
      const questions = pool.map((c, i) => (
        i % 2 === 0
          ? capitalQuestion(c, 'country-to-capital', 'mcq')
          : flagQuestion(c, 'flag-to-country', 'mcq')
      ));
      quizCleanup = runQuiz(root, {
        title: 'Today’s News Quiz',
        quizKey: 'news:daily',
        questions,
        onExit: loadAndRender,
        onRestart: startNewsQuiz,
      });
    }

    map = createGeoMap({
      map: 'world',
      marks: marksFor(selectedId),
      onPick: (id) => { if (COUNTRY_BY_ID.has(id)) selectCountry(id); },
      label: 'World news map',
    });

    const updatedText = data.generatedAt
      ? `Last updated ${new Date(data.generatedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`
      : '';

    mount(root, h('div', { class: 'fade-in' },
      pageHead({
        emoji: '📰',
        color: 'var(--coral-soft, var(--sun-soft))',
        title: 'Daily News Geography',
        sub: 'Explore where today’s world headlines are happening, then test yourself on the countries in the news.',
      }),
      h('div', { class: 'news-top' },
        h('span', { class: 'tiny' }, `${updatedText} · ${allTagged.length} countries in ${stories.length} stories`),
        allTagged.length
          ? h('button', { type: 'button', class: 'btn coral', onclick: startNewsQuiz }, `Quiz today’s news (${Math.min(5, allTagged.length)} Qs) 🎯`)
          : null),
      h('div', { class: 'news-layout' },
        h('div', null,
          h('div', { class: 'card soft' }, map.el),
          placeCard),
        listEl)));

    renderPlace(selectedId);
    renderStories();
  }

  loadAndRender();
  return () => {
    cancelled = true;
    stopAll();
  };
}
