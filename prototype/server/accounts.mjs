import { randomBytes, randomUUID, createHash, timingSafeEqual, scrypt as derive } from 'node:crypto';
import { promisify } from 'node:util';
import { SignJWT, jwtVerify } from 'jose';
import { banks, languages } from '../shared/profile-options.js';

const scrypt = promisify(derive);
const digest = (s) => createHash('sha256').update(s).digest('hex');
const wrong = 'Email or password is wrong';
const fail = (status, error) => ({ status, body: { error } });
const invalid = () => fail(401, 'Please sign in again.');
const policy = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const month = 30 * 86400;
const defaults = { phone: '', city: '', state: '', bank: '', speech_lang: 'en-IN', voice_on: true };
const fields = Object.keys(defaults);
function validText(s, max, required = false) {
  return typeof s === 'string' && s.length <= max && (!required || !!s.trim()) && !/[\x00-\x1f\x7f]/.test(s);
}
function validProfile(b) {
  return (
    validText(b.name, 80, true) &&
    validText(b.city, 80) &&
    validText(b.state, 80) &&
    typeof b.phone === 'string' &&
    /^(?:(?:\+91)?[6-9]\d{9})?$/.test(b.phone) &&
    (b.bank === '' || banks.includes(b.bank)) &&
    languages.includes(b.speech_lang) &&
    typeof b.voice_on === 'boolean'
  );
}
async function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64, policy);
  return ['scrypt', policy.N, policy.r, policy.p, salt, hash.toString('hex')].join('$');
}
const dummy = ['scrypt', policy.N, policy.r, policy.p, '0'.repeat(32), '0'.repeat(128)].join('$');
async function matches(password, encoded) {
  const [, N, r, p, salt, hex] = encoded.split('$');
  const actual = await scrypt(password, salt, 64, { N: +N, r: +r, p: +p, maxmem: policy.maxmem });
  return timingSafeEqual(actual, Buffer.from(hex, 'hex'));
}
async function publicProfile(tx, u) {
  const { user_id, ...p } = await tx.profile(u.id);
  return { id: u.id, email: u.email, name: u.name, created_at: u.created_at, recent_signins: u.recent_signins ?? [], ...p };
}
/** @param {import('./store.js').AccountStore} store */
/** Admin-only: give an account a new password and sign it out everywhere. The caller must already be a checked admin. */
export async function adminSetPassword(store, email, password, date = new Date()) {
  const target = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (typeof password !== 'string' || password.length < 10 || password.length > 200) return { status: 400, body: { error: 'The new password must be at least 10 characters.' } };
  const password_hash = await passwordHash(password);
  return store.transaction(['email:' + target], async (tx) => {
    const u = await tx.byEmail(target);
    if (!u) return { status: 404, body: { error: 'No account uses that email.' } };
    await tx.setPassword(u.id, password_hash);
    await tx.invalidate(u.id, date);
    return { status: 200, body: { ok: true } };
  });
}
export function createAccounts(store, secret, { now = () => new Date(), ttl = 900 } = {}) {
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error('Account signing is unavailable.');
  const key = new TextEncoder().encode(secret);
  async function session(tx, u, date, family = randomUUID()) {
    const token = randomBytes(32).toString('base64url');
    const at = Math.floor(+date / 1000);
    const access = await new SignJWT({ ver: u.token_version })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(u.id)
      .setIssuedAt(at)
      .setExpirationTime(at + ttl)
      .setIssuer('turant')
      .setAudience('turant-app')
      .sign(key);
    await tx.insertToken({
      id: randomUUID(),
      user_id: u.id,
      family_id: family,
      token_hash: digest(token),
      expires_at: new Date(+date + month * 1000),
    });
    return { status: 200, refresh: token, body: { access, profile: await publicProfile(tx, u) } };
  }
  return async function dispatch(action, { body: b = {}, ip = '', refresh = '', access = '', userAgent = '' } = {}) {
    const date = now();
    if (action === 'signup' || action === 'signin') {
      const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
      if (
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        typeof b.password !== 'string' ||
        !b.password.length ||
        b.password.length > 256
      )
        return fail(400, 'Enter a valid email and password.');
      if (action === 'signup' && (!validText(b.name, 80, true) || b.password.length < 10))
        return fail(400, 'Enter your name and a password of at least 10 characters.');
      const ipKey = action + ':ip:' + digest(ip),
        emailKey = 'email:' + digest(email);
      return store.transaction([ipKey, emailKey], async (tx) => {
        const signup = action === 'signup';
        const since = new Date(+date - (signup ? 60 : 15) * 60000);
        if (
          (await tx.count(ipKey, since)) >= (signup ? 5 : 20) ||
          (!signup && (await tx.count(emailKey, since)) >= 5)
        )
          return fail(429, 'Too many attempts. Try again later.');
        let u = await tx.byEmail(email);
        if (signup) {
          await tx.hit(ipKey, date);
          const password_hash = await passwordHash(b.password);
          if (u) return fail(400, wrong);
          u = { id: randomUUID(), email, name: b.name.trim(), password_hash, token_version: 0, created_at: date };
          await tx.create(u, { ...defaults, updated_at: date });
        } else if (!(await matches(b.password, u?.password_hash ?? dummy)) || !u) {
          await tx.hit(ipKey, date);
          await tx.hit(emailKey, date);
          return fail(401, wrong);
        }
        const device = !userAgent ? 'Unknown device' : /iPad|Tablet|Android(?!.*Mobile)/i.test(userAgent)
          ? 'Tablet' : /Mobile|iPhone/i.test(userAgent) ? 'Phone' : /Windows|Macintosh|Linux|CrOS/i.test(userAgent)
          ? 'Computer' : 'Unknown device';
        const entries = [{ at: date.toISOString(), device }, ...(u.recent_signins ?? [])].slice(0, 5);
        await tx.saveSignins(u.id, entries);
        return session(tx, { ...u, recent_signins: entries }, date);
      });
    }
    if (action === 'refresh' || action === 'signout') {
      const hash = digest(refresh);
      return store.transaction(['refresh:' + hash], async (tx) => {
        const t = await tx.token(hash);
        const u = t && (await tx.user(t.user_id));
        // Re-read after acquiring the user lock: family revocation may have committed while we waited.
        const current = u && (await tx.token(hash));
        if (action === 'signout') {
          if (current) await tx.revoke(current.family_id, date);
          return { status: 200, refresh: '', body: { ok: true } };
        }
        if (!current || current.revoked_at) return { ...invalid(), refresh: '' };
        if (current.used_at) {
          await tx.revoke(current.family_id, date);
          return { ...invalid(), refresh: '' };
        }
        if (+new Date(current.expires_at) <= +date) return { ...invalid(), refresh: '' };
        await tx.use(hash, date);
        return session(tx, u, date, current.family_id);
      });
    }
    let claims;
    try {
      ({ payload: claims } = await jwtVerify(access, key, {
        algorithms: ['HS256'],
        issuer: 'turant',
        audience: 'turant-app',
        currentDate: date,
        requiredClaims: ['sub', 'iat', 'exp', 'ver'],
      }));
    } catch {
      return invalid();
    }
    return store.transaction([], async (tx) => {
      const u = await tx.user(claims.sub);
      if (!u || u.token_version !== claims.ver) return invalid();
      if (action === 'delete') {
        if (b.confirm !== 'DELETE') return fail(400, 'Type DELETE to confirm.');
        await tx.remove(u.id);
      } else if (action === 'signout-all') await tx.invalidate(u.id, date);
      else {
        if (action === 'save') {
          if (!validProfile(b)) return fail(400, 'Check your profile fields and Indian mobile number.');
          const profile = Object.fromEntries(fields.map((k) => [k, b[k]]));
          await tx.save(u.id, b.name.trim(), { ...profile, updated_at: date });
          u.name = b.name.trim();
        }
        return { status: 200, body: await publicProfile(tx, u) };
      }
      return { status: 200, body: { ok: true }, refresh: '' };
    });
  };
}
