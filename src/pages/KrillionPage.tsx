import { useEffect, useMemo, useRef, useState } from 'react';
import { ALL_PLACE_NAMES, K_CATEGORY_META, type KPrompt } from '../data/krillion';
import { matchAmong, normalize } from '../engine/fuzzy';
import {
  K_PACK_COUNT, K_ROUND_SIZE, K_SECONDS, K_TIER_META, dailyRound, easternDateKey, finalPoints, packRound, tierOf,
} from '../engine/krillionScoring';
import { useProgress, type KRoundResult } from '../store/progressStore';
import { sfx, celebrate } from '../lib/fx';
import { PageHead } from '../components/Setup';

type Game = { kind: 'daily' | 'pack'; id: string | number; prompts: KPrompt[] };

export default function KrillionPage() {
  const [game, setGame] = useState<Game | null>(null);
  const [viewResult, setViewResult] = useState<{ res: KRoundResult; prompts: KPrompt[]; title: string } | null>(null);
  const daily = useProgress((s) => s.krillionDaily);
  const packs = useProgress((s) => s.krillionPacks);
  const today = easternDateKey();
  const todayRes = daily[today];

  if (game) {
    return (
      <KrillionRound
        key={`${game.kind}-${game.id}`}
        game={game}
        onDone={(res) => {
          setViewResult({ res, prompts: game.prompts, title: game.kind === 'daily' ? `Daily Dive · ${today}` : `Pack #${game.id}` });
          setGame(null);
        }}
        onQuit={() => setGame(null)}
      />
    );
  }
  if (viewResult) {
    return <KrillionResults {...viewResult} onBack={() => setViewResult(null)} />;
  }

  return (
    <div className="fade-in k-wrap" style={{ maxWidth: 980 }}>
      <PageHead emoji="🦐" color="var(--grape-soft)" title="Krillion Geography" sub="Name a valid answer before time runs out. The rarer your answer, the more points you score!" />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        <div className="card k-ocean">
          <Bubbles />
          <span className="k-cat">🐋 Daily Dive</span>
          <h2 style={{ marginTop: 12 }}>Today’s 7 prompts</h2>
          <p className="muted">Same prompts for everyone today. Resets at midnight Eastern Time.</p>
          {todayRes ? (
            <>
              <p style={{ fontSize: '1.6rem', fontFamily: 'var(--font-display)', margin: '8px 0' }}>{todayRes.score} / 700</p>
              <button className="btn sun" onClick={() => setViewResult({ res: todayRes, prompts: dailyRound(today), title: `Daily Dive · ${today}` })}>See my results</button>
            </>
          ) : (
            <button id="start-daily" className="btn sun big" onClick={() => setGame({ kind: 'daily', id: today, prompts: dailyRound(today) })}>Dive in 🌊</button>
          )}
        </div>
        <div className="card">
          <h3>How to play</h3>
          <ul style={{ paddingLeft: 18, margin: 0, lineHeight: 1.8 }}>
            <li><b>7 prompts</b>, <b>{K_SECONDS} seconds</b> each.</li>
            <li>Type <b>any valid answer</b>. Wrong guesses just let you try again.</li>
            <li>Obvious answers score little: 🦠 Plankton.</li>
            <li>Rare picks score big: 🐙 Deep Cut, up to 🐋 <b>One in a Krillion</b> (100 pts + fun fact).</li>
            <li>Running out of time scores 0. Typos are OK!</li>
          </ul>
        </div>
      </div>

      <div className="card" style={{ marginTop: 22 }}>
        <div className="row" style={{ marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>Practice packs</h3>
          <span className="tiny">Numbered rounds you can replay any time</span>
        </div>
        <div className="k-packs">
          {Array.from({ length: K_PACK_COUNT }, (_, i) => i + 1).map((n) => (
            <button key={n} id={`pack-${n}`} className={`k-pack ${packs[n] ? 'played' : ''}`} onClick={() => setGame({ kind: 'pack', id: n, prompts: packRound(n) })}>
              <span>#{n}<small>{packs[n] ? `${packs[n].score} pts` : 'new'}</small></span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Bubbles() {
  const bubbles = useMemo(
    () => Array.from({ length: 12 }, () => ({ left: Math.random() * 100, size: 6 + Math.random() * 18, dur: 6 + Math.random() * 8, delay: -Math.random() * 10 })),
    [],
  );
  return (
    <div className="k-bubbles" aria-hidden>
      {bubbles.map((b, i) => (
        <span key={i} style={{ left: `${b.left}%`, width: b.size, height: b.size, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }} />
      ))}
    </div>
  );
}

function Timer({ left }: { left: number }) {
  const r = 28;
  const c = 2 * Math.PI * r;
  const frac = left / K_SECONDS;
  const color = left <= 5 ? 'var(--coral)' : left <= 10 ? 'var(--sun)' : 'white';
  return (
    <div className="k-timer">
      <svg width="64" height="64">
        <circle cx="32" cy="32" r={r} stroke="rgba(255,255,255,0.2)" strokeWidth="6" fill="none" />
        <circle cx="32" cy="32" r={r} stroke={color} strokeWidth="6" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} strokeLinecap="round" style={{ transition: 'stroke-dashoffset 0.25s linear' }} />
      </svg>
      <b style={{ color }}>{Math.ceil(left)}</b>
    </div>
  );
}

function KrillionRound({ game, onDone, onQuit }: { game: Game; onDone: (r: KRoundResult) => void; onQuit: () => void }) {
  const recordK = useProgress((s) => s.recordKrillion);
  const [idx, setIdx] = useState(0);
  const [left, setLeft] = useState(K_SECONDS);
  const [val, setVal] = useState('');
  const [shake, setShake] = useState(false);
  const [msg, setMsg] = useState('');
  const [answers, setAnswers] = useState<KRoundResult['answers']>([]);
  const [reveal, setReveal] = useState<{ index: number; points: number } | null>(null);
  const [sel, setSel] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const prompt = game.prompts[idx];
  const deadline = useRef(Date.now() + K_SECONDS * 1000);

  useEffect(() => {
    deadline.current = Date.now() + K_SECONDS * 1000;
    setLeft(K_SECONDS);
    inputRef.current?.focus();
  }, [idx]);

  useEffect(() => {
    if (reveal) return;
    const t = setInterval(() => {
      const l = Math.max(0, (deadline.current - Date.now()) / 1000);
      setLeft(l);
      if (l <= 5 && l > 0 && Math.abs(l - Math.round(l)) < 0.13) sfx.tick();
      if (l <= 0) {
        clearInterval(t);
        sfx.wrong();
        setReveal({ index: -1, points: 0 });
        setAnswers((a) => [...a, { promptId: prompt.id, answer: null, points: 0 }]);
      }
    }, 120);
    return () => clearInterval(t);
  }, [reveal, prompt.id]);

  const suggestions = useMemo(() => {
    const n = normalize(val);
    if (n.length < 2) return [];
    return ALL_PLACE_NAMES.filter((p) => normalize(p).startsWith(n)).slice(0, 6);
  }, [val]);

  const submit = (text: string) => {
    if (reveal || !text.trim()) return;
    const m = matchAmong(text, prompt.answers, ALL_PLACE_NAMES);
    if (m.index < 0) {
      sfx.wrong();
      setShake(true);
      setMsg(`“${text}” isn’t a valid answer. Keep trying!`);
      setTimeout(() => setShake(false), 400);
      setVal('');
      return;
    }
    const pts = finalPoints(prompt, m.index);
    if (pts >= 100) {
      sfx.big();
      celebrate(0.8);
    } else sfx.correct();
    setReveal({ index: m.index, points: pts });
    setAnswers((a) => [...a, { promptId: prompt.id, answer: prompt.answers[m.index].name, points: pts }]);
    setMsg('');
    setVal('');
  };

  const next = () => {
    if (idx + 1 >= game.prompts.length) {
      const res: KRoundResult = { score: answers.reduce((s, a) => s + a.points, 0), answers, at: Date.now() };
      recordK(game.kind, game.id, res);
      onDone(res);
    } else {
      setIdx(idx + 1);
      setReveal(null);
      setSel(-1);
    }
  };

  useEffect(() => {
    if (!reveal) return;
    const h = (e: KeyboardEvent) => e.key === 'Enter' && next();
    const t = setTimeout(() => window.addEventListener('keydown', h), 300);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', h);
    };
  });

  const meta = K_CATEGORY_META[prompt.category];
  const score = answers.reduce((s, a) => s + a.points, 0);
  const others = [...prompt.answers].map((a, i) => ({ ...a, pts: finalPoints(prompt, i), i })).sort((a, b) => b.pts - a.pts);

  return (
    <div className="k-wrap fade-in">
      <div className="card k-ocean" style={{ minHeight: 440 }}>
        <Bubbles />
        <div className="row">
          <div className="k-dots">
            {game.prompts.map((_, i) => <i key={i} className={i < idx || (i === idx && reveal) ? 'done' : i === idx ? 'cur' : ''} />)}
          </div>
          <span className="spacer" />
          <b style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>{score} {score === 1 ? 'pt' : 'pts'}</b>
          {!reveal && <Timer left={left} />}
        </div>
        <div style={{ marginTop: 18 }}>
          <span className="k-cat">{meta.emoji} {prompt.category}</span>
        </div>
        <div className="k-prompt" id="k-prompt">{prompt.text}</div>

        {!reveal ? (
          <>
            <form className={`k-input-wrap ${shake ? 'shake' : ''}`} onSubmit={(e) => { e.preventDefault(); submit(sel >= 0 && suggestions[sel] ? suggestions[sel] : val); setSel(-1); }}>
              <div className="type-box">
                <input
                  ref={inputRef}
                  id="k-input"
                  className="type-input"
                  value={val}
                  onChange={(e) => { setVal(e.target.value); setSel(-1); }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(suggestions.length - 1, s + 1)); }
                    if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(-1, s - 1)); }
                  }}
                  placeholder="Type an answer…"
                  autoComplete="off"
                  spellCheck={false}
                />
                <button className="btn sun" type="submit">Go</button>
              </div>
              {suggestions.length > 0 && (
                <div className="suggest">
                  {suggestions.map((s, i) => (
                    <button type="button" key={s} className={i === sel ? 'on' : ''} onClick={() => submit(s)}>{s}</button>
                  ))}
                </div>
              )}
            </form>
            <p className="muted" style={{ marginTop: 12, minHeight: 24, position: 'relative' }}>{msg}</p>
          </>
        ) : (
          <div className="k-reveal fade-in">
            {reveal.index >= 0 ? (
              <>
                <div className="k-tier" style={{ background: `color-mix(in srgb, ${K_TIER_META[tierOf(reveal.points)].color} 35%, transparent)` }}>
                  <span className="t-emoji">{K_TIER_META[tierOf(reveal.points)].emoji}</span>
                  <span className="t-name">{tierOf(reveal.points)}</span>
                  <span className="t-pts">{prompt.answers[reveal.index].name} · +{reveal.points}</span>
                </div>
                {reveal.points >= 75 && <p style={{ marginTop: 14, fontWeight: 700 }}>💡 {prompt.answers[reveal.index].fact}</p>}
              </>
            ) : (
              <div className="k-tier"><span className="t-emoji">⏰</span><span className="t-name">Time’s up!</span><span className="t-pts">+0</span></div>
            )}
            <p className="muted" style={{ marginTop: 14, marginBottom: 4 }}>Other answers (and their points):</p>
            <div className="k-others">
              {others.slice(0, 14).map((o) => (
                <span key={o.name} style={o.i === reveal.index ? { background: 'var(--sun)', color: 'hsl(30 60% 18%)' } : undefined}>{o.name} {o.pts}</span>
              ))}
              {others.length > 14 && <span>+{others.length - 14} more</span>}
            </div>
            <button id="k-next" className="btn sun" style={{ marginTop: 18, position: 'relative' }} onClick={next}>
              {idx + 1 >= K_ROUND_SIZE ? 'See results 🐋' : 'Next prompt →'}
            </button>
          </div>
        )}
      </div>
      <button className="btn ghost small" style={{ marginTop: 14 }} onClick={onQuit}>✕ Quit round</button>
    </div>
  );
}

function KrillionResults({ res, prompts, title, onBack }: { res: KRoundResult; prompts: KPrompt[]; title: string; onBack: () => void }) {
  const grid = res.answers.map((a) => (a.answer ? K_TIER_META[tierOf(a.points)].emoji : '⬛')).join('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (res.score >= 400) celebrate(1.2);
  }, [res.score]);
  const share = async () => {
    const text = `🌍 Krillion Geography: ${title}\n${grid}\n${res.score}/700`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      /* ignore */
    }
  };
  return (
    <div className="k-wrap fade-in">
      <div className="card k-ocean" style={{ textAlign: 'center' }}>
        <Bubbles />
        <span className="k-cat">{title}</span>
        <h1 style={{ marginTop: 16, position: 'relative' }}>{res.score} <span style={{ fontSize: '0.5em', opacity: 0.8 }}>/ 700</span></h1>
        <div className="k-results-grid">{grid}</div>
        <button className="btn sun" onClick={share} style={{ position: 'relative' }}>{copied ? 'Copied! ✅' : 'Share result 📋'}</button>
      </div>
      <div className="card" style={{ marginTop: 18 }}>
        {res.answers.map((a, i) => {
          const p = prompts.find((x) => x.id === a.promptId) ?? prompts[i];
          return (
            <div key={i} className="row" style={{ padding: '10px 0', borderBottom: i < res.answers.length - 1 ? '1px solid var(--line)' : 0 }}>
              <span style={{ fontSize: '1.4rem' }}>{a.answer ? K_TIER_META[tierOf(a.points)].emoji : '⏰'}</span>
              <span style={{ flex: 1, minWidth: 200 }}><b>{p?.text}</b><br /><span className="muted">{a.answer ?? 'No answer'}</span></span>
              <b>+{a.points}</b>
            </div>
          );
        })}
      </div>
      <button className="btn ocean" style={{ marginTop: 16 }} onClick={onBack}>← Back to Krillion</button>
    </div>
  );
}
