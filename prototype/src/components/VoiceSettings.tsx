import { useEffect, useRef, useState } from 'react';
import { currentProfile } from '../lib/account';
import { PlaybackQueue } from '../lib/voice';
import { saveVoice, selectedVoice, voicesFor, type VoiceLocale } from '../lib/voiceChoice';

export function VoiceSettings({ lang }: { lang: VoiceLocale }) {
  const group = voicesFor(lang)!;
  const [choice, setChoice] = useState(() => selectedVoice(lang));
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const preview = useRef<PlaybackQueue | null>(null);

  const stop = () => {
    preview.current?.stop();
    preview.current = null;
    setPlaying(false);
  };
  useEffect(() => () => { preview.current?.stop(); preview.current = null; }, []);

  async function play() {
    if (playing) return stop();
    setError('');
    const queue = new PlaybackQueue(lang, async () => {
      setError('The voice sample could not play. Please try again.');
    }, () => {});
    preview.current = queue;
    setPlaying(true);
    queue.add(group.greeting);
    await queue.idle();
    if (preview.current === queue) stop();
  }

  return (
    <fieldset className="mt-3">
      <legend className="font-semibold">{group.language} voice</legend>
      {group.voices.map(({ id, gender }, index) => (
        <label key={id} className="flex min-h-[44px] items-center gap-3 border-b border-hair">
          <input type="radio" name={'voice-' + lang} value={id} checked={choice === id}
            onChange={() => { stop(); saveVoice(lang, id); setChoice(id); setError(''); }} />
          <span>{id.slice(lang.length + 1, -6).replace('Expressive', ' Expressive')} · {gender}{index === 0 ? ' · Default' : ''}</span>
        </label>
      ))}
      <button type="button" className="btn-line mt-4" disabled={currentProfile()?.voice_on === false} onClick={() => void play()}>{playing ? 'Stop sample' : 'Play sample'}</button>
      {error && <p role="status" className="mt-2">{error}</p>}
    </fieldset>
  );
}
