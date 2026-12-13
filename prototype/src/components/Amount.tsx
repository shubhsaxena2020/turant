import { formatMoney } from '../lib/format';

export function Amount({ value, currency }: { value: number; currency?: string }) {
  return <span>{formatMoney(value, currency)}</span>;
}
