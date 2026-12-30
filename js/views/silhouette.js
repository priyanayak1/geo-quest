import '../../css/views/silhouette.css';
import { h, mount, focusIfDesktop } from '../lib/dom.js';
import { COUNTRIES, CONTINENTS, CONTINENT_META, acceptedNames } from '../data/countries.js';
import { PACK_OPTIONS, countriesForScope, scopeLabel } from '../data/packs.js';
import { FUN_FACTS } from '../data/funFacts.js';
import { loadGeo } from '../lib/geo.js';
import { matchAnswer, normalize } from '../engine/fuzzy.js';
import { compassDirection, haversineKm, proximityPercent } from '../engine/geoMath.js';
import { createSilhouetteSvg } from '../components/silhouetteCanvas.js';
import { store } from '../store/progress.js';
import { sfx, celebrate } from '../lib/fx.js';
import { langForCountry } from '../lib/speech.js';
import { flag, optionGroup, pageHead, speakButton, startBar } from '../components/ui.js';

const MAX_TRIES = 6;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function matchCountryByText(input) {
  const g = normalize(input);
  if (!g) return null;
  for (const c of COUNTRIES) {
    if (acceptedNames(c).some((a) => normalize(a) === g)) return c;
  }
  const allSpellings = COUNTRIES.flatMap(acceptedNames);
  let best = null;
  let bestDist = Infinity;
  for (const c of COUNTRIES) {
    const acc = acceptedNames(c);
    const res = matchAnswer(input, acc, allSpellings.filter((s) => !acc.includes(s)));
    if (res.status !== 'wrong' && (res.distance ?? 1) < bestDist) {
      bestDist = res.distance ?? 1;
      best = c;
    }
  }
  return best;
}

export default function render(root) {
  let scope = 'World';
  let mode = 'guess'; // 'guess' | 'mcq'
  let size = 10;
  let cancelled = false;

  function showSetup() {
    const pool = countriesForScope(scope);
    const label = scopeLabel(scope);
    const set = (fn) => (v) => (fn(v), showSetup());

    mount(root, h('div', { class: 'fade-in' },
      pageHead({
        emoji: '🕵️',
        color: 'var(--grape-soft, var(--ocean-soft))',
        title: 'Country Silhouettes',
        sub: 'Worldle-style! Identify a country from its outline alone with distance and compass hints.',
      }),
      h('div', { class: 'setup' },
        h('div', { class: 'card' },
          optionGroup({
            id: 'sil-scope',
            title: 'Region',
            value: scope,
            onChange: set((v) => (scope = v)),
            options: [
              { value: 'World', label: '🌍 Whole world' },
              ...CONTINENTS.map((c) => ({ value: c, label: `${CONTINENT_META[c].emoji} ${c}` })),
            ],
          }),
          optionGroup({
            id: 'sil-pack',
            title: 'Themed packs',
            value: scope,
            onChange: set((v) => (scope = v)),
            options: PACK_OPTIONS,
          }),
          optionGroup({
            id: 'sil-mode',
            title: 'Mode',
            value: mode,
            onChange: set((v) => (mode = v)),
            options: [
              { value: 'guess', label: '🧭 Worldle (6 guesses)' },
              { value: 'mcq', label: '🔘 Multiple choice' },
            ],
          }),
          optionGroup({
            id: 'sil-size',
            title: 'Questions',
            value: size,
            onChange: set((v) => (size = v)),
            options: [
              { value: 10, label: '10' },
              { value: 25, label: '25' },
              { value: 0, label: `All (${pool.length})` },
            ],
          }),
          startBar(`Start ${label} 🚀`, () => startGame(pool, label))))));
  }

  async function startGame(pool, label) {
    mount(root, h('div', { class: 'card' }, 'Loading country shapes… 🗺️'));
    const features = await loadGeo('world');
    if (cancelled) return;
    const featById = new Map(features.map((f) => [f.id, f]));
    const usable = pool.filter((c) => featById.has(c.id));
    const queue = shuffle(usable).slice(0, size > 0 ? Math.min(size, usable.length) : usable.length);

    let idx = 0;
    let correctCount = 0;
    const missed = [];

    function renderQuestion() {
      if (idx >= queue.length) {
        renderSummary();
        return;
      }
      const target = queue[idx];
      const svg = createSilhouetteSvg(featById.get(target.id), target);
      const guesses = [];
      let done = false;
      let won = false;

      const stage = h('div', { class: 'sil-stage' }, svg);
      const body = h('div', { class: 'stack' });

      const header = h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn ghost', onclick: showSetup }, '← Setup'),
        h('strong', null, `${label} · ${idx + 1} / ${queue.length}`),
        h('span', { class: 'spacer' }),
        h('span', { class: 'stat-chip' }, `✓ ${correctCount}`));

      function showOutcome(didWin) {
        done = true;
        won = didWin;
        if (didWin) {
          correctCount++;
          sfx.correct();
          if (correctCount % 5 === 0) celebrate(0.5);
          const grade = mode === 'mcq' ? 5 : (guesses.length <= 2 ? 5 : 3);
          store.recordAnswer(`silhouette:${target.id}`, grade);
        } else {
          missed.push(target);
          sfx.wrong();
          store.recordAnswer(`silhouette:${target.id}`, 0);
        }

        const rev = h('div', { class: `sil-reveal ${didWin ? 'ok' : 'bad'}` },
          flag(target.iso2, true),
          h('div', { class: 'grow' },
            h('strong', null, didWin ? `Yes! ${target.name}` : `It was ${target.name}`),
            h('div', { class: 'tiny' }, `${target.continent} · Capital: ${target.capitals[0] ?? '—'}`),
            FUN_FACTS[target.id] ? h('div', { class: 'tiny', style: { marginTop: '4px' } }, FUN_FACTS[target.id]) : null),
          speakButton(target.name, { lang: langForCountry(target, 'country') }),
          h('button', {
            type: 'button',
            class: 'btn coral',
            onclick: () => { idx++; renderQuestion(); },
          }, idx + 1 >= queue.length ? 'Finish →' : 'Next →'));
        body.append(rev);
      }

      if (mode === 'guess') {
        const inputEl = h('input', {
          type: 'text',
          autocomplete: 'off',
          spellcheck: 'false',
          placeholder: 'Guess a country…',
          'aria-label': 'Guess a country name',
        });
        const guessesEl = h('div', { class: 'sil-guesses' });
        const giveUpBtn = h('button', {
          type: 'button',
          class: 'btn ghost',
          onclick: () => {
            if (done) return;
            inputEl.disabled = true;
            giveUpBtn.disabled = true;
            showOutcome(false);
          },
        }, 'Give up');

        const form = h('form', {
          class: 'sil-form',
          onsubmit: (e) => {
            e.preventDefault();
            if (done) return;
            const g = matchCountryByText(inputEl.value);
            if (!g) {
              sfx.wrong();
              inputEl.setCustomValidity('Country not recognized');
              inputEl.reportValidity();
              return;
            }
            inputEl.setCustomValidity('');
            inputEl.value = '';
            const km = g.id === target.id ? 0 : haversineKm(g.latlng, target.latlng);
            const dir = g.id === target.id ? { arrow: '🎯', label: '' } : compassDirection(g.latlng, target.latlng);
            const pct = g.id === target.id ? 100 : proximityPercent(km);
            guesses.push({ country: g, km, dir, pct });
            renderGuesses();

            if (g.id === target.id) {
              inputEl.disabled = true;
              giveUpBtn.disabled = true;
              showOutcome(true);
            } else if (guesses.length >= MAX_TRIES) {
              inputEl.disabled = true;
              giveUpBtn.disabled = true;
              showOutcome(false);
            } else {
              sfx.wrong();
            }
          },
        },
        inputEl,
        h('button', { type: 'submit', class: 'btn coral' }, 'Guess'),
        giveUpBtn);

        inputEl.addEventListener('input', () => inputEl.setCustomValidity(''));

        function renderGuesses() {
          const rows = [];
          for (let i = 0; i < MAX_TRIES; i++) {
            const g = guesses[i];
            if (g) {
              rows.push(h('div', { class: `sil-guess-row ${g.country.id === target.id ? 'ok' : ''}` },
                h('span', null, g.country.name),
                h('span', null, g.country.id === target.id ? '0 km' : `${g.km.toLocaleString()} km`),
                h('span', null, `${g.dir.arrow} ${g.dir.label}`.trim()),
                h('span', null, `${g.pct}%`)));
            } else {
              rows.push(h('div', { class: 'sil-guess-empty' }));
            }
          }
          guessesEl.replaceChildren(...rows);
        }
        renderGuesses();
        body.append(form, guessesEl);
        setTimeout(() => focusIfDesktop(inputEl), 20);
      } else {
        const sameCont = usable.filter((c) => c.id !== target.id && c.continent === target.continent);
        const others = shuffle(sameCont.length >= 3 ? sameCont : usable.filter((c) => c.id !== target.id)).slice(0, 3);
        const choices = shuffle([target, ...others]);
        const grid = h('div', { class: 'sil-choices' });
        const btns = choices.map((c) => {
          const btn = h('button', {
            type: 'button',
            class: 'sil-choice',
            onclick: () => {
              if (done) return;
              for (const b of btns) b.disabled = true;
              const ok = c.id === target.id;
              btn.classList.add(ok ? 'ok' : 'bad');
              if (!ok) {
                const rightBtn = btns[choices.findIndex((x) => x.id === target.id)];
                rightBtn?.classList.add('ok');
              }
              showOutcome(ok);
            },
          }, c.name);
          return btn;
        });
        grid.append(...btns);
        body.append(grid);
      }

      mount(root, h('div', { class: 'fade-in sil-wrap' },
        header,
        h('div', { class: 'card' }, stage, body)));
    }

    function renderSummary() {
      const pct = Math.round((correctCount / Math.max(1, queue.length)) * 100);
      if (pct >= 80) celebrate(0.8);
      mount(root, h('div', { class: 'fade-in sil-wrap' },
        h('div', { class: 'card stack', style: { textAlign: 'center', alignItems: 'center' } },
          h('h2', null, `Silhouettes complete! ${pct >= 80 ? '🏆' : '🕵️'}`),
          h('p', { class: 'muted' }, `You identified ${correctCount} of ${queue.length} (${pct}%).`),
          missed.length
            ? h('div', { class: 'row center' }, missed.map((c) => h('span', { class: 'stat-chip' }, c.name)))
            : null,
          h('div', { class: 'row center' },
            h('button', { type: 'button', class: 'btn coral', onclick: () => startGame(pool, label) }, 'Play again'),
            h('button', { type: 'button', class: 'btn ghost', onclick: showSetup }, 'Back to setup')))));
    }

    renderQuestion();
  }

  showSetup();
  return () => { cancelled = true; };
}
