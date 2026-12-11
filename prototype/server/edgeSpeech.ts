import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

// Reuse only an idle socket for the same voice. Concurrent requests lease
// separate clients so one cancelled or failed synthesis cannot truncate another.
const idle = new Map<string, { client: MsEdgeTTS; timer: ReturnType<typeof setTimeout> }>();

export async function synthesize(text: string, voice: string): Promise<Buffer> {
  const cached = idle.get(voice);
  idle.delete(voice);
  clearTimeout(cached?.timer);
  const client = cached?.client ?? new MsEdgeTTS();
  let guard: ReturnType<typeof setTimeout> | undefined;
  try {
    const render = async () => {
      await client.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = client.toStream(text, { rate: '-4%' });
      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) chunks.push(Buffer.from(chunk));
      const bytes = Buffer.concat(chunks);
      if (bytes.length < 500) throw new Error('Empty speech');
      return bytes;
    };
    const bytes = await Promise.race([render(), new Promise<never>((_, reject) => {
      guard = setTimeout(() => reject(new Error('Speech timeout')), 9000);
    })]);
    if (idle.has(voice)) client.close();
    else {
      const timer = setTimeout(() => { idle.delete(voice); client.close(); }, 30_000);
      timer.unref();
      idle.set(voice, { client, timer });
    }
    return bytes;
  } catch (error) {
    client.close();
    throw error;
  } finally { clearTimeout(guard); }
}
