import type { ReactNode } from 'react';

export function ConversationOptions({ children }: { children: ReactNode }) {
  return (
    <details className="conversation-options"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}
      onKeyDown={e => {
        if (e.key === 'Escape' && e.currentTarget.open) {
          e.currentTarget.open = false;
          e.currentTarget.querySelector('summary')?.focus();
        }
      }}>
      <summary aria-label="Conversation options">Options</summary>
      <div className="conversation-menu">{children}</div>
    </details>
  );
}
