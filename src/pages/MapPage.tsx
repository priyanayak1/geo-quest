import { useMemo, useState } from 'react';
import { CONTINENTS, CONTINENT_META, type Continent } from '../data/countries';
import { REGIONS, type RegionKey } from '../data/subdivisions';
import { mapItems, mapQuestion, type AnswerMode, type MapKey } from '../engine/quizBuilder';
import { isLearned, isMastered } from '../engine/srs';
import { useProgress } from '../store/progressStore';
import { useSession } from '../lib/session';
import QuizRunner from '../components/QuizRunner';
import GeoMap from '../components/GeoMap';
import { OptionGroup, PageHead, SIZE_OPTIONS, ORDER_OPTIONS } from '../components/Setup';

type Scope = Continent | 'World';

export default function MapPage() {
  const [map, setMap] = useState<MapKey>('world');
  const [scope, setScope] = useState<Scope>('World');
  const [mode, setMode] = useState<AnswerMode>('click');
  const [capitals, setCapitals] = useState(true);
  const settings = useProgress((s) => s.settings);
  const update = useProgress((s) => s.updateSettings);
  const cards = useProgress((s) => s.cards);
  const { session, start, stop } = useSession();

  const continent = map === 'world' ? scope : undefined;
  const build = () => {
    const items = mapItems(map, continent);
    return items.map((it) => mapQuestion(map, it, items, mode, capitals, continent));
  };
  const items = useMemo(() => mapItems(map, continent), [map, continent]);
  const prefix = mode === 'click' ? `map:${map}:` : `mapname:${map}:`;
  const fills = useMemo(() => {
    const f: Record<string, string> = {};
    for (const it of items) {
      const c = cards[prefix + it.id];
      if (isMastered(c)) f[it.id] = 'color-mix(in srgb, var(--good) 75%, var(--land))';
      else if (isLearned(c)) f[it.id] = 'color-mix(in srgb, var(--good) 30%, var(--land))';
    }
    return f;
  }, [items, cards, prefix]);
  const mastered = items.filter((it) => isMastered(cards[prefix + it.id])).length;
  const learned = items.filter((it) => isLearned(cards[prefix + it.id])).length;
  const label = map === 'world' ? (scope === 'World' ? 'World' : scope) : REGIONS[map].name;
  const unit = map === 'world' ? 'countries' : `${REGIONS[map].unitLabel === 'state' ? 'states' : 'states & territories'}`;

  if (session) {
    return (
      <QuizRunner
        key={session.id}
        title={`${label} map`}
        quizKey={`map:${map}:${scope}:${mode}`}
        questions={session.questions}
        onExit={stop}
        onRestart={(keys) => start(build(), settings.sessionSize, settings.order, keys)}
      />
    );
  }

  return (
    <div className="fade-in">
      <PageHead emoji="🗺️" color="var(--leaf-soft)" title="Map Quiz" sub="Find countries, states and provinces on the map. Then name their capitals!" />
      <div className="setup">
        <div className="card">
          <OptionGroup<MapKey>
            id="map" title="Map" value={map} onChange={setMap}
            options={[{ value: 'world', label: '🌍 World' }, ...(Object.keys(REGIONS) as RegionKey[]).map((k) => ({ value: k as MapKey, label: `${REGIONS[k].emoji} ${REGIONS[k].name}` }))]}
          />
          {map === 'world' && (
            <OptionGroup<Scope> id="continent" title="Zoom to" value={scope} onChange={setScope}
              options={[{ value: 'World', label: 'Whole world' }, ...CONTINENTS.map((c) => ({ value: c as Scope, label: `${CONTINENT_META[c].emoji} ${c}` }))]} />
          )}
          <OptionGroup<AnswerMode> id="mode" title="How to answer" value={mode} onChange={setMode}
            options={[{ value: 'click', label: '👆 Find it on the map' }, { value: 'mcq', label: '🔘 Name it (choices)' }, { value: 'type', label: '⌨️ Name it (type)' }]} />
          {map !== 'world' && (
            <OptionGroup<'on' | 'off'> id="capitals" title="Capital bonus round" value={capitals ? 'on' : 'off'} onChange={(v) => setCapitals(v === 'on')}
              options={[{ value: 'on', label: '🏛️ Ask the capital after each one' }, { value: 'off', label: 'Locations only' }]} />
          )}
          <OptionGroup id="size" title="Questions" value={settings.sessionSize} onChange={(v) => update({ sessionSize: v })} options={SIZE_OPTIONS} />
          <OptionGroup id="order" title="Order" value={settings.order} onChange={(v) => update({ order: v })} options={ORDER_OPTIONS} />
          <button id="start-quiz" className="btn coral big" onClick={() => start(build(), settings.sessionSize, settings.order)}>Start quiz 🚀</button>
        </div>
        <div className="card soft visual-card">
          <GeoMap map={map} continent={continent} fills={fills} label={`${label} preview`} />
          <p className="muted" style={{ margin: '12px 8px 4px', textAlign: 'center' }}>
            <b>{items.length}</b> {unit} · <span style={{ color: 'color-mix(in srgb, var(--good) 30%, var(--land))' }}>■</span> {learned} learned · <span style={{ color: 'var(--good)' }}>■</span> {mastered} mastered
          </p>
        </div>
      </div>
    </div>
  );
}
