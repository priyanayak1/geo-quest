import { useEffect, useState, type MouseEvent } from 'react';
import { canSpeak, langLabel, speak } from '../lib/speech';

interface Props {
  text: string;
  /** Optional BCP-47 locale (e.g. 'es-MX', 'en-IN', 'fr-CA') for regional pronunciation */
  lang?: string;
  /** Optional visible text next to the speaker icon */
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

/** Tap-to-pronounce speaker button using the browser's built-in speech synthesis. */
export default function SpeakButton({ text, lang, label, size = 'md', className = '' }: Props) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    setActive(false);
  }, [text, lang]);

  if (!canSpeak() || !text.trim()) return null;

  const onClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActive(true);
    speak(text, { lang, onEnd: () => setActive(false) });
  };

  const accent = langLabel(lang);

  return (
    <button
      type="button"
      className={`speak-btn ${size} ${active ? 'speaking' : ''} ${className}`.trim()}
      onClick={onClick}
      aria-label={`Pronounce ${text}${accent ? ` (${accent})` : ''}`}
      title={`Hear pronunciation: ${text}${accent ? ` · ${accent}` : ''}`}
    >
      <span aria-hidden="true">🔊</span>
      {label && <span>{label}</span>}
    </button>
  );
}
