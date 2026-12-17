import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Globe from '../components/Globe';
import { useProgress } from '../store/progressStore';
import { isLearned, isMastered } from '../engine/srs';
import { COUNTRIES } from '../data/countries';
import { easternDateKey } from '../engine/krillionScoring';

interface Tile {
  to: string;
  emoji: string;
  title: string;
  desc: string;
  bg: string;
  prefix?: string[];
  total?: number;
}

const TILES: Tile[] = [
  { to: '/capitals', emoji: '🏛️', title: 'Capitals', desc: 'World + every continent. Multiple choice or type it.', bg: 'linear-gradient(135deg, hsl(38 95% 58%), hsl(18 90% 58%))', prefix: ['capital:', 'capitalrev:'], total: COUNTRIES.length },
  { to: '/map', emoji: '🗺️', title: 'Map Quiz', desc: 'Find countries & states: World, USA, Mexico, Canada, India.', bg: 'linear-gradient(135deg, hsl(152 60% 42%), hsl(176 65% 38%))', prefix: ['map:world:', 'mapname:world:'], total: COUNTRIES.length },
  { to: '/flags', emoji: '🚩', title: 'Flags', desc: 'Stripes, stars, crescents. Can you name them all?', bg: 'linear-gradient(135deg, hsl(352 80% 60%), hsl(330 70% 55%))', prefix: ['flag:', 'flagrev:'], total: COUNTRIES.length },
  { to: '/rivers', emoji: '🌊', title: 'Rivers', desc: 'The world’s great rivers, with fun facts after every answer.', bg: 'linear-gradient(135deg, hsl(200 85% 50%), hsl(222 75% 52%))', prefix: ['river:'], total: 49 },
  { to: '/krillion', emoji: '🦐', title: 'Krillion Geography', desc: 'Daily timed trivia. The rarer your answer, the more points.', bg: 'linear-gradient(135deg, hsl(256 65% 60%), hsl(285 60% 55%))' },
  { to: '/atlas', emoji: '🔤', title: 'Atlas Duel', desc: 'Country word-chain vs a bot. Last letter → first letter!', bg: 'linear-gradient(135deg, hsl(170 60% 40%), hsl(140 55% 42%))' },
  { to: '/hop', emoji: '🧭', title: 'Country Hop', desc: 'Find the shortest land route between two countries.', bg: 'linear-gradient(135deg, hsl(28 90% 55%), hsl(45 95% 52%))' },
];

export default function Home() {
  const cards = useProgress((s) => s.cards);
  const xp = useProgress((s) => s.xp);
  const streak = useProgress((s) => s.streakDays);
  const daily = useProgress((s) => s.krillionDaily);
  const nav = useNavigate();

  const { due, mastered, learned } = useMemo(() => {
    const now = Date.now();
    const vals = Object.values(cards);
    return { due: vals.filter((c) => c.due <= now).length, mastered: vals.filter((c) => isMastered(c)).length, learned: vals.filter((c) => isLearned(c)).length };
  }, [cards]);

  const tileProgress = (t: Tile) => {
    if (!t.prefix || !t.total) return null;
    // Ring shows % learned (right last time); mastery takes spaced reviews over weeks
    const items = new Set<string>();
    for (const [k, c] of Object.entries(cards)) {
      const p = t.prefix!.find((x) => k.startsWith(x));
      if (p && isLearned(c)) items.add(k.slice(p.length));
    }
    const n = items.size;
    return Math.round((n / t.total) * 100);
  };

  return (
    <div className="fade-in">
      <section className="hero">
        <div>
          <h1>Explore the world, <br />one quiz at a time <span className="wave">🌍</span></h1>
          <p className="hero-lead">
            GeoQuest remembers what you know. Places you miss come back more often, and places you’ve mastered come back less. A few minutes a day turns you into a geography whiz.
          </p>
          <div className="row">
            <button id="hero-review" className="btn coral big" onClick={() => nav(due > 0 ? '/review' : '/capitals')}>
              {due > 0 ? `Review ${due} due ⏰` : 'Start learning 🚀'}
            </button>
            <Link to="/krillion" className="btn ghost big">{daily[easternDateKey()] ? 'Krillion ✓' : 'Daily Krillion 🦐'}</Link>
          </div>
          <div className="hero-stats">
            <div className="hero-stat"><b>🔥 {streak}</b><span>day streak</span></div>
            <div className="hero-stat" title="Got it right the last time it was asked"><b>✅ {learned}</b><span>learned</span></div>
            <div className="hero-stat" title="Remembered across spaced reviews for about 3 weeks"><b>⭐ {mastered}</b><span>mastered</span></div>
            <div className="hero-stat"><b>⚡ {xp}</b><span>XP</span></div>
          </div>
        </div>
        <div className="hero-globe">
          <Globe size={460} autoRotate />
          <span className="tiny" style={{ marginTop: 8 }}>Drag the globe to spin it ✋</span>
        </div>
      </section>

      {due > 0 && (
        <div className="card review-banner">
          <span className="big-emoji">🧠</span>
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: 0 }}>{due} facts are ready for review</h3>
            <span className="muted">Reviewing right before you’d forget is the fastest way to learn.</span>
          </div>
          <Link to="/review" className="btn sun">Review now</Link>
        </div>
      )}

      <h2>Pick your adventure</h2>
      <div className="grid quiz-grid">
        {TILES.map((t) => {
          const p = tileProgress(t);
          return (
            <Link key={t.to} to={t.to} className="quiz-tile" style={{ background: t.bg }} id={`tile-${t.to.slice(1)}`}>
              <span className="tile-blob" /><span className="tile-blob b2" />
              <div style={{ position: 'relative' }}>
                <span className="tile-emoji">{t.emoji}</span>
                <h3>{t.title}</h3>
                <p>{t.desc}</p>
              </div>
              <div className="tile-foot" style={{ position: 'relative' }}>
                <span>Play →</span>
                {p !== null && <span className="mini-ring" style={{ '--p': p } as React.CSSProperties} data-label={`${p}%`} title={`${p}% learned`} />}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
