import { useMemo, useRef, useState } from 'react';
import { useProgress } from '../store/progressStore';
import { isLearned, isMastered, strength, shuffle } from '../engine/srs';
import { labelForKey, questionFromKey } from '../engine/quizBuilder';
import { COUNTRIES, CONTINENTS, CONTINENT_META } from '../data/countries';
import { SUBDIVISIONS, REGIONS, type RegionKey } from '../data/subdivisions';
import { RIVERS } from '../data/rivers';
import GeoMap from '../components/GeoMap';
import QuizRunner from '../components/QuizRunner';
import { PageHead, OptionGroup } from '../components/Setup';

function strengthColor(s: number): string {
  if (s <= 0) return '';
  if (s < 0.3) return 'hsl(8 85% 72%)';
  if (s < 0.6) return 'hsl(43 95% 62%)';
  if (s < 0.9) return 'hsl(110 50% 58%)';
  return 'hsl(152 60% 38%)';
}

export function ReviewPage() {
  const cards = useProgress((s) => s.cards);
  const [session, setSession] = useState<{ id: number; keys: string[] } | null>(null);
  const dueKeys = useMemo(() => {
    const now = Date.now();
    return Object.entries(cards).filter(([, c]) => c.due <= now).sort((a, b) => strength(a[1]) - strength(b[1])).map(([k]) => k);
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  const questions = useMemo(() => (session ? shuffle(session.keys.slice(0, 20)).map(questionFromKey).filter((q) => q !== null) : []), [session]);

  if (session && questions.length) {
    return <QuizRunner key={session.id} title="Smart review" quizKey="review" questions={questions} onExit={() => setSession(null)} onRestart={(keys) => setSession({ id: Date.now(), keys: keys ?? dueKeys })} />;
  }
  return (
    <div className="fade-in">
      <PageHead emoji="🧠" color="var(--sun-soft)" title="Smart Review" sub="A mix of everything you’re about to forget, from every quiz." />
      <div className="card summary">
        {dueKeys.length ? (
          <>
            <h2>{dueKeys.length} facts ready</h2>
            <p className="muted">We’ll review up to 20 at a time, weakest first.</p>
            <button id="start-review" className="btn coral big" onClick={() => setSession({ id: Date.now(), keys: dueKeys })}>Start review 🚀</button>
          </>
        ) : (
          <>
            <h2>All caught up! 🎉</h2>
            <p className="muted">Nothing is due right now. Play a quiz to learn something new.</p>
          </>
        )}
      </div>
    </div>
  );
}

export default function ProgressPage() {
  const s = useProgress();
  const [mapView, setMapView] = useState<'world' | RegionKey>('world');
  const [importMsg, setImportMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const fills = useMemo(() => {
    const f: Record<string, string> = {};
    if (mapView === 'world') {
      for (const c of COUNTRIES) {
        const keys = [`capital:${c.id}`, `map:world:${c.id}`, `mapname:world:${c.id}`, `flag:${c.id}`].filter((k) => s.cards[k]);
        if (!keys.length) continue;
        const avg = keys.reduce((a, k) => a + strength(s.cards[k]), 0) / keys.length;
        const col = strengthColor(Math.max(avg, 0.01));
        if (col) f[c.id] = col;
      }
    } else {
      for (const u of SUBDIVISIONS[mapView]) {
        const keys = [`map:${mapView}:${u.id}`, `mapname:${mapView}:${u.id}`, `statecap:${mapView}:${u.id}`].filter((k) => s.cards[k]);
        if (!keys.length) continue;
        const avg = keys.reduce((a, k) => a + strength(s.cards[k]), 0) / keys.length;
        const col = strengthColor(Math.max(avg, 0.01));
        if (col) f[u.id] = col;
      }
    }
    return f;
  }, [s.cards, mapView]);

  const bars = useMemo(() => {
    // Each bar: % learned (got it right last time) and % mastered (solid across ~3 weeks of reviews)
    // An item counts if any of its quiz formats (e.g. country→capital or capital→country) qualifies
    const pcts = (items: string[][]) => ({
      learned: Math.round((items.filter((ks) => ks.some((k) => isLearned(s.cards[k]))).length / items.length) * 100),
      pct: Math.round((items.filter((ks) => ks.some((k) => isMastered(s.cards[k]))).length / items.length) * 100),
    });
    const ids = (prefix: string, list: { id: string }[]) => list.map((x) => prefix.split('|').map((p) => p + x.id));
    return [
      { label: '🏛️ Capitals', ...pcts(ids('capital:|capitalrev:', COUNTRIES)), color: 'var(--sun)' },
      { label: '🗺️ World map', ...pcts(ids('map:world:|mapname:world:', COUNTRIES)), color: 'var(--leaf)' },
      { label: '🚩 Flags', ...pcts(ids('flag:|flagrev:', COUNTRIES)), color: 'var(--coral)' },
      { label: '🌊 Rivers', ...pcts(ids('river:', RIVERS)), color: 'var(--ocean)' },
      ...(Object.keys(REGIONS) as RegionKey[]).map((k) => ({ label: `${REGIONS[k].emoji} ${REGIONS[k].name}`, ...pcts(ids(`map:${k}:|mapname:${k}:`, SUBDIVISIONS[k])), color: REGIONS[k].color })),
      ...CONTINENTS.map((c) => ({
        label: `${CONTINENT_META[c].emoji} ${c} capitals`,
        ...pcts(ids('capital:|capitalrev:', COUNTRIES.filter((x) => x.continent === c))),
        color: CONTINENT_META[c].color,
      })),
    ];
  }, [s.cards]);

  const trouble = useMemo(
    () => Object.entries(s.cards).filter(([, c]) => c.lapses > 0).sort((a, b) => b[1].lapses - a[1].lapses || strength(a[1]) - strength(b[1])).slice(0, 16),
    [s.cards],
  );

  const mastered = Object.values(s.cards).filter((c) => isMastered(c)).length;
  const learned = Object.values(s.cards).filter((c) => isLearned(c)).length;
  const accuracy = s.answered ? Math.round((s.correct / s.answered) * 100) : 0;

  const doExport = () => {
    const blob = new Blob([s.exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `geoquest-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const doImport = async (f: File) => {
    const ok = s.importData(await f.text());
    setImportMsg(ok ? '✅ Progress imported!' : '❌ That file doesn’t look like a GeoQuest export.');
  };

  return (
    <div className="fade-in">
      <PageHead emoji="📈" color="var(--leaf-soft)" title="My Progress" sub="Everything GeoQuest remembers about what you know." />
      <div className="grid stat-grid" style={{ marginBottom: 22 }}>
        <div className="card big-stat"><b>🔥 {s.streakDays}</b><span className="muted">day streak</span></div>
        <div className="card big-stat"><b>⚡ {s.xp}</b><span className="muted">XP earned</span></div>
        <div className="card big-stat" title="Learned = right the last time it was asked. Mastered = remembered across spaced reviews for about 3 weeks."><b>✅ {learned} · ⭐ {mastered}</b><span className="muted">learned · mastered</span></div>
        <div className="card big-stat"><b>🎯 {accuracy}%</b><span className="muted">accuracy ({s.answered} answers)</span></div>
      </div>

      <div className="quiz" style={{ marginBottom: 22 }}>
        <div className="card visual-card">
          <div style={{ padding: '6px 8px 12px' }}>
            <OptionGroup<'world' | RegionKey> id="pmap" title="Mastery map" value={mapView} onChange={setMapView}
              options={[{ value: 'world', label: '🌍 World' }, ...(Object.keys(REGIONS) as RegionKey[]).map((k) => ({ value: k as 'world' | RegionKey, label: `${REGIONS[k].emoji} ${REGIONS[k].name}` }))]} />
          </div>
          <GeoMap map={mapView} fills={fills} label="Mastery map" />
          <div className="legend" style={{ padding: '12px 8px 4px' }}>
            <span><i style={{ background: 'var(--land)' }} />Not started</span>
            <span><i style={{ background: 'hsl(8 85% 72%)' }} />Learning</span>
            <span><i style={{ background: 'hsl(43 95% 62%)' }} />Getting there</span>
            <span><i style={{ background: 'hsl(110 50% 58%)' }} />Strong</span>
            <span><i style={{ background: 'hsl(152 60% 38%)' }} />Mastered</span>
          </div>
        </div>
        <div className="card">
          <h3>Mastery by quiz</h3>
          <p className="tiny" style={{ marginTop: -4 }}>
            <b>✅ Learned</b>: you got it right the last time it was asked (light bar).<br />
            <b>⭐ Mastered</b>: you kept getting it right as GeoQuest spaced the reviews out (1 day → 3 days → ~1 week → 3+ weeks). It takes a few sessions over a couple of weeks (solid bar).
          </p>
          <div className="bars">
            {bars.map((b) => (
              <div className="bar-row" key={b.label} title={`${b.learned}% learned · ${b.pct}% mastered`}>
                <span>{b.label}</span>
                <div className="track stacked">
                  <div className="learned" style={{ width: `${b.learned}%`, background: b.color }} />
                  <div style={{ width: `${b.pct}%`, background: b.color }} />
                </div>
                <span className="tiny">✅{b.learned}% ⭐{b.pct}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        <div className="card">
          <h3>Trouble spots 🎯</h3>
          {trouble.length ? (
            <div className="trouble">{trouble.map(([k, c]) => <span key={k}>{labelForKey(k)} · missed {c.lapses}×</span>)}</div>
          ) : <p className="muted">No trouble spots yet. Keep playing!</p>}
        </div>
        <div className="card">
          <h3>Settings ⚙️</h3>
          <OptionGroup id="theme" title="Theme" value={s.settings.theme} onChange={(v) => s.updateSettings({ theme: v })}
            options={[{ value: 'light', label: '☀️ Light' }, { value: 'dark', label: '🌙 Dark' }]} />
          <OptionGroup id="sound" title="Sound effects" value={s.settings.sound ? 'on' : 'off'} onChange={(v) => s.updateSettings({ sound: v === 'on' })}
            options={[{ value: 'on', label: '🔊 On' }, { value: 'off', label: '🔇 Off' }]} />
          <OptionGroup id="autospeak" title="Auto-pronounce place names" value={s.settings.autoSpeak ? 'on' : 'off'} onChange={(v) => s.updateSettings({ autoSpeak: v === 'on' })}
            options={[{ value: 'on', label: '🗣️ On' }, { value: 'off', label: '🔈 Tap only' }]} />
          <h4 className="tiny" style={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 800 }}>Backup</h4>
          <p className="tiny">Progress is saved in this browser. Export it to back it up or move it to another device.</p>
          <div className="row">
            <button id="export-progress" className="btn ghost small" onClick={doExport}>⬇️ Export</button>
            <button id="import-progress" className="btn ghost small" onClick={() => fileRef.current?.click()}>⬆️ Import</button>
            <button className="btn ghost small" onClick={() => { if (confirm('Reset ALL progress? This cannot be undone.')) s.resetAll(); }}>🗑️ Reset</button>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
          </div>
          {importMsg && <p className="tiny" style={{ marginTop: 8 }}>{importMsg}</p>}
        </div>
      </div>
    </div>
  );
}
