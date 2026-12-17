import { useState } from 'react';
import { CONTINENTS, CONTINENT_META, countriesIn, type Continent } from '../data/countries';
import { capitalQuestion, type CapitalDirection } from '../engine/quizBuilder';
import { isLearned, isMastered } from '../engine/srs';
import { useProgress } from '../store/progressStore';
import { useSession } from '../lib/session';
import QuizRunner from '../components/QuizRunner';
import Globe from '../components/Globe';
import { OptionGroup, PageHead, SIZE_OPTIONS, ORDER_OPTIONS } from '../components/Setup';

type Scope = Continent | 'World';

export default function CapitalsPage() {
  const [scope, setScope] = useState<Scope>('World');
  const [mode, setMode] = useState<'mcq' | 'type'>('mcq');
  const [dir, setDir] = useState<CapitalDirection>('country-to-capital');
  const settings = useProgress((s) => s.settings);
  const update = useProgress((s) => s.updateSettings);
  const cards = useProgress((s) => s.cards);
  const { session, start, stop } = useSession();

  const build = () => countriesIn(scope).map((c) => capitalQuestion(c, dir, mode));
  const quizKey = `capitals:${scope}:${dir}:${mode}`;
  const list = countriesIn(scope);
  const prefix = dir === 'country-to-capital' ? 'capital:' : 'capitalrev:';
  const mastered = list.filter((c) => isMastered(cards[prefix + c.id])).length;
  const learned = list.filter((c) => isLearned(cards[prefix + c.id])).length;
  const due = list.filter((c) => cards[prefix + c.id] && cards[prefix + c.id].due <= Date.now()).length;

  if (session) {
    return (
      <QuizRunner
        key={session.id}
        title={`${scope} capitals`}
        quizKey={quizKey}
        questions={session.questions}
        onExit={stop}
        onRestart={(keys) => start(build(), settings.sessionSize, settings.order, keys)}
      />
    );
  }

  return (
    <div className="fade-in">
      <PageHead emoji="🏛️" color="var(--sun-soft)" title="Capitals Quiz" sub="Learn every capital city, for the whole world or one continent at a time." />
      <div className="setup">
        <div className="card">
          <OptionGroup<Scope>
            id="scope" title="Region" value={scope} onChange={setScope}
            options={[{ value: 'World', label: '🌍 World' }, ...CONTINENTS.map((c) => ({ value: c as Scope, label: `${CONTINENT_META[c].emoji} ${c}` }))]}
          />
          <OptionGroup id="format" title="Format" value={mode} onChange={setMode}
            options={[{ value: 'mcq', label: '🔘 Multiple choice' }, { value: 'type', label: '⌨️ Type it (typos OK)' }]} />
          <OptionGroup id="direction" title="Direction" value={dir} onChange={setDir}
            options={[{ value: 'country-to-capital', label: 'Country → Capital' }, { value: 'capital-to-country', label: 'Capital → Country' }]} />
          <OptionGroup id="size" title="Questions" value={settings.sessionSize} onChange={(v) => update({ sessionSize: v })} options={SIZE_OPTIONS} />
          <OptionGroup id="order" title="Order" value={settings.order} onChange={(v) => update({ order: v })} options={ORDER_OPTIONS} />
          <button id="start-quiz" className="btn coral big" onClick={() => start(build(), settings.sessionSize, settings.order)}>Start quiz 🚀</button>
        </div>
        <div className="card soft" style={{ textAlign: 'center' }}>
          <Globe size={300} autoRotate focusId={scope === 'World' ? undefined : list[Math.floor(list.length / 2)]?.id} />
          <h3 style={{ marginTop: 12 }}>{list.length} capitals in {scope}</h3>
          <p className="muted" style={{ margin: 0 }}>✅ {learned} learned · ⭐ {mastered} mastered · ⏰ {due} due for review</p>
        </div>
      </div>
    </div>
  );
}
