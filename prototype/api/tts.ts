// Render one sentence using a verified Edge voice for the requested locale.
import { allowedVoice } from '../src/lib/voiceChoice.js';
import { synthesize } from '../server/edgeSpeech.js';

const fail = (status: number) => new Response(null, { status, headers: { 'cache-control': 'no-store' } });

const seen = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const mine = (seen.get(ip) ?? []).filter((t) => now - t < 60_000);
  mine.push(now);
  seen.set(ip, mine);
  if (seen.size > 2000) seen.clear();
  return mine.length > 40;
}

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const chosen = allowedVoice(url.searchParams.get('l') ?? '', url.searchParams.get('v'));
  const rawText = url.searchParams.get('t') ?? '';
  // The English voices return no audio for Devanagari (and may skip Hindi words), so Hindi text gets the Hindi voice.
  const langs = url.searchParams.get('langs')?.split(',');
  const voice = (!langs || langs.includes('hi')) && chosen?.startsWith('en-IN') && /[\u0900-\u097F]/.test(rawText)
    ? (chosen === 'en-IN-PrabhatNeural' ? 'hi-IN-MadhurNeural' : 'hi-IN-SwaraNeural') : chosen;
  const text = rawText.replace(/[<>&]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!voice || !text || text.length > 500) return fail(400);
  // a custom header: another website's page cannot send it without a CORS preflight, which this route never allows
  if (req.headers.get('x-turant') !== '1') return fail(403);
  if (tooMany((req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown')) return fail(429);
  try {
    const audio = await synthesize(text, voice);
    return new Response(audio, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=86400, s-maxage=2592000, immutable', 'x-content-type-options': 'nosniff' },
    });
  } catch {
    return fail(502);
  }
}
