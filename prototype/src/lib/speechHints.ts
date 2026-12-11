const vocabulary = ['UPI', 'UTR', '1930', 'SBI', 'HDFC', 'ICICI', 'Axis Bank', 'State Bank of India', 'OTP',
  'rupee', 'rupees', 'lakh', 'hazaar', 'thousand', 'रुपये', 'लाख', 'हज़ार'];

type Grammar = { addFromString(source: string, weight: number): void };
export type RecognitionHints = { phrases?: unknown[]; grammars?: Grammar };

/** Chrome exposes the API even when the selected recognizer rejects hints at
 * start. The caller can clear these and restart the same listening turn. */
export function addSpeechHints(rec: RecognitionHints): boolean {
  const api = window as unknown as {
    SpeechRecognitionPhrase?: new (phrase: string, boost: number) => unknown;
    SpeechGrammarList?: new () => Grammar;
    webkitSpeechGrammarList?: new () => Grammar;
  };
  try {
    if ('phrases' in rec && api.SpeechRecognitionPhrase) {
      const Phrase = api.SpeechRecognitionPhrase;
      rec.phrases = vocabulary.map(word => new Phrase(word, 2));
      return true;
    }
    const List = api.SpeechGrammarList ?? api.webkitSpeechGrammarList;
    if ('grammars' in rec && List) {
      const list = new List();
      list.addFromString('#JSGF V1.0; grammar turant; public <term> = ' + vocabulary.join(' | ') + ' ;', 1);
      rec.grammars = list;
    }
  } catch { /* optional capabilities vary by speech service */ }
  return false;
}
