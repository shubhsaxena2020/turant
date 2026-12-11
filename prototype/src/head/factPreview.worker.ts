// Interim facts are illustrative. Only the guided screen's accepted answer updates a report.
import { extractFields, type LangCode } from '../lib/extract';
import { mergeExtraction } from '../lib/report';

self.onmessage = ({ data }: MessageEvent<{ text: string; lang: LangCode }>) => {
  const extraction = extractFields(data.text, { lang: data.lang, now: new Date() });
  self.postMessage(mergeExtraction({}, extraction, { source: 'voice', mode: 'story' }).fields);
};
