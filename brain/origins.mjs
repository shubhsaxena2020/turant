const defaults = [
  'https://turant-app.vercel.app', 'https://turant-voice.vercel.app',
  'http://localhost:4400', 'http://127.0.0.1:4400', 'http://localhost:5400',
];

export function browserOrigins(extra = '') {
  return new Set([...defaults, ...extra.split(/[\s,]+/)].filter((value) => {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) && !url.hostname.includes('*') && url.origin === value;
    } catch {
      return false;
    }
  }));
}

export function browserAccess(req, res, origins, method) {
  res.setHeader('vary', 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers, Access-Control-Request-Private-Network');
  const origin = req.headers.origin;
  if (!origins.has(origin)) return 403;
  res.setHeader('access-control-allow-origin', origin);
  if (req.method !== 'OPTIONS') return req.method === method ? 200 : 405;
  if (req.headers['access-control-request-method'] !== method) return 405;
  const headers = String(req.headers['access-control-request-headers'] ?? '').toLowerCase().split(',').map(h => h.trim()).filter(Boolean);
  if (headers.some(h => !['content-type', 'x-turant-rid'].includes(h))) return 403;
  res.setHeader('access-control-allow-methods', method);
  res.setHeader('access-control-allow-headers', 'Content-Type, X-Turant-Rid');
  res.setHeader('access-control-allow-private-network', 'true');
  res.setHeader('access-control-max-age', '600');
  return 204;
}
