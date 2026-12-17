import { useState } from 'react';
import { CONTINENTS, CONTINENT_META, countriesIn, type Continent } from '../data/countries';
import { flagQuestion, type FlagDirection } from '../engine/quizBuilder';
import { isMastered } from '../engine/srs';
import { useProgress } from '../store/progressStore';
import { useSession } from '../lib/session';
import QuizRunner from '../components/QuizRunner';
import { OptionGroup, PageHead, SIZE_OPTIONS, ORDER_OPTIONS } from '../components/Setup';

type Scope = Continent | 'World';

export default function FlagsPage() {
  const [scope, setScope] = useState<Scope>('World');
  const [dir, setDir] = useState<FlagDirection>('flag-to-country');
  const [mode, setMode] = useState<'mcq' | 'type'>('mcq');
  const settings = useProgress((s) => s.settings);
  const update = useProgress((s) => s.updateSettings);
  const cards = useProgress((s) => s.cards);
  const { session, start, stop } = useSession();

  const list = countriesIn(scope);
  const build = () => list.map((c) => flagQuestion(c, dir, mode));
  const prefix = dir === 'flag-to-country' ? 'flag:' : 'flagrev:';

  if (session) {
    return (
      <QuizRunner key={session.id} title={`${scope} flags`} quizKey={`flags:${scope}:${dir}:${mode}`} questions={session.questions}
        onExit={stop} onRestart={(keys) => start(build(), settings.sessionSize, settings.order, keys)} />
    );
  }

  return (
    <div className="fade-in">
      <PageHead emoji="🚩" color="var(--coral-soft)" title="Flags Quiz" sub="Recognise every flag in the world. Stripes, stars and all." />
      <div className="setup">
        <div className="card">
          <OptionGroup<Scope> id="scope" title="Region" value={scope} onChange={setScope}
            options={[{ value: 'World', label: '🌍 World' }, ...CONTINENTS.map((c) => ({ value: c as Scope, label: `${CONTINENT_META[c].emoji} ${c}` }))]} />
          <OptionGroup<FlagDirection> id="direction" title="Question type" value={dir} onChange={setDir}
            options={[{ value: 'flag-to-country', label: '🚩 Flag → Country' }, { value: 'country-to-flag', label: '🌍 Country → Pick the flag' }]} />
          {dir === 'flag-to-country' && (
            <OptionGroup id="format" title="Format" value={mode} onChange={setMode}
              options={[{ value: 'mcq', label: '🔘 Multiple choice' }, { value: 'type', label: '⌨️ Type it (typos OK)' }]} />
          )}
          <OptionGroup id="size" title="Questions" value={settings.sessionSize} onChange={(v) => update({ sessionSize: v })} options={SIZE_OPTIONS} />
          <OptionGroup id="order" title="Order" value={settings.order} onChange={(v) => update({ order: v })} options={ORDER_OPTIONS} />
          <button id="start-quiz" className="btn coral big" onClick={() => start(build(), settings.sessionSize, settings.order)}>Start quiz 🚀</button>
        </div>
        <div className="card soft">
          <h3>Your flag collection</h3>
          <p className="tiny" style={{ marginTop: -4 }}>Flags light up as you master them.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(34px, 1fr))', gap: 6 }}>
            {list.map((c) => (
              <span key={c.id} title={isMastered(cards[prefix + c.id]) ? c.name : '???'} className={`fi fi-${c.iso2}`}
                style={{ width: '100%', height: 'auto', aspectRatio: '4/3', borderRadius: 4, opacity: isMastered(cards[prefix + c.id]) ? 1 : cards[prefix + c.id] ? 0.45 : 0.15, filter: isMastered(cards[prefix + c.id]) ? 'none' : 'grayscale(1)' }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
