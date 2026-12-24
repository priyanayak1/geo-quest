import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Question } from '../engine/quizBuilder';
import { matchAnswer, type MatchStatus } from '../engine/fuzzy';
import { useProgress } from '../store/progressStore';
import { sfx, celebrate } from '../lib/fx';
import GeoMap, { type MarkState } from './GeoMap';
import Globe from './Globe';
import Flag from './Flag';
import SpeakButton from './SpeakButton';
import { canSpeak, speak, stopSpeaking } from '../lib/speech';
import { countriesIn } from '../data/countries';

interface Props {
  title: string;
  quizKey: string;
  questions: Question[];
  onExit: () => void;
  onRestart: (onlyKeys?: string[]) => void;
}

type Outcome = { status: MatchStatus; given?: string; tries?: number };

const MAX_CLICK_TRIES = 3;

function gradeFor(q: Question, o: Outcome, ms: number): 0 | 3 | 4 | 5 {
  if (o.status === 'wrong') return 0;
  if (q.mode === 'click') return (o.tries ?? 1) === 1 ? 5 : 3;
  if (o.status === 'close') return 3;
  if (q.mode === 'type') return 5;
  return ms < 5000 ? 5 : 4;
}

export default function QuizRunner({ title, quizKey, questions, onExit, onRestart }: Props) {
  const record = useProgress((s) => s.recordAnswer);
  const finish = useProgress((s) => s.finishSession);
  const autoSpeak = useProgress((s) => !!s.settings.autoSpeak);
  const updateSettings = useProgress((s) => s.updateSettings);

  // Queue holds indices into `questions`; missed questions get re-queued once.
  const [queue, setQueue] = useState<number[]>(() => questions.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [first, setFirst] = useState<Record<string, boolean>>({});
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [inFollowUp, setInFollowUp] = useState(false);
  const [followOutcome, setFollowOutcome] = useState<Outcome | null>(null);
  const [clickTries, setClickTries] = useState<string[]>([]);
  const [doneIds, setDoneIds] = useState<Record<string, MarkState>>({});
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const startedAt = useRef(Date.now());

  const base = questions[queue[pos]];
  const q = inFollowUp && base?.followUp ? base.followUp : base;
  const activeOutcome = inFollowUp ? followOutcome : outcome;
  const answered = !!activeOutcome;
  const canAdvance = answered && (inFollowUp || !(base.followUp && outcome && outcome.status !== 'wrong'));

  useEffect(() => {
    startedAt.current = Date.now();
    stopSpeaking();
    if (autoSpeak && q?.speakPrompt) speak(q.speakPrompt, { lang: q.speakPromptLang });
  }, [pos, inFollowUp, autoSpeak, q?.speakPrompt, q?.speakPromptLang]);

  useEffect(() => {
    if (autoSpeak && activeOutcome && q?.answer && q.answer !== q.speakPrompt) {
      speak(q.answer, { lang: q.speakAnswerLang });
    }
  }, [autoSpeak, activeOutcome, q?.answer, q?.speakPrompt, q?.speakAnswerLang]);

  useEffect(() => () => stopSpeaking(), []);

  const submit = useCallback(
    (o: Outcome) => {
      if (!q || answered) return;
      const grade = gradeFor(q, o, Date.now() - startedAt.current);
      record(q.key, grade);
      if (o.status === 'wrong') {
        sfx.wrong();
        setStreak(0);
      } else {
        if (o.status === 'close') sfx.close();
        else sfx.correct();
        setStreak((s) => {
          if ((s + 1) % 5 === 0) celebrate(0.5);
          return s + 1;
        });
      }
      if (inFollowUp) {
        setFollowOutcome(o);
        setFirst((f) => (q.key in f ? f : { ...f, [q.key]: o.status !== 'wrong' }));
      } else {
        setOutcome(o);
        setFirst((f) => (q.key in f ? f : { ...f, [q.key]: o.status !== 'wrong' }));
        const isMapClick = base.visual?.kind === 'map' && base.mode === 'click';
        if (isMapClick) {
          const target = (base.visual as { target?: string }).target!;
          setDoneIds((d) => ({ ...d, [target]: o.status === 'wrong' ? 'miss' : 'done' }));
        }
        // Re-ask a missed question once at the end, except on click-the-map rounds,
        // where the missed area would be the only uncoloured one left (a giveaway).
        if (!isMapClick && o.status === 'wrong' && !queue.slice(pos + 1).includes(queue[pos]) && queue.filter((x) => x === queue[pos]).length < 2) {
          setQueue((qq) => [...qq, qq[pos]]);
        }
      }
    },
    [q, answered, record, inFollowUp, base, queue, pos],
  );

  const next = useCallback(() => {
    if (!answered) return;
    if (!inFollowUp && base.followUp && outcome && outcome.status !== 'wrong') {
      setInFollowUp(true);
      return;
    }
    setOutcome(null);
    setFollowOutcome(null);
    setInFollowUp(false);
    setClickTries([]);
    if (pos + 1 >= queue.length) setFinished(true);
    else setPos(pos + 1);
  }, [answered, inFollowUp, base, outcome, pos, queue.length]);

  // Enter = next
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && answered && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [answered, next]);

  // Summary bookkeeping
  const results = useMemo(() => {
    const keys = Object.keys(first);
    const right = keys.filter((k) => first[k]).length;
    return { right, total: keys.length, pct: keys.length ? Math.round((right / keys.length) * 100) : 0 };
  }, [first]);

  useEffect(() => {
    if (finished) {
      finish(quizKey, results.pct);
      if (results.pct >= 80) {
        sfx.big();
        celebrate(1.4);
      }
    }
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  if (finished) {
    const missed = questions.filter((x) => first[x.key] === false || (x.followUp && first[x.followUp.key] === false));
    const missedLabels = questions.flatMap((x) => {
      const out: string[] = [];
      if (first[x.key] === false) out.push(x.answer);
      if (x.followUp && first[x.followUp.key] === false) out.push(`${x.answer} → ${x.followUp.answer}`);
      return out;
    });
    return (
      <div className="card summary fade-in">
        <h2>{results.pct >= 90 ? 'Geography genius! 🏆' : results.pct >= 70 ? 'Great job! 🌟' : results.pct >= 40 ? 'Nice work, keep going! 🚀' : 'Every expert started somewhere 🌱'}</h2>
        <div className="score-ring" style={{ '--p': results.pct } as React.CSSProperties}>
          <div>{results.pct}%</div>
        </div>
        <p className="muted">
          You got <b>{results.right}</b> of <b>{results.total}</b> right on the first try. GeoQuest will bring back the ones you missed sooner, so they stick.
        </p>
        {missedLabels.length > 0 && (
          <>
            <h3>Practice these 🎯</h3>
            <div className="missed-list">{missedLabels.map((m) => <span key={m}>{m}</span>)}</div>
          </>
        )}
        <div className="row" style={{ justifyContent: 'center' }}>
          {missed.length > 0 && <button id="practice-missed" className="btn coral" onClick={() => onRestart(missed.map((m) => m.key))}>Practice missed ({missed.length})</button>}
          <button id="play-again" className="btn ocean" onClick={() => onRestart()}>Play again</button>
          <button className="btn ghost" onClick={onExit}>Change quiz</button>
        </div>
      </div>
    );
  }

  if (!q) return null;

  // ---- visual ----
  let visual: React.ReactNode = null;
  const v = q.visual ?? base.visual;
  if (v?.kind === 'globe') {
    visual = <div style={{ display: 'grid', placeItems: 'center', padding: 12 }}><Globe size={400} focusId={v.countryId} /></div>;
  } else if (v?.kind === 'flag') {
    visual = <Flag iso2={v.iso2} big />;
  } else if (v?.kind === 'river') {
    visual = <GeoMap map="world" riverId={v.riverId} label="River map" />;
  } else if (v?.kind === 'map') {
    const marks: Record<string, MarkState> = { ...doneIds };
    let onPick: ((id: string) => void) | undefined;
    if (base.mode === 'click' && base.visual?.kind === 'map') {
      const target = base.visual.target!;
      for (const id of clickTries) marks[id] = 'miss';
      if (outcome) {
        marks[target] = outcome.status === 'wrong' ? 'reveal' : 'ok';
      } else {
        delete marks[target];
        onPick = (id) => {
          if (id === target) {
            submit({ status: 'exact', tries: clickTries.length + 1 });
          } else if (!clickTries.includes(id)) {
            const tries = [...clickTries, id];
            setClickTries(tries);
            sfx.wrong();
            if (tries.length >= MAX_CLICK_TRIES) submit({ status: 'wrong', tries: tries.length });
          }
        };
      }
    } else {
      const hl = (base.visual?.kind === 'map' && base.visual.highlight) || v.highlight;
      if (hl) marks[hl] = outcome && !inFollowUp ? (outcome.status === 'wrong' ? 'miss' : 'ok') : 'hl';
    }
    const focus = base.visual?.kind === 'map' ? base.visual.highlight ?? (outcome ? base.visual.target : undefined) : undefined;
    const cont = base.visual?.kind === 'map' ? base.visual.continent : undefined;
    const clickable = v.map === 'world' && cont && cont !== 'World' ? new Set(countriesIn(cont).map((c) => c.id)) : undefined;
    visual = <GeoMap map={v.map} continent={cont} clickable={clickable} marks={marks} onPick={onPick} focusId={focus} label={title} />;
  }

  const progressPct = (pos / queue.length) * 100;

  return (
    <div className={`quiz fade-in ${visual ? '' : 'full'}`}>
      {visual && <div className="card visual-card">{visual}</div>}
      <div className="card">
        <div className="quiz-meta">
          <span>{title}</span>
          <span>{pos + 1} / {queue.length}{streak >= 3 ? ` · 🔥 ${streak}` : ''}</span>
        </div>
        <div className="progress-bar" style={{ marginBottom: 20 }}><div style={{ width: `${progressPct}%` }} /></div>

        <div className="question-text" id="question-text">
          <span>{q.text}</span>
          {q.speakPrompt && <SpeakButton text={q.speakPrompt} lang={q.speakPromptLang} />}
        </div>

        {q.mode === 'mcq' && <Choices key={q.key} q={q} outcome={activeOutcome} onPick={(c) => submit({ status: c === q.answer ? 'exact' : 'wrong', given: c })} />}
        {q.mode === 'type' && <TypeAnswer key={q.key} q={q} outcome={activeOutcome} onSubmit={submit} />}
        {q.mode === 'click' && !answered && (
          <p className="muted">
            Click it on the map! {clickTries.length > 0 && <b style={{ color: 'var(--bad)' }}>Not quite: {MAX_CLICK_TRIES - clickTries.length} {MAX_CLICK_TRIES - clickTries.length === 1 ? 'try' : 'tries'} left.</b>}
            <br />
            <span className="tiny">Tip: scroll or pinch to zoom, drag to pan. Tiny countries show up as dots.</span>
          </p>
        )}

        {activeOutcome && <Feedback q={q} o={activeOutcome} />}
        {activeOutcome && q.fact && (
          <div className="fact fade-in"><span className="fact-emoji">{v?.kind === 'river' ? '🐟' : '💡'}</span><span>{q.fact}</span></div>
        )}

        {answered && (
          <div className="row" style={{ marginTop: 18 }}>
            <button id="next-btn" className="btn ocean" autoFocus onClick={next}>
              {!canAdvance ? 'Guess the capital →' : pos + 1 >= queue.length ? 'See results 🎉' : 'Next →'}
            </button>
            <span className="kbd-hint">or press <kbd>Enter</kbd></span>
          </div>
        )}
        <div className="row" style={{ marginTop: 22 }}>
          <button className="btn ghost small" onClick={onExit}>✕ Quit</button>
          {!answered && q.mode !== 'click' && (
            <button className="btn ghost small" onClick={() => submit({ status: 'wrong' })}>🤷 I don’t know</button>
          )}
          {!answered && q.mode === 'click' && (
            <button className="btn ghost small" onClick={() => submit({ status: 'wrong', tries: MAX_CLICK_TRIES })}>🤷 Show me</button>
          )}
          {canSpeak() && (
            <button
              type="button"
              className={`btn ghost small ${autoSpeak ? 'active-toggle' : ''}`}
              style={{ marginLeft: 'auto' }}
              onClick={() => updateSettings({ autoSpeak: !autoSpeak })}
              title="Automatically read out place names"
            >
              {autoSpeak ? '🔊 Auto-pronounce: On' : '🔈 Auto-pronounce: Off'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Feedback({ q, o }: { q: Question; o: Outcome }) {
  if (o.status === 'exact') {
    return (
      <div className="feedback good fade-in">
        <span className="big">✅ Correct!</span>
        {q.mode === 'click' && (o.tries ?? 1) > 1 ? `Found it on try ${o.tries}. ` : 'Nice one. '}
        <SpeakButton text={q.answer} lang={q.speakAnswerLang} label={q.answer} size="sm" />
      </div>
    );
  }
  if (o.status === 'close') {
    return (
      <div className="feedback close fade-in">
        <span className="big">✅ Accepted!</span>
        Close enough. It’s spelled <b>{q.answer}</b>. <SpeakButton text={q.answer} lang={q.speakAnswerLang} size="sm" />
      </div>
    );
  }
  return (
    <div className="feedback bad fade-in">
      <span className="big">❌ Not quite</span>
      {o.given ? <>You said <b>{o.given}</b>. </> : null}
      The answer is <b>{q.answer}</b> <SpeakButton text={q.answer} lang={q.speakAnswerLang} size="sm" />.{q.mode === 'click' ? ' It’s flashing on the map. Added to your practice list.' : ' We’ll bring this one back soon.'}
    </div>
  );
}

function Choices({ q, outcome, onPick }: { q: Question; outcome: Outcome | null; onPick: (c: string) => void }) {
  const choices = q.choices ?? [];
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (outcome) return;
      const n = Number(e.key);
      if (n >= 1 && n <= choices.length) onPick(choices[n - 1]);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [choices, outcome, onPick]);

  return (
    <div className="choices">
      {choices.map((c, i) => {
        let cls = 'choice';
        if (outcome) {
          if (c === q.answer) cls += ' correct';
          else if (c === outcome.given) cls += ' wrong';
          else cls += ' dim';
        }
        const flag = q.choiceFlags?.[i];
        if (flag) {
          return (
            <button key={c} id={`choice-${i + 1}`} className={`${cls} flag-choice`} disabled={!!outcome} onClick={() => onPick(c)} aria-label={`Flag option ${i + 1}`}>
              <span className={`fi fi-${flag}`} />
              {outcome && <div style={{ marginTop: 6, fontSize: '0.85rem' }}>{c}</div>}
            </button>
          );
        }
        return (
          <div key={c} className="choice-wrap">
            <button id={`choice-${i + 1}`} className={cls} disabled={!!outcome} onClick={() => onPick(c)} aria-label={c}>
              <span className="key">{i + 1}</span><span className="choice-label">{c}</span>
            </button>
            <SpeakButton text={c} lang={q.choiceLangs?.[i]} size="sm" className="choice-speak" />
          </div>
        );
      })}
    </div>
  );
}

function TypeAnswer({ q, outcome, onSubmit }: { q: Question; outcome: Outcome | null; onSubmit: (o: Outcome) => void }) {
  const [val, setVal] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  const go = () => {
    if (!val.trim() || outcome) return;
    const r = matchAnswer(val, q.accepted, q.competitors);
    onSubmit({ status: r.status, given: val.trim() });
  };
  return (
    <form className="type-box" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <input
        ref={ref}
        id="answer-input"
        className="type-input"
        value={val}
        onChange={(e) => setVal(e.target.value)}
        placeholder="Type your answer…"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        disabled={!!outcome}
      />
      {!outcome && <button className="btn ocean" type="submit" id="submit-answer">Check</button>}
    </form>
  );
}
