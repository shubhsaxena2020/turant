import { createHash, randomBytes, randomUUID } from 'node:crypto';

const base = 'https://gmail.googleapis.com/gmail/v1/users/me';
const scopes = ['gmail.send', 'gmail.readonly'].map(s => 'https://www.googleapis.com/auth/' + s);
export const simulatedMailbox = 'case-owner@example.invalid';

// Deliberately accept one plain mailbox, never a display name or a header list.
export function mailbox(value) {
  if (typeof value !== 'string' || value.length > 254 || !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value)) throw new Error('Enter one email address.');
  return value.toLowerCase();
}

export function summarizeReply(text) {
  const body = String(text).split(/(?:\r?\n>|\r?\nOn [^\n]+ wrote:|\r?\n-{2,}\s*Original Message)/i)[0].slice(0, 16000);
  const match = /\b(?:complaint|case|dispute|ticket|service request)\s*(?:number|reference|no\.?|id|#)\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{1,39})\b/i.exec(body);
  const reference = match && /\d/.test(match[1]) ? match[1] : undefined;
  if (reference) return { message: 'Reply mentions complaint reference ' + reference + '. Review the reply in your mailbox.', reference };
  if (/\b(?:under review|investigating|under investigation)\b/i.test(body)) return { message: 'The sender says the dispute is under review. Check your mailbox for details.' };
  if (/\b(?:additional|more|further)\s+(?:information|documents|details)\b/i.test(body)) return { message: 'The sender asks for more information. Review the request in your mailbox.' };
  if (/\b(?:refund (?:has been )?(?:issued|initiated|processed)|amount (?:has been |was )?(?:reversed|refunded))\b/i.test(body)) return { message: 'The sender reports a refund or reversal. Check the credit in your bank statement.' };
  if (/\b(?:complaint|dispute|claim) (?:has been |was |is )?(?:declined|rejected|closed)\b/i.test(body)) return { message: 'The sender says the dispute was closed or declined. Review the decision in your mailbox.' };
  return { message: 'A reply arrived. Review it in your mailbox.' };
}

export function outbox() {
  const threads = new Map();
  return {
    address: simulatedMailbox,
    async send(letter) {
      const id = randomUUID();
      threads.set(id, { letter: { ...letter }, replies: [] });
      return { id, threadId: id };
    },
    simulate(threadId) {
      const thread = threads.get(threadId);
      if (!thread || thread.replies.length) return;
      thread.replies.push({ id: randomUUID(), text: 'Simulation. Complaint reference SIM-0042. Your dispute is under review.' });
    },
    async replies(sent) { return threads.get(sent.threadId)?.replies ?? []; },
  };
}

function plainText(part) {
  if (!part || part.filename) return '';
  if (part.mimeType === 'text/plain' && part.body?.data) return Buffer.from(part.body.data, 'base64url').toString('utf8');
  return (part.parts ?? []).map(plainText).find(Boolean) ?? '';
}

export function googleMail(env, request = fetch) {
  if (request === fetch && (process.env.NODE_TEST_CONTEXT || process.env.NODE_ENV === 'test')) return null;
  const client = env.COMMS_GOOGLE_CLIENT_ID, secret = env.COMMS_GOOGLE_CLIENT_SECRET, redirect = env.COMMS_GOOGLE_REDIRECT_URI;
  if (!client || !secret || !redirect) return null;
  async function json(url, init) {
    const r = await request(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error('Gmail request failed. Check your Gmail account.');
    return r.json();
  }
  const token = fields => json('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: client, client_secret: secret, ...fields }) });
  return {
    begin() {
      const verifier = randomBytes(48).toString('base64url'), state = randomBytes(32).toString('hex');
      const params = new URLSearchParams({ client_id: client, redirect_uri: redirect, response_type: 'code', scope: scopes.join(' '),
        access_type: 'offline', prompt: 'consent', state, code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url') });
      return { verifier, state, url: 'https://accounts.google.com/o/oauth2/v2/auth?' + params };
    },
    async finish(code, verifier) {
      let auth = await token({ grant_type: 'authorization_code', redirect_uri: redirect, code, code_verifier: verifier });
      if (!auth.access_token || !scopes.every(s => String(auth.scope).split(' ').includes(s))) throw new Error('Grant both Gmail permissions.');
      let expires = Date.now() + auth.expires_in * 1000;
      let refreshing;
      async function api(path, body) {
        if (Date.now() + 30000 >= expires) {
          if (!auth.refresh_token) throw new Error('Reconnect Gmail.');
          refreshing ??= token({ grant_type: 'refresh_token', refresh_token: auth.refresh_token }).then(next => {
            auth = { ...auth, ...next };
            expires = Date.now() + next.expires_in * 1000;
          }).finally(() => { refreshing = undefined; });
          await refreshing;
        }
        return json(base + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + auth.access_token, 'content-type': 'application/json' },
          ...(body && { body: JSON.stringify(body) }) });
      }
      const address = mailbox((await api('/profile')).emailAddress);
      return {
        address,
        async send({ to, subject, text }) {
          // Keep each RFC 2047 encoded word short and split on Unicode scalar boundaries.
          const words = Array.from(subject).reduce((parts, ch) => {
            if (Buffer.byteLength(parts.at(-1) + ch) > 42) parts.push('');
            parts[parts.length - 1] += ch;
            return parts;
          }, ['']).map(s => '=?UTF-8?B?' + Buffer.from(s).toString('base64') + '?=');
          const body = Buffer.from(text).toString('base64').match(/.{1,76}/g)?.join('\r\n') ?? '';
          const mime = ['From: ' + address, 'To: ' + mailbox(to), 'Subject: ' + words.join('\r\n '), 'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', body].join('\r\n');
          const sent = await api('/messages/send', { raw: Buffer.from(mime).toString('base64url') });
          if (!sent.id || !sent.threadId) throw new Error('Check Gmail Sent before trying again.');
          return { id: sent.id, threadId: sent.threadId };
        },
        async replies(sent, to) {
          const thread = await api('/threads/' + encodeURIComponent(sent.threadId) + '?format=full');
          const messages = thread.messages ?? [], start = messages.findIndex(m => m.id === sent.id);
          if (start < 0) return [];
          const header = (m, name) => m.payload?.headers?.find(h => h.name.toLowerCase() === name)?.value ?? '';
          const chain = new Set([header(messages[start], 'message-id')].filter(Boolean));
          let newerOutgoing = false;
          const replies = [];
          for (const m of messages.slice(start + 1)) {
            if (m.labelIds?.some(l => ['DRAFT','SPAM','TRASH'].includes(l))) continue;
            const parent = header(m, 'in-reply-to').trim();
            const linked = parent && chain.has(parent);
            if (m.labelIds?.includes('SENT') && !linked) { newerOutgoing = true; continue; }
            if ((parent && chain.size || newerOutgoing) && !linked) continue;
            const from = header(m, 'from');
            const addr = (/<([^<>]+)>$/.exec(from)?.[1] ?? from).trim().toLowerCase();
            if (addr !== to) {
              if (linked && !m.labelIds?.includes('SENT')) replies.push({ id: m.id, otherSender: true });
              continue;
            }
            const child = header(m, 'message-id');
            if (child) chain.add(child);
            replies.push({ id: m.id, text: plainText(m.payload) || m.snippet || '' });
          }
          return replies;
        },
      };
    },
  };
}
