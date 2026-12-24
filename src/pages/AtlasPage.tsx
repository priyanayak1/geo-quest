import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRIES, COUNTRY_BY_ID, acceptedCapitals, type Country } from '../data/countries';
import { FUN_FACTS } from '../data/funFacts';
import { matchAnswer } from '../engine/fuzzy';
import {
  ALPHABET, ATLAS_CAPITAL_BONUS, ATLAS_MAX_STRIKES, ATLAS_SECONDS, BOT_PROFILE, COUNTRIES_BY_LETTER,
  botPick, checkAtlasGuess, hintTarget, requiredLetter, turnPoints, unusedFor, type BotLevel,
} from '../engine/games';
import { useProgress } from '../store/progressStore';
import { sfx, celebrate } from '../lib/fx';
import { OptionGroup, PageHead } from '../components/Setup';
import SpeakButton from '../components/SpeakButton';
import { langForCountry } from '../lib/speech';

type Who = 'you' | 'bot';
interface Play { who: Who; id: string; points: number; capital: boolean; hinted: boolean; secs: number }
type HintKind = 'capital' | 'continent' | 'fact';

export default function AtlasPage() {
  const [level, setLevel] = useState<BotLevel>('medium');
  const [gameId, setGameId] = useState(0);
  const best = useProgress((s) => s.best['atlas'] ?? 0);

  if (gameId) return <AtlasGame key={gameId} level={level} onExit={() => setGameId(0)} onAgain={() => setGameId(Date.now())} />;

  const bot = BOT_PROFILE[level];
  return (
    <div className="fade-in">
      <PageHead emoji="🔤" color="var(--grape-soft)" title="Atlas Duel" sub="Take turns naming countries. Each one must start with the last letter of the one before!" />
      <div className="setup">
        <div className="card">
          <OptionGroup<BotLevel> id="bot" title="Opponent" value={level} onChange={setLevel}
            options={(['easy', 'medium', 'hard'] as BotLevel[]).map((l) => ({ value: l, label: `${BOT_PROFILE[l].emoji} ${BOT_PROFILE[l].name} (${l})` }))} />
          <h4 className="tiny" style={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 800 }}>Rules</h4>
          <ul style={{ paddingLeft: 18, lineHeight: 1.8, marginTop: 6 }}>
            <li>Example: <b>Peru</b> → <b>U</b>ganda → <b>A</b>ngola → …</li>
            <li>If every country with that letter is used, the 2nd-to-last letter counts instead (then 3rd-to-last…).</li>
            <li><b>3:00</b> per turn. Faster answers = more points (10–100).</li>
            <li>Name the capital too for <b>+{ATLAS_CAPITAL_BONUS}</b> bonus points.</li>
            <li>Hints (capital, continent or fun fact) give <b>half points</b> for that turn.</li>
            <li>If no letter works at all, the next player gets a <b>free pick</b> of any country left.</li>
            <li>The duel keeps going until <b>all {COUNTRIES.length} countries</b> are named. {ATLAS_MAX_STRIKES} timeouts and you’re out, or hit <b>Finish game</b> any time to bank your score.</li>
          </ul>
          <button id="start-atlas" className="btn coral big" onClick={() => setGameId(Date.now())}>Play vs {bot.name} {bot.emoji}</button>
          {best > 0 && <p className="tiny" style={{ marginTop: 12 }}>🏆 Your best score: {best}</p>}
        </div>
        <div className="card soft">
          <h3>Letter difficulty</h3>
          <p className="tiny" style={{ marginTop: -4 }}>How many countries start with each letter. Watch out for rare ones!</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(52px, 1fr))', gap: 8 }}>
            {ALPHABET.map((l) => {
              const n = COUNTRIES_BY_LETTER[l].length;
              return (
                <div key={l} style={{ textAlign: 'center', padding: '8px 4px', borderRadius: 12, background: n === 0 ? 'var(--line)' : n <= 3 ? 'var(--coral-soft)' : n <= 8 ? 'var(--sun-soft)' : 'var(--leaf-soft)', opacity: n === 0 ? 0.5 : 1 }}>
                  <b style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem' }}>{l}</b>
                  <div className="tiny">{n}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function fmtTime(s: number) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60).toString().padStart(2, '0');
  return `${m}:${ss}`;
}

function AtlasGame({ level, onExit, onAgain }: { level: BotLevel; onExit: () => void; onAgain: () => void }) {
  const finish = useProgress((s) => s.finishSession);
  const recordAnswer = useProgress((s) => s.recordAnswer);
  const bot = BOT_PROFILE[level];
  const [plays, setPlays] = useState<Play[]>([]);
  const [turn, setTurn] = useState<Who>('you');
  const [phase, setPhase] = useState<'country' | 'capital' | 'bot' | 'over'>('country');
  const [strikes, setStrikes] = useState(0);
  const [val, setVal] = useState('');
  const [msg, setMsg] = useState<{ text: string; tone: 'bad' | 'good' | 'info' } | null>(null);
  const [shake, setShake] = useState(false);
  const [hints, setHints] = useState<HintKind[]>([]);
  const [pending, setPending] = useState<{ country: Country; secs: number } | null>(null);
  const [left, setLeft] = useState(ATLAS_SECONDS);
  const [overReason, setOverReason] = useState('');
  const deadline = useRef(Date.now() + ATLAS_SECONDS * 1000);
  const inputRef = useRef<HTMLInputElement>(null);

  const used = useMemo(() => new Set(plays.map((p) => p.id)), [plays]);
  const last = plays.length ? COUNTRY_BY_ID.get(plays[plays.length - 1].id)! : null;
  const req = useMemo(() => requiredLetter(last, used), [last, used]);
  const target = useMemo(() => (req ? hintTarget(req.letter, used) : null), [req, used]);
  const youScore = plays.filter((p) => p.who === 'you').reduce((s, p) => s + p.points, 0);
  const botScore = plays.filter((p) => p.who === 'bot').reduce((s, p) => s + p.points, 0);

  const endGame = useCallback((reason: string) => {
    setPhase('over');
    setOverReason(reason);
  }, []);

  // Start-of-turn bookkeeping
  useEffect(() => {
    if (phase === 'over') return;
    if (!req) {
      endGame(`Every one of the ${COUNTRIES.length} countries has been named. What a world tour! 🌍`);
      return;
    }
    if (turn === 'you' && phase === 'country') {
      deadline.current = Date.now() + ATLAS_SECONDS * 1000;
      setLeft(ATLAS_SECONDS);
      setHints([]);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [turn, phase, req, last, endGame]);

  // Player timer
  useEffect(() => {
    if (turn !== 'you' || phase !== 'country') return;
    const t = setInterval(() => {
      const l = Math.max(0, (deadline.current - Date.now()) / 1000);
      setLeft(l);
      if (l <= 0) {
        clearInterval(t);
        sfx.wrong();
        const s = strikes + 1;
        setStrikes(s);
        setMsg({ text: `⏰ Time’s up! Strike ${s} of ${ATLAS_MAX_STRIKES}.`, tone: 'bad' });
        if (s >= ATLAS_MAX_STRIKES) endGame('Three timeouts. Game over!');
        else {
          setTurn('bot');
          setPhase('bot');
        }
      }
    }, 250);
    return () => clearInterval(t);
  }, [turn, phase, strikes, endGame]);

  // Bot turn
  useEffect(() => {
    if (turn !== 'bot' || phase !== 'bot' || !req) return;
    const t = setTimeout(() => {
      const pick = botPick(req.letter, used, level);
      if (!pick) {
        endGame(`${bot.name} couldn’t find a country. You win the chain!`);
        return;
      }
      const secs = Math.round(bot.think[0] + Math.random() * (bot.think[1] - bot.think[0]));
      const cap = Math.random() < bot.capital;
      const pts = turnPoints(ATLAS_SECONDS - secs, false, cap);
      setPlays((p) => [...p, { who: 'bot', id: pick.id, points: pts, capital: cap, hinted: false, secs }]);
      setMsg({ text: `${bot.emoji} ${bot.name} played ${pick.name}${cap ? ` (capital: ${pick.capitals[0]})` : ''} · +${pts}`, tone: 'info' });
      setTurn('you');
      setPhase('country');
    }, 1100 + Math.random() * 1200);
    return () => clearTimeout(t);
  }, [turn, phase, req, used, level, bot, endGame]);

  // Game over effects
  useEffect(() => {
    if (phase !== 'over') return;
    finish('atlas', youScore);
    if (youScore > botScore) {
      sfx.big();
      celebrate(1.3);
    }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const submitCountry = () => {
    if (!req || !val.trim()) return;
    const r = checkAtlasGuess(val, req.letter, used);
    if (!r.ok) {
      sfx.wrong();
      setShake(true);
      setTimeout(() => setShake(false), 400);
      setMsg({
        text: r.reason === 'unknown' ? `Hmm, “${val}” isn’t a country we know.`
          : r.reason === 'used' ? `${r.country!.name} has already been said! Check the tally board.`
          : `${r.country!.name} doesn’t start with “${req.letter}”.`,
        tone: 'bad',
      });
      return;
    }
    sfx.correct();
    const secs = ATLAS_SECONDS - left;
    setVal('');
    setMsg(null);
    if (hints.includes('capital')) {
      commitYou(r.country, secs, false);
    } else {
      setPending({ country: r.country, secs });
      setPhase('capital');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const commitYou = (country: Country, secs: number, capital: boolean) => {
    const pts = turnPoints(ATLAS_SECONDS - secs, hints.length > 0, capital);
    setPlays((p) => [...p, { who: 'you', id: country.id, points: pts, capital, hinted: hints.length > 0, secs }]);
    setPending(null);
    setVal('');
    setMsg({ text: `✅ ${country.name}${capital ? ` + capital ${country.capitals[0]}` : ''} · +${pts}${hints.length ? ' (half points for hint)' : ''}`, tone: 'good' });
    setTurn('bot');
    setPhase('bot');
  };

  const submitCapital = (skip = false) => {
    if (!pending) return;
    if (skip || !val.trim()) {
      commitYou(pending.country, pending.secs, false);
      return;
    }
    const m = matchAnswer(val, acceptedCapitals(pending.country));
    recordAnswer(`capital:${pending.country.id}`, m.status === 'wrong' ? 0 : m.status === 'close' ? 3 : 5);
    if (m.status === 'wrong') {
      sfx.wrong();
      setMsg({ text: `The capital of ${pending.country.name} is ${pending.country.capitals[0]}.`, tone: 'bad' });
      commitYou(pending.country, pending.secs, false);
    } else {
      sfx.correct();
      commitYou(pending.country, pending.secs, true);
    }
  };

  const takeHint = (k: HintKind) => {
    if (!hints.includes(k)) setHints((h) => [...h, k]);
  };

  // ---- Render ----
  const winner = youScore === botScore ? 'tie' : youScore > botScore ? 'you' : 'bot';

  return (
    <div className="fade-in atlas-layout">
      <div className="stack">
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className={`atlas-player ${turn === 'you' && phase !== 'over' ? 'active' : ''}`}>
              <span className="ap-emoji">🧑‍🚀</span><span><b>You</b><br /><span className="ap-score">{youScore}</span></span>
            </div>
            <div className="tiny" style={{ textAlign: 'center' }}>🌍 {used.size} / {COUNTRIES.length} countries<br />{'❤️'.repeat(ATLAS_MAX_STRIKES - strikes)}{'🖤'.repeat(strikes)}</div>
            <div className={`atlas-player ${turn === 'bot' && phase !== 'over' ? 'active' : ''}`} style={{ flexDirection: 'row-reverse', textAlign: 'right' }}>
              <span className="ap-emoji">{bot.emoji}</span><span><b>{bot.name}</b><br /><span className="ap-score">{botScore}</span></span>
            </div>
          </div>
        </div>

        {phase === 'over' ? (
          <div className="card summary fade-in">
            <div style={{ fontSize: '3.4rem' }}>{winner === 'you' ? '🏆' : winner === 'tie' ? '🤝' : bot.emoji}</div>
            <h2>{winner === 'you' ? 'You win!' : winner === 'tie' ? 'It’s a tie!' : `${bot.name} wins this time!`}</h2>
            <p className="muted">{overReason}</p>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem' }}>{youScore} – {botScore}</p>
            <div className="row" style={{ justifyContent: 'center' }}>
              <button className="btn coral" onClick={onAgain}>Rematch 🔁</button>
              <button className="btn ghost" onClick={onExit}>Change opponent</button>
            </div>
          </div>
        ) : (
          <div className="card atlas-turn">
            {phase === 'bot' ? (
              <div className="row" style={{ minHeight: 120, justifyContent: 'center' }}>
                <span className="bot-thinking">{bot.emoji}</span>
                <span className="question-text" style={{ margin: 0 }}>{bot.name} is thinking of {req?.free ? 'any country' : <>a country with <span className="letter-badge">{req?.letter}</span></>}…</span>
              </div>
            ) : phase === 'capital' && pending ? (
              <>
                <div className="question-text">
                  <span>Bonus! What’s the capital of {pending.country.name}? <span className="tiny">(+{ATLAS_CAPITAL_BONUS})</span></span>
                  <SpeakButton text={pending.country.name} lang={langForCountry(pending.country, 'country')} />
                </div>
                <form className="type-box" onSubmit={(e) => { e.preventDefault(); submitCapital(); }}>
                  <input ref={inputRef} id="atlas-capital" className="type-input" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Type the capital…" autoComplete="off" spellCheck={false} />
                  <button className="btn leaf" type="submit">Check</button>
                </form>
                <button className="btn ghost small" style={{ marginTop: 12 }} onClick={() => submitCapital(true)}>Skip bonus →</button>
              </>
            ) : (
              <>
                <div className="row" style={{ alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <div className="question-text" style={{ marginBottom: 6 }}>
                      {req?.free ? <>Free pick! Name <b>any</b> country left</> : req?.letter === '*' ? 'Start with any country!' : <>Name a country starting with <span className="letter-badge">{req?.letter}</span></>}
                    </div>
                    {last && (
                      <p className="muted" style={{ margin: 0 }}>
                        Last country: <b>{last.name}</b> <SpeakButton text={last.name} lang={langForCountry(last, 'country')} size="sm" />
                        {req?.free ? <> · no letter of “{last.name}” has countries left, so it’s a free pick.</> : req && req.depth > 0 && <> · all “{last.name.slice(-1).toUpperCase()}” countries are used, so we moved back {req.depth} letter{req.depth > 1 ? 's' : ''}.</>}
                      </p>
                    )}
                  </div>
                  <div className={`atlas-clock ${left < 30 ? 'low' : ''}`}>{fmtTime(left)}</div>
                </div>
                <div className="progress-bar" style={{ margin: '14px 0 16px' }}><div style={{ width: `${(left / ATLAS_SECONDS) * 100}%`, background: left < 30 ? 'var(--coral)' : undefined }} /></div>
                <form className={`type-box ${shake ? 'shake' : ''}`} onSubmit={(e) => { e.preventDefault(); submitCountry(); }}>
                  <input ref={inputRef} id="atlas-input" className="type-input" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Type a country…" autoComplete="off" spellCheck={false} />
                  <button className="btn ocean" type="submit" id="atlas-submit">Play</button>
                </form>
                <div className="row" style={{ marginTop: 14 }}>
                  <span className="tiny" style={{ fontWeight: 800 }}>Need a hint? (½ points)</span>
                  <button className="chip" onClick={() => takeHint('capital')} disabled={hints.includes('capital')}>🏛️ Capital</button>
                  <button className="chip" onClick={() => takeHint('continent')} disabled={hints.includes('continent')}>🌍 Continent</button>
                  <button className="chip" onClick={() => takeHint('fact')} disabled={hints.includes('fact')}>💡 Fun fact</button>
                </div>
                {hints.length > 0 && target && (
                  <div className="fact fade-in">
                    <span className="fact-emoji">🕵️</span>
                    <span>
                      I’m thinking of a country…
                      {hints.includes('continent') && <><br />🌍 It’s in <b>{target.continent}</b> ({target.subregion}).</>}
                      {hints.includes('capital') && <><br />🏛️ Its capital is <b>{target.capitals[0]}</b>.</>}
                      {hints.includes('fact') && <><br />💡 {FUN_FACTS[target.id] ?? `It covers about ${Math.round(target.area).toLocaleString()} km².`}</>}
                    </span>
                  </div>
                )}
              </>
            )}
            {msg && <div className={`feedback ${msg.tone === 'bad' ? 'bad' : msg.tone === 'good' ? 'good' : 'close'}`} style={{ marginTop: 16 }}>{msg.text}</div>}
          </div>
        )}

        <div className="card">
          <h3>Chain so far</h3>
          {plays.length === 0 ? <p className="muted" style={{ margin: 0 }}>No countries yet. You go first!</p> : (
            <div className="chain">
              {plays.map((p, i) => (
                <span key={i} className={`chain-item ${p.who}`} title={`${p.points} pts`}>
                  {COUNTRY_BY_ID.get(p.id)!.name}{p.capital ? ' 🏛️' : ''}{p.hinted ? ' 🕵️' : ''}<small>+{p.points}</small>
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="row">
          {phase !== 'over' && plays.length > 0 && (
            <button id="atlas-finish" className="btn leaf small" onClick={() => endGame(`You stopped after ${used.size} of ${COUNTRIES.length} countries.`)}>🏁 Finish game</button>
          )}
          <button className="btn ghost small" onClick={onExit}>✕ Quit game</button>
        </div>
      </div>

      <TallyBoard plays={plays} used={used} current={req?.letter} />
    </div>
  );
}

function TallyBoard({ plays, used, current }: { plays: Play[]; used: Set<string>; current?: string }) {
  const whoById = new Map(plays.map((p) => [p.id, p.who]));
  return (
    <aside className="card tally">
      <h3>Tally board</h3>
      <p className="tiny" style={{ marginTop: -4 }}>Every country said so far. No repeats! A letter turns grey once all its countries are used.</p>
      <div className="tally-grid">
        {ALPHABET.map((l) => {
          const all = COUNTRIES_BY_LETTER[l];
          const said = all.filter((c) => used.has(c.id));
          const done = unusedFor(l, used).length === 0;
          return (
            <div key={l} className={`tally-cell ${done ? 'done' : ''} ${current === l ? 'current' : ''}`}>
              <div className="tally-head"><b>{l}</b><span>{said.length}/{all.length}</span></div>
              {said.map((c) => <div key={c.id} className={`tally-name ${whoById.get(c.id)}`}>{c.name}</div>)}
            </div>
          );
        })}
      </div>
      <div className="legend" style={{ marginTop: 12 }}>
        <span><i style={{ background: 'var(--ocean)' }} />You</span>
        <span><i style={{ background: 'var(--grape)' }} />Bot</span>
        <span><i style={{ background: 'var(--line)' }} />Letter used up</span>
      </div>
    </aside>
  );
}
