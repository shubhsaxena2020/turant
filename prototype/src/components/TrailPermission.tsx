import type { publicInputs } from '../lib/trail';

export type LookupPreview = ReturnType<typeof publicInputs>;

export function TrailPermission({ input, approval, onChange }: {
  input: LookupPreview; approval: string; onChange: (value: string) => void;
}) {
  if (!Object.keys(input).length) return null;
  const key = JSON.stringify(input);
  return <label className="my-3 block break-words">
    <input type="checkbox" checked={approval === key} onChange={e => onChange(e.target.checked ? key : '')} />{' '}
    When I confirm, search public reports for {Object.values(input).join(', ')} using DuckDuckGo or Bing, with Firecrawl or Jina as a configured fallback.
    {input.domain && ' Also check the domain registration.'}
  </label>;
}
