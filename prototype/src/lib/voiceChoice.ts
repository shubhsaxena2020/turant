import catalog from './voiceCatalog.json' with { type: 'json' };

export type VoiceLocale = keyof typeof catalog;
export const voiceLocales = Object.keys(catalog) as VoiceLocale[];
export const sampleLines = ['greeting', 'okay', 'moment'] as const;

export function voicesFor(lang: string) {
  return Object.prototype.hasOwnProperty.call(catalog, lang) ? catalog[lang as VoiceLocale] : undefined;
}

export function allowedVoice(lang: string, choice?: string | null) {
  const group = voicesFor(lang);
  if (!group) return undefined;
  return choice == null ? group.voices[0].id : group.voices.find(v => v.id === choice)?.id;
}

const sessionChoices = new Map<string, string>();

export function selectedVoice(lang: string) {
  const session = sessionChoices.get(lang);
  if (session) return session;
  let choice: string | null = null;
  try { choice = localStorage.getItem('turant.voice.' + lang); } catch { /* use the default */ }
  return allowedVoice(lang, choice) ?? allowedVoice(lang);
}

export function saveVoice(lang: string, voice: string) {
  if (allowedVoice(lang, voice)) {
    try {
      localStorage.setItem('turant.voice.' + lang, voice);
      sessionChoices.delete(lang);
    } catch { sessionChoices.set(lang, voice); }
  }
}

export function stockLine(lang: string, text: string) {
  const group = voicesFor(lang);
  return group && sampleLines.find(id => group[id] === text.trim());
}

/** Use the Hindi counterpart of the selected English voice for Devanagari. */
export function renderingVoice(voice: string, text: string) {
  if (voice.startsWith('en-IN') && /[\u0900-\u097F]/u.test(text))
    return voice === 'en-IN-PrabhatNeural' ? 'hi-IN-MadhurNeural' : 'hi-IN-SwaraNeural';
  return voice;
}

export function stockAudioPath(lang: string, voice: string, text: string) {
  const sample = stockLine(lang, text);
  if (sample) return '/voices/' + voice + '/' + sample + '.mp3';
  const chosen = renderingVoice(voice, text);
  const locale = chosen.slice(0, 5);
  if (locale !== 'en-IN' && locale !== 'hi-IN') return;
  const group = catalog[locale];
  const line = (['payment', 'code'] as const).find(id => group[id] === text);
  if (line) return '/voices/' + chosen + '/' + line + '.mp3';
}
