// Line art from the approved Android review board.
const paths = {
  home: 'M2.5 10.5 12 3l9.5 7.5M5 9.5V21h5v-7h4v7h5V9.5',
  cases: 'M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM3 9h18',
  speak: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5.5 11v1a6.5 6.5 0 0 0 13 0v-1M12 18.5V22M9 22h6',
  profile: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0',
  phone: 'M5 3l4-1 2 5-3 2a14 14 0 0 0 7 7l2-3 5 2-1 4c-.3 2-2 3-4 2C9 19 3 13 2.5 6.5 2.4 5 3 3.5 5 3Z',
  upi: 'M6 7h13l-4-4M18 17H5l4 4M19 7l-4 4M5 17l4-4',
  card: 'M3 5h18v14H3zM3 10h18M6 15h4',
  otp: 'M3 5h18v12h-9l-5 4v-4H3zM7 11h.2M12 11h.2M17 11h.2',
  bank: 'M2.5 8 12 3l9.5 5M4 9h16M6 12v5m6-5v5m6-5v5M3 20h18',
  plan: 'M8 6h13M8 12h13M8 18h13M3 6h.3M3 12h.3M3 18h.3',
  paper: 'M5 2.5h9l5 5V21H5zM14 2.5V8h5M8.5 12h7m-7 4h7',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  mark: 'M2 11v2m4-6v10m4-13v16m4-14v12m4-10v8m4-6v4',
  check: 'm5 12 4.3 4.3L19.5 6',
  lock: 'M6 10h12v11H6zM8.5 10V7a3.5 3.5 0 0 1 7 0v3M12 14v3',
} as const;

export function WarmIcon({ name }: { name: keyof typeof paths }) {
  return <svg className="warm-icon" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}
