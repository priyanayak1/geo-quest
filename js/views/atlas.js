import '../../css/views/atlas.css';
import { COUNTRIES, COUNTRY_BY_ID, acceptedCapitals } from '../data/countries.js';
import { FUN_FACTS } from '../data/funFacts.js';
import { matchAnswer } from '../engine/fuzzy.js';
import {
  ALPHABET, ATLAS_CAPITAL_BONUS, ATLAS_MAX_STRIKES, ATLAS_SECONDS, BOT_PROFILE, COUNTRIES_BY_LETTER,
  botPick, checkAtlasGuess, hintTarget, requiredLetter, turnPoints, unusedFor,
} from '../engine/games.js';
import { store } from '../store/progress.js';
import { sfx, celebrate } from '../lib/fx.js';
import { h, mount, scope, focusIfDesktop } from '../lib/dom.js';
import { langForCountry } from '../lib/speech.js';
import { optionGroup, pageHead, speakButton, startBar } from '../components/ui.js';

/**
 * Atlas Duel: take turns with a bot naming countries; each must start with the last letter
 * of the previous one. Runs until all countries are named (or 3 timeouts / Finish game).
 *
 * @typedef {'you'|'bot'} Who
 * @typedef {{ who: Who, id: string, points: number, capital: boolean, hinted: boolean, secs: number }} Play
 * @typedef {'capital'|'continent'|'fact'} HintKind
 */

const LEVELS = ['easy', 'medium', 'hard'];

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60).toString().padStart(2, '0');
  return `${m}:${ss}`;
}

export default function render(root) {
  const sc = scope();
  let level = 'medium';
  let screen = 'setup';
  /** cleanup of the running game */
  let gameCleanup = null;

  // ---------- setup ----------
  function setup() {
    gameCleanup?.();
    gameCleanup = null;
    screen = 'setup';
    const bot = BOT_PROFILE[level];
    const best = store.state.best['atlas'] ?? 0;
    const bar = startBar(`Play vs ${bot.name} ${bot.emoji}`, startGame);
    const playBtn = bar.querySelector('button');
    if (playBtn) playBtn.id = 'start-atlas';

    mount(root, h('div', { class: 'fade-in atlas-page' },
      pageHead({ emoji: '🔤', color: 'var(--grape-soft)', title: 'Atlas Duel', sub: 'Take turns naming countries. Each one must start with the last letter of the one before!' }),
      h('div', { class: 'setup' },
        h('div', { class: 'card atlas-setup' },
          optionGroup({
            id: 'bot', title: 'Opponent', value: level,
            options: LEVELS.map((l) => ({ value: l, label: `${BOT_PROFILE[l].emoji} ${BOT_PROFILE[l].name} (${l})` })),
            onChange: (v) => ((level = v), setup()),
          }),
          h('details', { class: 'atlas-rules' },
            h('summary', null, 'Rules'),
            h('ul', null,
              h('li', null, 'Example: ', h('b', null, 'Peru'), ' → ', h('b', null, 'U'), 'ganda → ', h('b', null, 'A'), 'ngola → …'),
              h('li', null, 'If every country with that letter is used, the 2nd-to-last letter counts instead (then 3rd-to-last…).'),
              h('li', null, h('b', null, fmtTime(ATLAS_SECONDS)), ' per turn. Faster answers = more points (10–100).'),
              h('li', null, 'Name the capital too for ', h('b', null, `+${ATLAS_CAPITAL_BONUS}`), ' bonus points.'),
              h('li', null, 'Hints (capital, continent or fun fact) give ', h('b', null, 'half points'), ' for that turn.'),
              h('li', null, 'If no letter works at all, the next player gets a ', h('b', null, 'free pick'), ' of any country left.'),
              h('li', null, 'The duel keeps going until ', h('b', null, `all ${COUNTRIES.length} countries`), ' are named. ',
                `${ATLAS_MAX_STRIKES} timeouts and you’re out, or hit `, h('b', null, 'Finish game'), ' any time to bank your score.'))),
          best > 0 ? h('p', { class: 'tiny atlas-best' }, `🏆 Your best score: ${best}`) : null,
          bar),
        h('div', { class: 'card soft' },
          h('h3', null, 'Letter difficulty'),
          h('p', { class: 'tiny atlas-sub' }, 'How many countries start with each letter. Watch out for rare ones!'),
          h('div', { class: 'letter-grid' }, ALPHABET.map((l) => {
            const n = COUNTRIES_BY_LETTER[l].length;
            const tone = n === 0 ? 'none' : n <= 3 ? 'rare' : n <= 8 ? 'mid' : 'many';
            return h('div', { class: `letter-cell ${tone}` }, h('b', null, l), h('div', { class: 'tiny' }, String(n)));
          }))))));
  }

  // ---------- game ----------
  function startGame() {
    gameCleanup?.();
    screen = 'game';
    gameCleanup = runGame();
    window.scrollTo(0, 0);
  }

  function runGame() {
    const gsc = scope();
    const bot = BOT_PROFILE[level];
    /** @type {Play[]} */
    let plays = [];
    /** @type {Who} */
    let turn = 'you';
    /** @type {'country'|'capital'|'bot'|'over'} */
    let phase = 'country';
    let strikes = 0;
    /** @type {{ text: string, tone: 'bad'|'good'|'info' } | null} */
    let msg = null;
    /** @type {HintKind[]} */
    let hints = [];
    /** @type {{ country: any, secs: number } | null} */
    let pending = null;
    let left = ATLAS_SECONDS;
    let overReason = '';
    let deadline = Date.now() + ATLAS_SECONDS * 1000;
    let timerId = null;
    let botId = null;
    let disposed = false;

    // derived (recomputed whenever plays change)
    let used = new Set();
    let last = null;
    let req = requiredLetter(null, used);
    let target = req ? hintTarget(req.letter, used) : null;
    function derive() {
      used = new Set(plays.map((p) => p.id));
      last = plays.length ? COUNTRY_BY_ID.get(plays[plays.length - 1].id) : null;
      req = requiredLetter(last, used);
      target = req ? hintTarget(req.letter, used) : null;
    }
    const scoreOf = (who) => plays.filter((p) => p.who === who).reduce((s, p) => s + p.points, 0);

    // persistent elements: one input for country / capital / waiting, so the phone keyboard
    // doesn't bounce between phases and nothing the player types gets rebuilt
    const input = h('input', {
      id: 'atlas-input', class: 'type-input', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words',
      spellcheck: 'false', enterkeyhint: 'go', placeholder: 'Type a country…', 'aria-label': 'Your answer',
    });
    const submitBtn = h('button', { class: 'btn ocean', type: 'submit', id: 'atlas-submit' }, 'Play');
    const form = h('form', { class: 'type-box atlas-form', autocomplete: 'off' }, input, submitBtn);
    const clockEl = h('div', { class: 'atlas-clock', role: 'timer', 'aria-label': 'Time left' });
    const barFill = h('div');
    const barEl = h('div', { class: 'progress-bar atlas-bar' }, barFill);

    const scoreCard = h('div', { class: 'card atlas-score' });
    const turnSlot = h('div', { class: 'atlas-turn-slot' });
    const chainCard = h('div', { class: 'card' });
    const actions = h('div', { class: 'row atlas-actions' });
    const tally = h('aside', { class: 'card tally', 'aria-label': 'Tally board' });

    mount(root, h('div', { class: 'fade-in atlas-layout' },
      h('div', { class: 'stack atlas-main' }, scoreCard, turnSlot, chainCard, actions),
      tally));

    // ---- rendering ----
    function renderScore() {
      const you = scoreOf('you');
      const them = scoreOf('bot');
      mount(scoreCard, h('div', { class: 'atlas-scoreboard' },
        h('div', { class: `atlas-player ${turn === 'you' && phase !== 'over' ? 'active' : ''}` },
          h('span', { class: 'ap-emoji', 'aria-hidden': 'true' }, '🧑‍🚀'),
          h('span', { class: 'ap-text' }, h('b', null, 'You'), h('br'), h('span', { class: 'ap-score', id: 'atlas-you-score' }, String(you)))),
        h('div', { class: 'tiny atlas-mid' },
          `🌍 ${used.size} / ${COUNTRIES.length}`, h('span', { class: 'atlas-mid-word' }, ' countries'), h('br'),
          h('span', { 'aria-label': `${ATLAS_MAX_STRIKES - strikes} lives left` }, '❤️'.repeat(ATLAS_MAX_STRIKES - strikes) + '🖤'.repeat(strikes))),
        h('div', { class: `atlas-player bot ${turn === 'bot' && phase !== 'over' ? 'active' : ''}` },
          h('span', { class: 'ap-emoji', 'aria-hidden': 'true' }, bot.emoji),
          h('span', { class: 'ap-text' }, h('b', null, bot.name), h('br'), h('span', { class: 'ap-score' }, String(them))))));
    }

    function updateClock() {
      clockEl.textContent = fmtTime(left);
      clockEl.classList.toggle('low', left < 30);
      barFill.style.width = `${(left / ATLAS_SECONDS) * 100}%`;
      barFill.style.background = left < 30 ? 'var(--coral)' : '';
    }

    function msgEl() {
      if (!msg) return null;
      return h('div', { class: `feedback ${msg.tone === 'bad' ? 'bad' : msg.tone === 'good' ? 'good' : 'close'}`, 'aria-live': 'polite' }, msg.text);
    }

    function setInputMode(mode) {
      if (mode === 'capital') {
        input.id = 'atlas-capital';
        input.placeholder = 'Type the capital…';
        input.readOnly = false;
        input.setAttribute('enterkeyhint', 'done');
        submitBtn.textContent = 'Check';
        submitBtn.className = 'btn leaf';
        submitBtn.id = 'atlas-check';
        submitBtn.disabled = false;
      } else if (mode === 'wait') {
        input.id = 'atlas-input';
        input.placeholder = 'Wait for your turn…';
        input.readOnly = true; // stays focused (keyboard stays up on phones) but can't be typed into
        input.setAttribute('enterkeyhint', 'go');
        submitBtn.textContent = 'Play';
        submitBtn.className = 'btn ocean';
        submitBtn.id = 'atlas-submit';
        submitBtn.disabled = true;
      } else {
        input.id = 'atlas-input';
        input.placeholder = 'Type a country…';
        input.readOnly = false;
        input.setAttribute('enterkeyhint', 'go');
        submitBtn.textContent = 'Play';
        submitBtn.className = 'btn ocean';
        submitBtn.id = 'atlas-submit';
        submitBtn.disabled = false;
      }
    }

    function letterBadge(l) {
      return h('span', { class: 'letter-badge' }, l);
    }

    function renderTurn() {
      if (phase === 'over') {
        const you = scoreOf('you');
        const them = scoreOf('bot');
        const winner = you === them ? 'tie' : you > them ? 'you' : 'bot';
        mount(turnSlot, h('div', { class: 'card summary fade-in atlas-over' },
          h('div', { class: 'atlas-over-emoji' }, winner === 'you' ? '🏆' : winner === 'tie' ? '🤝' : bot.emoji),
          h('h2', null, winner === 'you' ? 'You win!' : winner === 'tie' ? 'It’s a tie!' : `${bot.name} wins this time!`),
          h('p', { class: 'muted' }, overReason),
          h('p', { class: 'atlas-final' }, `${you} – ${them}`),
          h('div', { class: 'row center' },
            h('button', { class: 'btn coral', id: 'atlas-rematch', type: 'button', onclick: startGame }, 'Rematch 🔁'),
            h('button', { class: 'btn ghost', type: 'button', onclick: setup }, 'Change opponent'))));
        return;
      }

      let body;
      if (phase === 'bot') {
        setInputMode('wait');
        body = [
          h('div', { class: 'atlas-thinking' },
            h('span', { class: 'bot-thinking', 'aria-hidden': 'true' }, bot.emoji),
            h('span', { class: 'question-text' }, `${bot.name} is thinking of `, req?.free ? 'any country' : ['a country with ', letterBadge(req?.letter ?? '')], '…')),
          form,
        ];
      } else if (phase === 'capital' && pending) {
        setInputMode('capital');
        body = [
          h('div', { class: 'question-text' },
            h('span', null, `Bonus! What’s the capital of ${pending.country.name}? `, h('span', { class: 'tiny' }, `(+${ATLAS_CAPITAL_BONUS})`)),
            speakButton(pending.country.name, { lang: langForCountry(pending.country, 'country') })),
          form,
          h('button', { class: 'btn ghost small atlas-skip', type: 'button', onclick: () => submitCapital(true) }, 'Skip bonus →'),
        ];
      } else {
        setInputMode('country');
        const prompt = req?.free
          ? ['Free pick! Name ', h('b', null, 'any'), ' country left']
          : req?.letter === '*' ? 'Start with any country!' : ['Name a country starting with ', letterBadge(req?.letter ?? '')];
        let lastLine = null;
        if (last) {
          const why = req?.free
            ? ` · no letter of “${last.name}” has countries left, so it’s a free pick.`
            : req && req.depth > 0
              ? ` · all “${last.name.slice(-1).toUpperCase()}” countries are used, so we moved back ${req.depth} letter${req.depth > 1 ? 's' : ''}.`
              : '';
          lastLine = h('p', { class: 'muted atlas-last' }, 'Last country: ', h('b', null, last.name), ' ',
            speakButton(last.name, { lang: langForCountry(last, 'country'), size: 'sm' }), why);
        }
        const hintBtn = (k, label) => h('button', { class: 'chip', type: 'button', id: `hint-${k}`, disabled: hints.includes(k), onclick: () => takeHint(k) }, label);
        body = [
          h('div', { class: 'atlas-q' },
            h('div', { class: 'atlas-q-text' }, h('div', { class: 'question-text', id: 'atlas-question' }, prompt), lastLine),
            clockEl),
          barEl,
          form,
          h('div', { class: 'atlas-hints' },
            h('span', { class: 'tiny atlas-hints-label' }, 'Need a hint? (½ points)'),
            h('div', { class: 'chips' }, hintBtn('capital', '🏛️ Capital'), hintBtn('continent', '🌍 Continent'), hintBtn('fact', '💡 Fun fact'))),
          hints.length > 0 && target
            ? h('div', { class: 'fact fade-in' }, h('span', { class: 'fact-emoji' }, '🕵️'), h('span', null,
              'I’m thinking of a country…',
              hints.includes('continent') ? [h('br'), '🌍 It’s in ', h('b', null, target.continent), ` (${target.subregion}).`] : null,
              hints.includes('capital') ? [h('br'), '🏛️ Its capital is ', h('b', null, target.capitals[0]), '.'] : null,
              hints.includes('fact') ? [h('br'), `💡 ${FUN_FACTS[target.id] ?? `It covers about ${Math.round(target.area).toLocaleString()} km².`}`] : null))
            : null,
        ];
        updateClock();
      }
      mount(turnSlot, h('div', { class: 'card atlas-turn' }, body, msgEl()));
    }

    function renderChain() {
      mount(chainCard, h('h3', null, 'Chain so far'),
        plays.length === 0
          ? h('p', { class: 'muted atlas-empty' }, 'No countries yet. You go first!')
          : h('div', { class: 'chain' }, plays.map((p) => h('span', { class: `chain-item ${p.who}`, title: `${p.points} pts` },
            `${COUNTRY_BY_ID.get(p.id).name}${p.capital ? ' 🏛️' : ''}${p.hinted ? ' 🕵️' : ''}`, h('small', null, `+${p.points}`)))));
    }

    function renderActions() {
      mount(actions,
        phase !== 'over' && plays.length > 0
          ? h('button', { id: 'atlas-finish', class: 'btn leaf small', type: 'button', onclick: () => endGame(`You stopped after ${used.size} of ${COUNTRIES.length} countries.`) }, '🏁 Finish game')
          : null,
        h('button', { class: 'btn ghost small', id: 'atlas-quit', type: 'button', onclick: setup }, '✕ Quit game'));
    }

    function renderTally() {
      const whoById = new Map(plays.map((p) => [p.id, p.who]));
      const current = phase === 'over' ? undefined : req?.letter;
      mount(tally,
        h('h3', null, 'Tally board'),
        h('p', { class: 'tiny atlas-sub' }, 'Every country said so far. No repeats! A letter turns grey once all its countries are used.'),
        h('div', { class: 'tally-grid' }, ALPHABET.map((l) => {
          const all = COUNTRIES_BY_LETTER[l];
          const said = all.filter((c) => used.has(c.id));
          const done = unusedFor(l, used).length === 0;
          return h('div', { class: `tally-cell ${done ? 'done' : ''} ${current === l ? 'current' : ''}` },
            h('div', { class: 'tally-head' }, h('b', null, l), h('span', null, `${said.length}/${all.length}`)),
            said.map((c) => h('div', { class: `tally-name ${whoById.get(c.id)}` }, c.name)));
        })),
        h('div', { class: 'legend' },
          h('span', null, h('i', { style: { background: 'var(--ocean)' } }), 'You'),
          h('span', null, h('i', { style: { background: 'var(--grape)' } }), 'Bot'),
          h('span', null, h('i', { style: { background: 'var(--line)' } }), 'Letter used up')));
    }

    function renderAll() {
      renderScore();
      renderTurn();
      renderChain();
      renderActions();
      renderTally();
    }

    // ---- timers ----
    function clearTimers() {
      if (timerId) clearInterval(timerId);
      if (botId) clearTimeout(botId);
      timerId = null;
      botId = null;
    }

    /** Start-of-turn bookkeeping (mirrors the old effects keyed on turn/phase/plays). */
    function startTurn() {
      clearTimers();
      if (phase === 'over' || disposed) return;
      if (!req) {
        endGame(`Every one of the ${COUNTRIES.length} countries has been named. What a world tour! 🌍`);
        return;
      }
      if (turn === 'you' && phase === 'country') {
        deadline = Date.now() + ATLAS_SECONDS * 1000;
        left = ATLAS_SECONDS;
        hints = [];
        renderAll();
        gsc.timeout(() => focusIfDesktop(input), 50);
        timerId = setInterval(() => {
          left = Math.max(0, (deadline - Date.now()) / 1000);
          updateClock();
          if (left <= 0) {
            clearTimers();
            sfx.wrong();
            strikes++;
            msg = { text: `⏰ Time’s up! Strike ${strikes} of ${ATLAS_MAX_STRIKES}.`, tone: 'bad' };
            input.value = '';
            if (strikes >= ATLAS_MAX_STRIKES) endGame('Three timeouts. Game over!');
            else {
              turn = 'bot';
              phase = 'bot';
              startTurn();
            }
          }
        }, 250);
      } else if (turn === 'bot' && phase === 'bot') {
        renderAll();
        botId = setTimeout(botMove, 1100 + Math.random() * 1200);
      } else {
        renderAll();
      }
    }

    function botMove() {
      botId = null;
      if (phase !== 'bot' || !req || disposed) return;
      const pick = botPick(req.letter, used, level);
      if (!pick) {
        endGame(`${bot.name} couldn’t find a country. You win the chain!`);
        return;
      }
      const secs = Math.round(bot.think[0] + Math.random() * (bot.think[1] - bot.think[0]));
      const cap = Math.random() < bot.capital;
      const pts = turnPoints(ATLAS_SECONDS - secs, false, cap);
      plays = [...plays, { who: 'bot', id: pick.id, points: pts, capital: cap, hinted: false, secs }];
      msg = { text: `${bot.emoji} ${bot.name} played ${pick.name}${cap ? ` (capital: ${pick.capitals[0]})` : ''} · +${pts}`, tone: 'info' };
      derive();
      turn = 'you';
      phase = 'country';
      startTurn();
    }

    function endGame(reason) {
      if (phase === 'over') return;
      clearTimers();
      phase = 'over';
      overReason = reason;
      input.blur();
      const you = scoreOf('you');
      store.finishSession('atlas', you);
      if (you > scoreOf('bot')) {
        sfx.big();
        celebrate(1.3);
      }
      renderAll();
    }

    // ---- player actions ----
    function shake() {
      form.classList.remove('shake');
      void form.offsetWidth;
      form.classList.add('shake');
      gsc.timeout(() => form.classList.remove('shake'), 400);
    }

    function submitCountry() {
      const val = input.value;
      if (!req || !val.trim()) return;
      const r = checkAtlasGuess(val, req.letter, used);
      if (!r.ok) {
        sfx.wrong();
        shake();
        msg = {
          text: r.reason === 'unknown' ? `Hmm, “${val}” isn’t a country we know.`
            : r.reason === 'used' ? `${r.country.name} has already been said! Check the tally board.`
              : `${r.country.name} doesn’t start with “${req.letter}”.`,
          tone: 'bad',
        };
        renderTurn();
        return;
      }
      sfx.correct();
      const secs = ATLAS_SECONDS - left;
      input.value = '';
      msg = null;
      if (hints.includes('capital')) {
        commitYou(r.country, secs, false);
      } else {
        clearTimers(); // the clock pauses during the capital bonus, as before
        pending = { country: r.country, secs };
        phase = 'capital';
        renderTurn();
        gsc.timeout(() => focusIfDesktop(input), 50);
      }
    }

    function commitYou(country, secs, capital) {
      const pts = turnPoints(ATLAS_SECONDS - secs, hints.length > 0, capital);
      plays = [...plays, { who: 'you', id: country.id, points: pts, capital, hinted: hints.length > 0, secs }];
      pending = null;
      input.value = '';
      msg = { text: `✅ ${country.name}${capital ? ` + capital ${country.capitals[0]}` : ''} · +${pts}${hints.length ? ' (half points for hint)' : ''}`, tone: 'good' };
      derive();
      turn = 'bot';
      phase = 'bot';
      startTurn();
    }

    function submitCapital(skip = false) {
      if (!pending) return;
      const val = input.value;
      if (skip || !val.trim()) {
        commitYou(pending.country, pending.secs, false);
        return;
      }
      const m = matchAnswer(val, acceptedCapitals(pending.country));
      store.recordAnswer(`capital:${pending.country.id}`, m.status === 'wrong' ? 0 : m.status === 'close' ? 3 : 5);
      if (m.status === 'wrong') {
        sfx.wrong();
        const c = pending.country;
        commitYou(c, pending.secs, false);
        // The React version set the correction and then immediately overwrote it with the
        // commit message (batched state), so the correct capital was never shown. Show both.
        msg = { text: `The capital of ${c.name} is ${c.capitals[0]}. ${msg?.text ?? ''}`.trim(), tone: 'bad' };
        if (phase !== 'over') renderTurn();
      } else {
        sfx.correct();
        commitYou(pending.country, pending.secs, true);
      }
    }

    function takeHint(k) {
      if (phase !== 'country' || hints.includes(k)) return;
      hints = [...hints, k];
      renderTurn();
    }

    gsc.on(form, 'submit', (e) => {
      e.preventDefault();
      if (phase === 'country' && turn === 'you') submitCountry();
      else if (phase === 'capital') submitCapital();
    });

    derive();
    startTurn();

    return () => {
      disposed = true;
      clearTimers();
      gsc.dispose();
    };
  }

  sc.add(store.subscribe(() => {
    // best score line on the setup screen
    if (screen === 'setup') setup();
  }));

  setup();

  return () => {
    gameCleanup?.();
    gameCleanup = null;
    sc.dispose();
  };
}
