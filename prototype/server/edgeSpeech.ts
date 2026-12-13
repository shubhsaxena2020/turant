import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

// A leased socket belongs to one utterance until upstream reaches its end.
type Lease = { client: MsEdgeTTS; timer: ReturnType<typeof setTimeout> };
const idle = new Map<string, Lease[]>();

export async function synthesize(text: string, voice: string): Promise<ReadableStream<Uint8Array>> {
  const pool = idle.get(voice);
  const cached = pool?.pop();
  if (!pool?.length) idle.delete(voice);
  clearTimeout(cached?.timer);
  const client = cached?.client ?? new MsEdgeTTS();
  let guard: ReturnType<typeof setTimeout>;
  let released = false;
  const release = (complete: boolean) => {
    if (released) return;
    released = true;
    clearTimeout(guard);
    const available = idle.get(voice) ?? [];
    if (!complete || available.length >= 3) { client.close(); return; }
    // Keep at most one pipeline's worth of connections. Each idle timer owns
    // its particular socket, including when other requests reuse its siblings.
    const timer = setTimeout(() => {
      available.splice(available.indexOf(lease), 1);
      if (!available.length) idle.delete(voice);
      client.close();
    }, 30_000);
    const lease = { client, timer };
    timer.unref();
    available.push(lease);
    idle.set(voice, available);
  };
  const deadline = new Promise<never>((_, reject) => {
    guard = setTimeout(() => { reject(new Error('Speech timeout')); release(false); }, 9000);
  });
  try {
    await Promise.race([client.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3), deadline]);
    // From Vercel, Edge returned no audio for text with no Latin letter or digit, so non-ASCII goes as character references.
    const ssml = text.replace(/[^\x00-\x7F]/gu, (ch) => `&#${ch.codePointAt(0)};`);
    const { audioStream } = client.toStream(ssml, { rate: '-4%' });
    const packets = audioStream[Symbol.asyncIterator]();
    // Wait for actual audio so an upstream failure can still return HTTP 502.
    const first = await Promise.race([packets.next(), deadline]);
    if (first.done || !first.value.length) throw new Error('Empty speech');
    return new ReadableStream<Uint8Array>({
      start(controller) { controller.enqueue(first.value); },
      async pull(controller) {
        try {
          const packet = await Promise.race([packets.next(), deadline]);
          if (packet.done) { release(true); controller.close(); }
          else controller.enqueue(packet.value);
        } catch (error) { release(false); controller.error(error); }
      },
      cancel() { release(false); audioStream.destroy(); },
    });
  } catch (error) { release(false); throw error; }
}
