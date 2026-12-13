import { useState } from 'react';
import { LANGS, langInfo } from '../i18n/strings';
import { Sheet } from '../components/Sheet';
import type { LangCode } from '../lib/extract';
import { suggestedLanguages } from '../lib/speechLanguages';

export function LanguageSheet(props: { chosen?: LangCode[]; onPick: (langs: LangCode[]) => void; onClose: () => void }) {
  const [selected, setSelected] = useState(props.chosen ?? suggestedLanguages);
  const name = (code: LangCode) => code === 'en-IN' ? 'English' : langInfo(code).english;
  return (
    <Sheet title="Which languages do you speak?" closeLabel="Close" onClose={props.onClose} testId="sheet-lang">
      <p className="mb-3 leading-snug">Pick up to two. For Hinglish, choose Hindi + English.</p>
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Spoken languages, up to two</legend>
        {[langInfo('en-IN'), ...LANGS.filter(l => l.code !== 'en-IN')].map(({ code, native }) => (
          <label key={code} className="flex min-h-[48px] items-center gap-2 rounded-lg border border-hair px-2 py-1 leading-snug">
            <input type="checkbox" checked={selected.includes(code)} disabled={selected.length === 2 && !selected.includes(code)}
              onChange={e => setSelected(e.target.checked ? [...selected, code] : selected.filter(l => l !== code))} />
            <span><span lang={code}>{native}</span>{code !== 'en-IN' && <small className="block">{name(code)}</small>}</span>
          </label>
        ))}
      </fieldset>
      <p role="status" className="my-3 text-sm">{selected.length ? 'Primary language: ' + name(selected[0]) : 'Choose your primary language first.'}</p>
      <button type="button" className="btn-main" disabled={!selected.length} onClick={() => props.onPick(selected)}>Save languages</button>
    </Sheet>
  );
}
