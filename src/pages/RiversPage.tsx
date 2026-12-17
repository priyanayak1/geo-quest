import { useState } from 'react';
import { RIVERS } from '../data/rivers';
import { riverItems, riverQuestion, type RiverQuestionType } from '../engine/quizBuilder';
import { useProgress } from '../store/progressStore';
import { useSession } from '../lib/session';
import QuizRunner from '../components/QuizRunner';
import { OptionGroup, PageHead, SIZE_OPTIONS, ORDER_OPTIONS } from '../components/Setup';

type Kind = 'all' | RiverQuestionType;

export default function RiversPage() {
  const [kind, setKind] = useState<Kind>('name');
  const [mode, setMode] = useState<'mcq' | 'type'>('mcq');
  const settings = useProgress((s) => s.settings);
  const update = useProgress((s) => s.updateSettings);
  const { session, start, stop } = useSession();

  const build = () => riverItems(kind === 'all' ? ['name', 'mouth', 'country'] : [kind]).map((it) => riverQuestion(it, mode));
  const [fact] = useState(() => {
    const r = RIVERS[Math.floor(Math.random() * RIVERS.length)];
    return { river: r.name, text: r.funFacts[Math.floor(Math.random() * r.funFacts.length)] };
  });
  const longest = [...RIVERS].sort((a, b) => b.lengthKm - a.lengthKm).slice(0, 6);

  if (session) {
    return (
      <QuizRunner key={session.id} title="Rivers" quizKey={`rivers:${kind}:${mode}`} questions={session.questions}
        onExit={stop} onRestart={(keys) => start(build(), settings.sessionSize, settings.order, keys)} />
    );
  }

  return (
    <div className="fade-in">
      <PageHead emoji="🌊" color="var(--ocean-soft)" title="Rivers Quiz" sub={`${RIVERS.length} of the world's great rivers, with a fun fact after every answer.`} />
      <div className="setup">
        <div className="card">
          <OptionGroup<Kind> id="kind" title="Question type" value={kind} onChange={setKind}
            options={[
              { value: 'name', label: '🌊 Name the river' },
              { value: 'mouth', label: '🏖️ Where does it end?' },
              { value: 'country', label: '🗺️ Which country does it cross?' },
              { value: 'all', label: '🎲 Mix of all' },
            ]} />
          {kind === 'name' && (
            <OptionGroup id="format" title="Format" value={mode} onChange={setMode}
              options={[{ value: 'mcq', label: '🔘 Multiple choice' }, { value: 'type', label: '⌨️ Type it (typos OK)' }]} />
          )}
          <OptionGroup id="size" title="Questions" value={settings.sessionSize} onChange={(v) => update({ sessionSize: v })} options={SIZE_OPTIONS} />
          <OptionGroup id="order" title="Order" value={settings.order} onChange={(v) => update({ order: v })} options={ORDER_OPTIONS} />
          <button id="start-quiz" className="btn coral big" onClick={() => start(build(), settings.sessionSize, settings.order)}>Start quiz 🚀</button>
        </div>
        <div className="stack">
          <div className="card soft">
            <div className="fact" style={{ marginTop: 0, background: 'var(--surface)' }}>
              <span className="fact-emoji">🐟</span>
              <span><b>Did you know? ({fact.river})</b><br />{fact.text}</span>
            </div>
          </div>
          <div className="card soft">
            <h3>Longest rivers in the quiz</h3>
            <div className="bars">
              {longest.map((r) => (
                <div className="bar-row" key={r.id} style={{ gridTemplateColumns: '110px 1fr 70px' }}>
                  <span>{r.name}</span>
                  <div className="track"><div style={{ width: `${(r.lengthKm / longest[0].lengthKm) * 100}%`, background: 'linear-gradient(90deg, var(--ocean), hsl(205 80% 60%))' }} /></div>
                  <span className="tiny">{r.lengthKm.toLocaleString()} km</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
