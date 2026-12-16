import { speak, useHebrewVoice } from '../lib/speech';

/** 🔊 button that reads text aloud in Hebrew. Hidden when the tablet has no Hebrew voice. */
export function SpeakButton({ text, big }: { text: string; big?: boolean }) {
  const has = useHebrewVoice();
  if (!has) return null;
  return (
    <button className={`speak ${big ? 'big' : ''}`} onClick={() => speak(text)} aria-label="השמע">🔊</button>
  );
}
