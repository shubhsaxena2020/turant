// /api/tts?l=hi-IN&t=… : Turant's spoken voice. Microsoft neural voices (the free voices behind Edge's Read Aloud),
// one calm Indian voice per language. The app falls back to the phone's own voice whenever this fails.
// Same text -> same audio, so Vercel's CDN caches it (the fixed prompts cost nothing after the first person).
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const VOICES: Record<string, string> = {
  'en-IN': 'en-IN-NeerjaNeural',
  'hi-IN': 'hi-IN-SwaraNeural',
  'bn-IN': 'bn-IN-TanishaaNeural',
  'ta-IN': 'ta-IN-PallaviNeural',
  'te-IN': 'te-IN-ShrutiNeural',
  'mr-IN': 'mr-IN-AarohiNeural',
  'kn-IN': 'kn-IN-SapnaNeural',
};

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
  const voice = VOICES[url.searchParams.get('l') ?? ''];
  const text = (url.searchParams.get('t') ?? '').replace(/[<>&]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!voice || !text || text.length > 500) return fail(400);
  // a custom header: another website's page cannot send it without a CORS preflight, which this route never allows
  if (req.headers.get('x-turant') !== '1') return fail(403);
  if (tooMany((req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown')) return fail(429);
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate: '-4%' });
    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      const guard = setTimeout(() => reject(new Error('timeout')), 9000);
      audioStream.on('data', (c: Buffer) => chunks.push(c));
      audioStream.on('end', () => (clearTimeout(guard), resolve()));
      audioStream.on('error', (e: Error) => (clearTimeout(guard), reject(e)));
    });
    const audio = Buffer.concat(chunks);
    if (audio.length < 500) return fail(502);
    return new Response(audio, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=86400, s-maxage=2592000, immutable', 'x-content-type-options': 'nosniff' },
    });
  } catch {
    return fail(502);
  } finally {
    try {
      tts.close();
    } catch {
      /* already closed */
    }
  }
}
