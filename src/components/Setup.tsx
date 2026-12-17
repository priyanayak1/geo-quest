import type { ReactNode } from 'react';

export interface Opt<T extends string | number> {
  value: T;
  label: ReactNode;
}

export function OptionGroup<T extends string | number>({
  title, options, value, onChange, id,
}: { title: string; options: Opt<T>[]; value: T; onChange: (v: T) => void; id: string }) {
  return (
    <div className="setup-group">
      <h4>{title}</h4>
      <div className="chips" role="radiogroup" aria-label={title}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            id={`${id}-${String(o.value).replace(/\s+/g, '-').toLowerCase()}`}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            className={`chip ${o.value === value ? 'on' : ''}`}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PageHead({ emoji, color, title, sub }: { emoji: string; color: string; title: string; sub: string }) {
  return (
    <div className="page-head">
      <div className="page-emoji" style={{ background: color }}>{emoji}</div>
      <div>
        <h1 style={{ fontSize: 'clamp(1.7rem, 3.4vw, 2.4rem)', margin: 0 }}>{title}</h1>
        <p>{sub}</p>
      </div>
    </div>
  );
}

export const SIZE_OPTIONS: Opt<number>[] = [
  { value: 10, label: '10' },
  { value: 20, label: '20' },
  { value: 40, label: '40' },
  { value: 9999, label: 'All' },
];

export const ORDER_OPTIONS: Opt<'smart' | 'random' | 'alpha'>[] = [
  { value: 'smart', label: '🧠 Smart review' },
  { value: 'random', label: '🎲 Random' },
];
