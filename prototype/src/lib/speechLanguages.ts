import { LANGS } from '../i18n/strings';
import type { LangCode } from './extract';

const KEY = 'turant.speechLanguages';
export const suggestedLanguages: LangCode[] = ['en-IN', 'hi-IN'];
let sessionOnly: LangCode[] | undefined;

function valid(value: unknown): value is LangCode[] {
  return Array.isArray(value) && value.length >= 1 && value.length <= 2 &&
    new Set(value).size === value.length && value.every(code => LANGS.some(l => l.code === code));
}

export function readSpeechLanguages(): LangCode[] | undefined {
  if (sessionOnly) return sessionOnly;
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (valid(stored)) return stored;
  } catch { /* No usable choice on this device. */ }
}

export function saveSpeechLanguages(langs: LangCode[]) {
  if (!valid(langs)) throw new Error('Choose one or two supported languages');
  try {
    localStorage.setItem(KEY, JSON.stringify(langs));
    sessionOnly = undefined;
  } catch { sessionOnly = [...langs]; }
}

export function speechLanguageCodes() {
  return readSpeechLanguages()?.map(code => code.slice(0, 2)).join(',');
}

const scripts: Record<LangCode, RegExp> = {
  'en-IN': /[a-z]/i, 'hi-IN': /\p{Script=Devanagari}/u, 'mr-IN': /\p{Script=Devanagari}/u,
  'bn-IN': /\p{Script=Bengali}/u, 'ta-IN': /\p{Script=Tamil}/u,
  'te-IN': /\p{Script=Telugu}/u, 'kn-IN': /\p{Script=Kannada}/u,
};

export function replyVoice(text: string, primary: string) {
  const langs = readSpeechLanguages();
  if (!langs?.length || langs.length === 1) return langs?.[0] ?? primary;
  // Bank names and UPI often appear in Latin letters inside a regional-language reply.
  return langs.find(code => code !== 'en-IN' && scripts[code].test(text)) ??
    (langs.includes('en-IN') && scripts['en-IN'].test(text) ? 'en-IN' : langs[0]);
}
