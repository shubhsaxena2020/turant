import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const harness = dirname(fileURLToPath(import.meta.url));
const prototype = resolve(harness, '../prototype');
const shots = join(harness, 'dash-shots');
const port = 5440;
const origin = 'http://127.0.0.1:' + port;
const require = createRequire(import.meta.url);
const { chromium } = require(resolve(prototype, '../../bfb-round4/brain/node_modules/playwright-core'));

// Exercise the actual account handler with a fresh MemoryStore and an ephemeral signing key.
delete process.env.DATABASE_URL;
delete process.env.VERCEL;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.VITE_LOCAL_BRAIN_URL = origin + '/offline';
process.chdir(prototype);
const { handler, handles } = await import(pathToFileURL(join(prototype, 'server/http.mjs')));
const dist = join(prototype, 'dist');
const index = await readFile(join(dist, 'index.html'));
const { build } = require(join(prototype, 'node_modules/esbuild'));
const fixture = await build({ stdin: { contents: [
  "export { newReport } from './src/lib/report'",
  "export { saveReport } from './src/lib/storage'",
  "export { currentProfile } from './src/lib/account'",
  "export { publishCase, changeCase } from './src/lib/caseStore'",
  "export { markStep, recordCall } from './src/lib/case'",
  "export { readSessions } from './src/lib/sessionLog'",
].join('\n'), resolveDir: prototype }, bundle: true, write: false, format: 'esm',
  define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"production"' } });
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
const password = randomBytes(20).toString('hex');
let server, browser;
try {
  // Serve the actual release bundle, plus a test-only module for seeding browser storage.
  server = createServer(async (req, res) => {
    const path = new URL(req.url, origin).pathname;
    if (handles(path)) return handler(req, res);
    if (path === '/fixture.js') {
      res.writeHead(200, { 'Content-Type': mime['.js'] });
      return res.end(fixture.outputFiles[0].contents);
    }
    if (!extname(path) && !path.startsWith('/api/')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(index);
    }
    const file = resolve(dist, '.' + path);
    if (file.startsWith(dist + sep)) {
      try {
        const bytes = await readFile(file);
        res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' });
        return res.end(bytes);
      } catch { /* Unknown asset. */ }
    }
    res.writeHead(404).end();
  });
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(port, '127.0.0.1', ok); });
  console.log('Local dashboard build ready on port 5440.');
  browser = await chromium.launch({ headless: true, args: ['--disable-webgl', '--disable-background-networking'] });
  const context = await browser.newContext({ viewport: { width: 393, height: 786 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  let assistantAvailable = false;
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/chat') return route.fulfill({
      json: route.request().method() === 'GET' ? { available: assistantAvailable } : { reply: 'Review your saved details.' },
    });
    if (url.pathname.startsWith('/offline/') || url.pathname.startsWith('/api/') &&
        !/^\/api\/(auth\/|profile(?:$|\/export$)|account$)/.test(url.pathname))
      return route.fulfill({ status: 503, json: { available: false } });
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  async function dashboard() {
    await page.locator('.account-pill').click();
    await page.getByRole('heading', { name: 'Savings and outcomes' }).waitFor();
  }
  async function signup(name, email) {
    await page.goto(origin + '/signup');
    await page.locator('[name=name]').fill(name);
    await page.locator('[name=email]').fill(email);
    await page.locator('[name=password]').fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL('**/profile?welcome=1');
  }
  async function fits() {
    const size = await page.evaluate(() => ({ width: innerWidth, page: document.documentElement.scrollWidth }));
    assert.ok(size.page <= size.width, 'Dashboard fits the viewport at ' + size.width);
  }
  const outcome = page.getByRole('region', { name: 'Savings and outcomes' });
  const cases = page.getByRole('region', { name: 'Cases on this device' });
  const sessions = page.getByRole('region', { name: 'Session history' });
  const login = page.getByRole('region', { name: 'Profile and login' });
  const privacy = page.getByRole('region', { name: 'Data and privacy' });
  const value = label => outcome.locator('dt', { hasText: label }).locator('..').locator('dd');
  async function signin(email) {
    await login.getByRole('link', { name: 'Sign in to your dashboard' }).click();
    await page.locator('[name=email]').fill(email);
    await page.locator('[name=password]').fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await login.getByText(email, { exact: true }).waitFor();
  }

  await page.goto(origin + '/dashboard');
  try {
    await page.getByRole('link', { name: 'Sign in to your dashboard' }).waitFor({ timeout: 120000 });
  } catch (error) {
    // No credentials have been entered at this stage. Include the cold-start failure in the test result.
    throw new Error('Guest dashboard did not open. ' + errors.join(' ') + ' ' +
      (await page.locator('body').innerText()).slice(0, 400), { cause: error });
  }
  for (const path of ['/api/profile', '/api/profile/export']) {
    assert.equal(await page.evaluate(async path => (await fetch(path)).status, path), 401);
  }
  await cases.getByText('No cases saved on this device.').waitFor();
  await signup('Mira', 'mira@example.test');
  await page.getByLabel('Voice replies').uncheck();
  await page.getByLabel('Mobile number (optional)').fill('9876543210');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await page.waitForURL('**/home');
  await dashboard();
  await login.getByText('9876543210').waitFor();
  await login.getByText('Computer', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Dashboard' }).click();

  // Type a story, confirm a real block step and let the report flow persist both the case and the session.
  await page.goto(origin + '/report?mode=guided');
  await page.getByRole('button', { name: 'Save languages' }).click();
  if (!await page.locator('#typed').isVisible()) await page.getByRole('button', { name: 'Type instead' }).click();
  await page.locator('#typed').fill('I lost Rs 5000 from my SBI account yesterday via UPI.');
  await page.getByTestId('typed-send').click();
  await page.getByRole('button', { name: 'Read block script' }).click();
  await page.getByRole('button', { name: 'Blocked', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm this change' }).click();
  await page.getByRole('heading', { name: 'Call 1930', exact: true }).waitFor();
  await dashboard();
  await sessions.getByText(/Reporting step saved/).waitFor();
  console.log('Verified signup, profile, guided intake and the saved reporting step.');
  assert.equal(await value('Reported lost').innerText(), '₹5,000');
  assert.equal(await value('Blocked').innerText(), 'Not recorded yet');

  // Fixtures use the app's local stores and case transitions. One case intentionally has no report index row.
  await page.evaluate(async () => {
    const { newReport, saveReport, currentProfile, publishCase, changeCase, markStep, recordCall } = await import('/fixture.js');
    const make = (id, date, bank, amount) => {
      const r = newReport('en-IN', { now: new Date(date) });
      Object.assign(r, { id, ownerId: currentProfile().id, status: 'ready', fields: {
        bank: { value: bank, source: 'edited', confidence: 1 },
        amount: { value: amount, source: 'edited', confidence: 1 },
      } });
      return r;
    };
    const done = make('fixture-done', '2026-09-01', 'ICICI Bank', 1200);
    await saveReport(done);
    await publishCase(done.id, done.fields, null, new Date(done.createdAt), undefined, undefined, done);
    await changeCase(done.id, c => markStep(markStep(recordCall(c, 'TESTREF'), 'bank', true), 'portal', true));
    const recovered = make('fixture-recovery', '2026-10-15', 'HDFC Bank', 800);
    const debit = { id: 'd', sourceIds: [], origins: [], amountMinor: 80000, currency: 'INR', bank: 'HDFC Bank',
      rail: 'UPI', direction: 'debit', status: 'posted', time: null, reference: { label: 'UTR', value: 'TEST01' }, decision: 'disputed' };
    const credit = { ...debit, id: 'c', direction: 'credit', decision: 'recovered', amountMinor: 30000, linkedDebitId: 'd' };
    await publishCase(recovered.id, recovered.fields, null, new Date(recovered.createdAt),
      { transactions: [debit, credit], evidence: [], issues: [], narrative: [] }, undefined, recovered);
    await changeCase(recovered.id, c => recordCall(c, ''));
    const older = make('fixture-older', '2026-08-01', 'Axis Bank', 50);
    delete older.ownerId;
    await saveReport(older);
  });
  await page.reload();
  await outcome.getByText('₹7,000', { exact: true }).waitFor();
  assert.equal(await value('Recovered').innerText(), '₹300');
  assert.equal(await value('Held').innerText(), 'Not recorded yet');
  await outcome.getByText('5 done · 6 left').waitFor();
  await outcome.getByText('1 case needs follow-up').waitFor();
  assert.equal(await cases.locator('.case-row').count(), 4);
  assert.match(await cases.locator('.case-row').first().innerText(), /5,000/);
  const legacy = cases.getByRole('checkbox');
  await legacy.check();
  await outcome.getByText('₹7,050', { exact: true }).waitFor();
  await legacy.uncheck();
  await outcome.getByText('₹7,000', { exact: true }).waitFor();

  await cases.getByRole('button', { name: 'Done', exact: true }).click();
  assert.equal(await cases.locator('.case-row').count(), 1);
  await cases.getByRole('link', { name: /ICICI Bank/ }).click();
  await page.getByTestId('complaint').waitFor();
  await dashboard();
  await cases.getByRole('button', { name: 'Open', exact: true }).click();
  const search = cases.getByRole('searchbox');
  await search.fill('hdfc');
  await cases.getByRole('link', { name: /HDFC Bank/ }).waitFor();
  assert.equal(await cases.locator('.case-row').count(), 1);
  await cases.getByRole('link', { name: /HDFC Bank/ }).click();
  await page.getByTestId('mission').waitFor();
  await dashboard();
  await search.fill('5,000');
  assert.equal(await cases.locator('.case-row').count(), 1);
  await search.fill('missing bank');
  await cases.getByText('No cases match this search and filter.').waitFor();
  await search.fill('');

  await login.getByRole('link', { name: 'Edit name and profile' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Mira Shah');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await login.getByText('Mira Shah', { exact: true }).waitFor();
  const download = page.waitForEvent('download');
  await privacy.getByRole('button', { name: 'Export my account data (JSON)' }).click();
  const file = await download;
  assert.equal(file.suggestedFilename(), 'turant-profile.json');
  const exported = JSON.parse(await readFile(await file.path(), 'utf8'));
  assert.equal(exported.email, 'mira@example.test');
  assert.equal(exported.name, 'Mira Shah');
  assert.ok(exported.recent_signins.length);
  assert.ok(!('password_hash' in exported || 'reports' in exported || 'sessions' in exported));

  // A deterministic browser recognition result exercises the call UI without opening a microphone.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined });
    let once = true;
    window.SpeechRecognition = class {
      start() {
        if (!once || !document.querySelector('[data-testid="call"]')) return;
        once = false;
        this.timer = setTimeout(() => {
          const result = Object.assign([{ transcript: 'Please repeat the question', confidence: 1 }], { isFinal: true });
          this.onresult?.({ results: [result] });
        }, 20);
      }
      stop() { clearTimeout(this.timer); this.onend?.(); }
      abort() { clearTimeout(this.timer); this.onend?.(); }
    };
  });
  assistantAvailable = true;
  await page.goto(origin + '/report?speech=browser');
  await page.getByTestId('chat').waitFor();
  if (!await page.getByTestId('chat-typed').isVisible()) await page.getByRole('button', { name: 'Type instead' }).click();
  await page.getByTestId('chat-typed').fill('What should I do next?');
  await page.getByTestId('chat-send').click();
  await page.getByTestId('chat-turant').filter({ hasText: 'Review your saved details.' }).waitFor();
  await page.getByTestId('open-call').click();
  await page.getByTestId('call-mic').click();
  await page.getByTestId('call-you').filter({ hasText: 'Please repeat the question' }).waitFor();
  await page.getByTestId('call-end').click();
  await page.getByRole('button', { name: 'Back to chat' }).click();
  await page.getByTestId('open-guided').click();
  await page.getByTestId('greeting').waitFor();
  await dashboard();
  assistantAvailable = false;
  await page.goto(origin + '/report?speech=browser');
  await page.getByTestId('greeting').waitFor();
  if (!await page.locator('#typed').isVisible()) await page.getByRole('button', { name: 'Type instead' }).click();
  await page.locator('#typed').fill('Please repeat the question');
  await page.getByTestId('typed-send').click();
  await dashboard();
  for (const mode of ['Talk', 'Call', 'Chat', 'Guided']) {
    await sessions.getByText(mode, { exact: true }).first().waitFor();
  }
  const callRow = sessions.locator('li').filter({ has: page.getByText('Call', { exact: true }) });
  assert.match(await callRow.innerText(), /1 turn\b/);
  assert.match(await callRow.innerText(), /English/);
  assert.doesNotMatch(await sessions.innerText(), /Please repeat the question|What should I do next/);
  const sessionRows = await page.evaluate(async owner => {
    const { readSessions } = await import('/fixture.js');
    return readSessions(owner);
  }, exported.id);
  for (const s of sessionRows) {
    assert.deepEqual(Object.keys(s).sort(), ['id', 'owner', 'mode', 'started', 'ended', 'turns', 'languages', 'results'].sort());
    assert.ok(s.ended >= s.started);
  }
  console.log('Verified case filters, account export and all four session modes.');

  await mkdir(shots, { recursive: true });
  for (const [width, height] of [[393, 786], [360, 640], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(async () => { await document.fonts.ready; scrollTo(0, 0); });
    await fits();
    await page.screenshot({ path: join(shots, 'dashboard-' + width + 'x' + height + '.png'), animations: 'disabled' });
    if (width === 393) {
      for (const [name, section] of [['cases', cases], ['sessions', sessions]]) {
        await section.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
        const heading = await section.getByRole('heading').first().boundingBox();
        const mast = await page.locator('.mast').boundingBox();
        assert.ok(heading.y >= mast.y + mast.height, 'Section heading clears the mobile header');
        await page.screenshot({ path: join(shots, 'dashboard-' + name + '-393x786.png'), animations: 'disabled' });
      }
    }
  }

  await login.getByRole('button', { name: 'Sign out', exact: true }).click();
  await login.getByRole('link', { name: 'Sign in to your dashboard' }).waitFor();
  assert.equal(await cases.locator('.case-row').count(), 4);
  assert.equal(await value('Reported lost').innerText(), '₹50');
  assert.equal(await sessions.locator('li').count(), 0);

  await signin('mira@example.test');
  await login.getByText('Mira Shah', { exact: true }).waitFor();
  assert.equal(await login.locator('li').count(), 2);
  await login.getByRole('button', { name: 'Sign out everywhere' }).click();
  await login.getByRole('link', { name: 'Sign in to your dashboard' }).waitFor();

  await signup('Dev', 'dev@example.test');
  await dashboard();
  const other = await page.evaluate(async id => {
    const session = await fetch('/api/auth/refresh', { method: 'POST', headers: {
      'Content-Type': 'application/json', 'X-Turant-Client': '1',
    }, body: '{}' }).then(r => r.json());
    const res = await fetch('/api/profile/export?user_id=' + encodeURIComponent(id), {
      headers: { Authorization: 'Bearer ' + session.access },
    });
    return { status: res.status, email: (await res.json()).email };
  }, exported.id);
  assert.deepEqual(other, { status: 200, email: 'dev@example.test' });
  assert.equal(await value('Reported lost').innerText(), 'Not recorded yet');
  await privacy.getByText('Delete my account', { exact: true }).click();
  await privacy.getByLabel('Type DELETE to confirm').fill('DELETE');
  await privacy.getByRole('button', { name: 'Permanently delete account' }).click();
  await login.getByRole('link', { name: 'Sign in to your dashboard' }).waitFor();
  await signin('mira@example.test');
  await context.setOffline(true);
  await privacy.getByText('Clear this device', { exact: true }).click();
  await privacy.getByLabel('Type CLEAR to confirm').fill('CLEAR');
  await privacy.getByRole('button', { name: 'Erase device data' }).click();
  await cases.getByText('No cases saved on this device.').waitFor();
  await privacy.getByText('Device records cleared. Connect to sign out.').waitFor();
  await context.setOffline(false);
  await login.getByRole('button', { name: 'Sign out', exact: true }).click();
  await login.getByRole('link', { name: 'Sign in to your dashboard' }).waitFor();
  await page.reload();
  await cases.getByText('No cases saved on this device.').waitFor();
  assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('turant.session.')).length), 0);
  assert.equal(await page.evaluate(async owner => {
    const { readSessions } = await import('/fixture.js');
    return (await readSessions(owner)).length;
  }, exported.id), 0);
  assert.deepEqual(errors, []);
  console.log('Dashboard journey passed on port 5440. Verified all five sections and three viewport sizes.');
} finally {
  await browser?.close();
  if (server?.listening) await new Promise(done => server.close(done));
}
