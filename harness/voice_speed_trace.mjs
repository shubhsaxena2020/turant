// Node --import preload for an isolated synthetic call benchmark. Record only timing,
// tool names and token kinds. No prompts, tool arguments, headers or credentials.
const request = globalThis.fetch;
globalThis.fetch = async function (url, options) {
  const at = Date.now();
  const response = await request(url, options);
  if (new URL(url).pathname.endsWith('/chat/completions') && response.headers.get('content-type')?.includes('text/event-stream')) {
    void trace(response.clone(), at).catch(() => {});
  }
  return response;
};

async function trace(response, at) {
  const record = { at, headers: Date.now() - at, tools: [] };
  let pending = '';
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    pending += chunk;
    const lines = pending.split('\n');
    pending = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:') || line.slice(5).trim() === '[DONE]') continue;
      const delta = JSON.parse(line.slice(5)).choices?.[0]?.delta;
      const ms = Date.now() - at;
      if (delta?.content) record.firstText ??= ms;
      if (delta?.tool_calls?.length) record.firstTool ??= ms;
      for (const tool of delta?.tool_calls ?? []) {
        if (tool.function?.name) record.tools.push(tool.function.name);
      }
    }
  }
  console.log('voice-speed', JSON.stringify({ ...record, end: Date.now() - at }));
}
