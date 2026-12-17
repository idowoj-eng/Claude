import { useEffect, useState } from 'react';
import { duckMusic } from './music';

// Reads Hebrew text aloud with the tablet's own voice (Web Speech API), when it has a Hebrew voice.
function hebrewVoice(): SpeechSynthesisVoice | undefined {
  if (typeof speechSynthesis === 'undefined') return undefined;
  return speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('he') || v.lang.toLowerCase().startsWith('iw'));
}

export function useHebrewVoice(): boolean {
  const [has, setHas] = useState(() => !!hebrewVoice());
  useEffect(() => {
    if (typeof speechSynthesis === 'undefined') return;
    const update = () => setHas(!!hebrewVoice());
    speechSynthesis.addEventListener('voiceschanged', update);
    update();
    return () => speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);
  return has;
}

/** Turn a math expression into words the Hebrew voice reads well. */
export function mathToHebrew(expr: string): string {
  return expr
    .replace(/(\d+)\/(\d+)/g, '$1 חלקי $2')
    .replace(/(\d+)²/g, '$1 בריבוע')
    .replace(/(\d+)³/g, '$1 בחזקת 3')
    .replace(/\^/g, ' בחזקת ')
    .replace(/\+/g, ' ועוד ')
    .replace(/−/g, ' פחות ')
    .replace(/×/g, ' כפול ')
    .replace(/÷/g, ' חלקי ')
    .replace(/=/g, ' שווה ')
    .replace(/%/g, ' אחוז')
    .replace(/\?/g, ' כמה ');
}

export function speak(text: string) {
  const voice = hebrewVoice();
  if (!voice) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 0.9;
  u.onstart = () => duckMusic(true);
  u.onend = () => duckMusic(false);
  u.onerror = () => duckMusic(false);
  speechSynthesis.speak(u);
}
