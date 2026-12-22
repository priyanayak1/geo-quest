import { useEffect, useState, type MouseEvent } from 'react';
import { canSpeak, speak } from '../lib/speech';

interface Props {
  text: string;
  /** Optional visible text next to the speaker icon */
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

/** Tap-to-pronounce speaker button using the browser's built-in speech synthesis. */
export default function SpeakButton({ text, label, size = 'md', className = '' }: Props) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    setActive(false);
  }, [text]);

  if (!canSpeak() || !text.trim()) return null;

  const onClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActive(true);
    speak(text, () => setActive(false));
  };

  return (
    <button
      type="button"
      className={`speak-btn ${size} ${active ? 'speaking' : ''} ${className}`.trim()}
      onClick={onClick}
      aria-label={`Pronounce ${text}`}
      title={`Hear pronunciation: ${text}`}
    >
      <span aria-hidden="true">🔊</span>
      {label && <span>{label}</span>}
    </button>
  );
}
