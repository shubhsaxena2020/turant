import { pendingQuestions, type Fields } from './report';
import { t, type StrKey } from '../i18n/strings';
import type { BrainTurn, ChatMsg } from './brain';

// Conversation and hands-free call share the guided report's on-device question queue.
export function localReply(messages: ChatMsg[], fields: Fields): BrainTurn {
  const last = messages[messages.length - 1]?.content ?? '';
  const question = pendingQuestions(fields)[0];
  const ready = !question,
    confirm = ready && /^(yes|correct|prepare|ready)\b/i.test(last.trim());
  let content = question
    ? t('en-IN', ('q_' + question) as StrKey)
    : 'Your details are ready. Shall we check them together?';
  if (/\b(helpline|1930)\b/i.test(last))
    content = 'Call 1930 to report financial cyber fraud. You can also file your complaint at cybercrime.gov.in.';
  return { reply: { role: 'assistant', content }, notes: [], ...(confirm ? { action: 'prepare' as const } : {}) };
}
