import { useState } from 'react';
import { VoiceSettings } from '../components/VoiceSettings';
import { LANGS } from '../i18n/strings';
import { voicesFor } from '../lib/voiceChoice';
import type { LangCode } from '../lib/extract';

export function ProfileScreen({ speakLang }: { speakLang: LangCode }) {
  const [lang, setLang] = useState(speakLang);
  return (
    <main className="flex-1 px-5 pt-6">
      <h1 className="headline-sm">Profile</h1>
      <h2 className="mt-6 text-title">Voice settings</h2>
      <label className="mt-4 block">Language
        <select className="line-input mt-1" value={lang} onChange={e => setLang(e.target.value as LangCode)}>
          {LANGS.map(({ code }) => <option key={code} value={code}>{voicesFor(code)?.language}</option>)}
        </select>
      </label>
      <VoiceSettings key={lang} lang={lang} />
    </main>
  );
}
