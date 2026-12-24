import { useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRY_BY_ID } from '../data/countries';
import {
  hopMaxGuesses, hopQuality, hopScore, hopSolved, makeHop, matchCountry, type HopLevel, type HopPuzzle, type HopQuality,
} from '../engine/games';
import { useProgress } from '../store/progressStore';
import { sfx, celebrate } from '../lib/fx';
import GeoMap, { type MarkState } from '../components/GeoMap';
import { OptionGroup, PageHead } from '../components/Setup';
import SpeakButton from '../components/SpeakButton';
import { langForCountry } from '../lib/speech';

const Q_COLOR: Record<HopQuality, string> = {
  perfect: 'var(--good)',
  near: 'var(--sun)',
  off: 'var(--bad)',
};
const Q_LABEL: Record<HopQuality, string> = { perfect: 'On a shortest route', near: 'Close', off: 'Off track' };

export default function HopPage() {
  const [level, setLevel] = useState<HopLevel>('easy');
  const [puzzle, setPuzzle] = useState<HopPuzzle>(() => makeHop('easy'));
  const [guesses, setGuesses] = useState<string[]>([]);
  const [val, setVal] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [state, setState] = useState<'play' | 'won' | 'lost'>('play');
  const [userPath, setUserPath] = useState<string[] | null>(null);
  const finish = useProgress((s) => s.finishSession);
  const best = useProgress((s) => s.best);
  const inputRef = useRef<HTMLInputElement>(null);

  const start = COUNTRY_BY_ID.get(puzzle.start)!;
  const end = COUNTRY_BY_ID.get(puzzle.end)!;
  const maxGuesses = hopMaxGuesses(puzzle);
  const minBetween = puzzle.distance - 1;

  const newPuzzle = (l: HopLevel = level) => {
    setPuzzle(makeHop(l));
    setGuesses([]);
    setVal('');
    setMsg(null);
    setState('play');
    setUserPath(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = () => {
    if (state !== 'play' || !val.trim()) return;
    const c = matchCountry(val);
    if (!c) {
      bad(`“${val}” isn’t a country we know.`);
      return;
    }
    if (c.id === puzzle.start || c.id === puzzle.end) {
      bad(`${c.name} is the ${c.id === puzzle.start ? 'start' : 'destination'}. Name the countries in between!`);
      return;
    }
    if (guesses.includes(c.id)) {
      bad(`You already named ${c.name}.`);
      return;
    }
    const g = [...guesses, c.id];
    setGuesses(g);
    setVal('');
    const q = hopQuality(puzzle, c.id);
    setMsg(`${c.name}: ${Q_LABEL[q]}${q === 'perfect' ? ' ✅' : q === 'near' ? ' 🤏' : ' ❌'}`);
    if (q === 'off') sfx.wrong();
    else sfx.correct();

    const path = hopSolved(puzzle, g);
    if (path) {
      setUserPath(path);
      setState('won');
      const score = hopScore(puzzle, g.length);
      finish(`hop:${level}`, score);
      if (g.length === minBetween) {
        sfx.big();
        celebrate(1.2);
      }
    } else if (g.length >= maxGuesses) {
      setState('lost');
      sfx.wrong();
    }
  };

  const bad = (text: string) => {
    sfx.wrong();
    setMsg(text);
    setShake(true);
    setTimeout(() => setShake(false), 400);
  };

  const giveUp = () => setState('lost');

  // Map colouring
  const { fills, marks, labels, fitIds } = useMemo(() => {
    const f: Record<string, string> = {};
    const m: Record<string, MarkState> = {};
    const lbl: { id: string; text: string; tone?: 'start' | 'end' | 'plain' }[] = [];
    f[puzzle.start] = 'var(--ocean)';
    f[puzzle.end] = 'var(--grape)';
    lbl.push({ id: puzzle.start, text: `🚩 ${start.name}`, tone: 'start' });
    lbl.push({ id: puzzle.end, text: `🏁 ${end.name}`, tone: 'end' });
    const showOptimal = state !== 'play';
    if (showOptimal) {
      for (const id of puzzle.optimal.slice(1, -1)) {
        if (!guesses.includes(id)) {
          f[id] = 'color-mix(in srgb, var(--ocean) 30%, var(--surface))';
          lbl.push({ id, text: COUNTRY_BY_ID.get(id)!.name, tone: 'plain' });
        }
      }
    }
    for (const id of guesses) {
      const q = hopQuality(puzzle, id);
      const onPath = userPath?.includes(id);
      f[id] = Q_COLOR[q];
      if (userPath && !onPath) f[id] = `color-mix(in srgb, ${Q_COLOR[q]} 45%, var(--land))`;
      lbl.push({ id, text: COUNTRY_BY_ID.get(id)!.name, tone: 'plain' });
    }
    const fit = [puzzle.start, puzzle.end, ...puzzle.optimal];
    return { fills: f, marks: m, labels: lbl, fitIds: Array.from(new Set(fit)) };
  }, [puzzle, guesses, state, userPath, start, end]);

  const score = state === 'won' ? hopScore(puzzle, guesses.length) : 0;
  const optimalNames = puzzle.optimal.map((id) => COUNTRY_BY_ID.get(id)!.name);

  return (
    <div className="fade-in">
      <PageHead emoji="🧭" color="var(--ocean-soft)" title="Country Hop" sub="Travel over land from one country to another. Name the countries in between, using as few as possible!" />
      <div className="quiz">
        <div className="card visual-card">
          <GeoMap map="world" fills={fills} marks={marks} labels={labels} fitIds={fitIds} label="Country Hop map" />
          <div className="legend" style={{ padding: '12px 8px 4px' }}>
            <span><i style={{ background: 'var(--ocean)' }} />Start</span>
            <span><i style={{ background: 'var(--grape)' }} />Destination</span>
            <span><i style={{ background: 'var(--good)' }} />On a shortest route</span>
            <span><i style={{ background: 'var(--sun)' }} />Close</span>
            <span><i style={{ background: 'var(--bad)' }} />Off track</span>
            {state !== 'play' && <span><i style={{ background: 'color-mix(in srgb, var(--ocean) 30%, var(--surface))' }} />Shortest route</span>}
          </div>
        </div>
        <div className="card">
          <div className="hop-route">
            <span className="hop-end start">🚩 {start.name} <SpeakButton text={start.name} lang={langForCountry(start, 'country')} size="sm" /></span>
            <span className="hop-arrow">→ {minBetween} {minBetween === 1 ? 'country' : 'countries'} in between →</span>
            <span className="hop-end end">🏁 {end.name} <SpeakButton text={end.name} lang={langForCountry(end, 'country')} size="sm" /></span>
          </div>

          {state === 'play' ? (
            <>
              <div className="question-text" style={{ marginTop: 18 }}>Which country would you travel through?</div>
              <form className={`type-box ${shake ? 'shake' : ''}`} onSubmit={(e) => { e.preventDefault(); submit(); }}>
                <input ref={inputRef} id="hop-input" className="type-input" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Type a country…" autoComplete="off" spellCheck={false} />
                <button id="hop-submit" className="btn ocean" type="submit">Go</button>
              </form>
              <p className="tiny" style={{ marginTop: 10 }}>Guesses: {guesses.length} / {maxGuesses} · Perfect = {minBetween}. Typos are OK, and you can name them in any order.</p>
              {msg && <div className="feedback close fade-in">{msg}</div>}
              <div className="row" style={{ marginTop: 16 }}>
                <button className="btn ghost small" onClick={giveUp}>🏳️ Show me the route</button>
                <button className="btn ghost small" onClick={() => newPuzzle()}>🔀 New puzzle</button>
              </div>
            </>
          ) : (
            <div className="fade-in" style={{ marginTop: 18 }}>
              {state === 'won' ? (
                <div className={`feedback ${guesses.length === minBetween ? 'good' : 'close'}`}>
                  <span className="big">{guesses.length === minBetween ? '🏆 Perfect route!' : '✅ You made it!'}</span>
                  Your route: <b>{userPath!.map((id) => COUNTRY_BY_ID.get(id)!.name).join(' → ')}</b>
                  <br />Score: <b>{score}</b> / 100
                  {guesses.length > minBetween && <><br />You used {guesses.length} guesses. The shortest needs only {minBetween}.</>}
                </div>
              ) : (
                <div className="feedback bad"><span className="big">🗺️ Here’s the shortest route</span>No worries, now you know it!</div>
              )}
              {(state === 'lost' || guesses.length > minBetween) && (
                <div className="fact"><span className="fact-emoji">🧭</span><span>Shortest route: <b>{optimalNames.join(' → ')}</b> ({minBetween} in between). Other routes of the same length may exist too.</span></div>
              )}
              <div className="row" style={{ marginTop: 16 }}>
                <button id="hop-next" className="btn coral" onClick={() => newPuzzle()}>Next puzzle →</button>
              </div>
            </div>
          )}

          {guesses.length > 0 && (
            <div className="chain" style={{ marginTop: 18 }}>
              {guesses.map((id) => {
                const q = hopQuality(puzzle, id);
                return <span key={id} className="chain-item" style={{ background: `color-mix(in srgb, ${Q_COLOR[q]} 22%, var(--surface))` }}>{COUNTRY_BY_ID.get(id)!.name}</span>;
              })}
            </div>
          )}

          <div style={{ marginTop: 22 }}>
            <OptionGroup<HopLevel> id="hop-level" title="Difficulty" value={level} onChange={(l) => { setLevel(l); newPuzzle(l); }}
              options={[{ value: 'easy', label: '🟢 Easy (1–2 between)' }, { value: 'medium', label: '🟡 Medium (3)' }, { value: 'hard', label: '🔴 Hard (4–5)' }]} />
            {best[`hop:${level}`] !== undefined && <p className="tiny">🏆 Best on {level}: {best[`hop:${level}`]}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
