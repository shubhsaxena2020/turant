import { readFile } from 'node:fs/promises';

const home = 'https://cybercrime.gov.in/home';
const sim = 'https://portal-sim.invalid/';
export class PortalPause extends Error {}

export async function openPortal(mode, { headless = mode === 'sim' && process.env.NODE_ENV === 'test' } = {}) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ headless, args: ['--renderer-process-limit=2'] });
  try {
    const context = await browser.newContext({ viewport: { width: 920, height: 780 }, acceptDownloads: false, serviceWorkers: 'block' });
    const html = mode === 'sim' && await readFile(new URL('../harness/portal-sim/index.html', import.meta.url), 'utf8');
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (mode === 'sim') return url.href === sim
        ? route.fulfill({ contentType: 'text/html', body: html }) : route.abort();
      if (url.protocol !== 'https:' || !/^(?:[\w-]+\.)*cybercrime\.gov\.in$/.test(url.hostname)) return route.abort();
      if (route.request().isNavigationRequest() && !official(url)) return route.abort();
      return route.continue();
    });
    const page = await context.newPage();
    context.on('page', popup => { if (popup !== page) void popup.close().catch(() => {}); });
    page.setDefaultTimeout(4000);
    let entryReady = false;
    try {
      await page.goto(mode === 'sim' ? sim : home, { waitUntil: 'domcontentloaded', timeout: 20000 });
      const entry = page.getByText('Register a Complaint', { exact: true }).filter({ visible: true });
      await entry.waitFor({ timeout: 10000 });
      // Only the public homepage entry opens these terms. Never reuse it inside a complaint.
      if (page.url() === (mode === 'sim' ? sim : home)) {
        await entry.click();
        await heading(page, /^Filing a Complaint on National Cyber Crime Reporting Portal$/i).first().waitFor();
        entryReady = true;
      }
    } catch { /* Keep the real screen open for the person when the public entry changes. */ }
    return { page, entryReady, close: () => browser.close() };
  } catch (e) { await browser.close(); throw e; }
}

function official(url) {
  return ['https://cybercrime.gov.in', 'https://www.cybercrime.gov.in'].includes(url.origin);
}
function checkPage(page, mode) {
  const url = new URL(page.url());
  if (mode === 'sim' ? url.href !== sim : !official(url)) throw Error('Unexpected portal page');
}

const mobile = /^(?:(?:enter|your|registered) )?mobile (?:number|no\.?)(?:\s*\*)?$/i;
const otp = /^(?:enter |your )?OTP(?: (?:number|code))?\s*\*?$/i;
const captcha = /^(?:enter |your )?(?:captcha|security code)(?: code)?\s*\*?$/i;
const heading = (page, name) => page.getByRole('heading', { name }).or(page.getByText(name)).filter({ visible: true });
const sections = {
  preview: /^(?:complaint preview|preview(?:\s*(?:&|and)\s*submit)?)$/i,
  incident: /^incident details$/i, transactions: /^(?:transaction|financial transaction) details$/i,
  suspect: /^suspect details$/i, complainant: /^complainant details$/i,
};
const section = (page, name) => page.getByRole('heading', { name })
  .or(page.getByRole('tab', { name, selected: true })).filter({ visible: true });

async function findControl(scope, name) {
  // Match accessible labels and placeholders first. Also recognise conventional name attributes.
  const named = scope.locator('input[name],textarea[name],select[name]');
  const semantic = scope.getByLabel(name).or(scope.getByPlaceholder(name)).filter({ visible: true });
  const count = await semantic.count();
  if (count > 1) throw Error('Ambiguous field');
  if (count === 1) return semantic;
  const matches = await named.evaluateAll((items, pattern) => items.flatMap((el, i) => {
    const label = el.name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ');
    return el.getClientRects().length && new RegExp(pattern, 'i').test(label) ? [i] : [];
  }), name.source);
  if (matches.length > 1) throw Error('Ambiguous field');
  return matches.length ? named.nth(matches[0]) : null;
}

async function fill(scope, pattern, value, title, onVerified, replace = false) {
  const input = await findControl(scope, pattern);
  if (!input) throw new PortalPause('Find the ' + title + ' field on the laptop.');
  const before = await input.inputValue();
  if (await input.evaluate(e => e.tagName === 'SELECT')) {
    if (before && (await input.locator('option:checked').innerText()).trim() !== value) {
      throw new PortalPause('Review existing ' + title + ' on the laptop.');
    }
    if (!before) await input.selectOption({ label: value });
    if ((await input.locator('option:checked').innerText()).trim() !== value) throw Error('Check ' + title);
  } else {
    if (!replace && before && before !== value) throw new PortalPause('Review existing ' + title + ' on the laptop.');
    await input.fill(value);
    if (await input.inputValue() !== value) throw Error('Check ' + title);
  }
  await onVerified?.(title);
}

const finalName = /^(?:confirm(?:\s*(?:&|and)\s*submit)?|final submit|submit(?: complaint)?|register complaint)$/i;
const finalControl = page => page.getByRole('button', { name: finalName }).or(page.getByRole('link', { name: finalName })).filter({ visible: true });
const buttons = {
  terms: /^I Accept$/i, phone: /^(?:get|send|generate|request) OTP$/i,
  login: /^(?:login|log in|sign in|verify OTP)$/i, add: /^add (?:another )?transaction$/i,
  financial: /^Report Financial Fraud$/i,
  next: /^(?:save (?:&|and) next|next|continue|preview(?:\s*(?:&|and)\s*next)?)$/i,
};
async function click(page, action) {
  const loginOnly = action === 'phone' || action === 'login';
  if (!loginOnly && await finalControl(page).count()) throw Error('Review controls on the laptop');
  const target = page.getByRole('button', { name: buttons[action] }).or(page.getByRole('link', { name: buttons[action] })).filter({ visible: true });
  if (await target.count() !== 1) throw Error('Review controls on the laptop');
  const unsafe = await target.evaluate((el, pattern) => {
    const visible = (el.innerText || (el.tagName === 'INPUT' ? el.value : '') || '').trim();
    if (visible && !new RegExp(pattern, 'i').test(visible)) return true;
    return ['id','name','value','title','formaction','onclick','href'].some(k =>
      /(?:final.?submit|submit.?complaint|register(?:.?a)?.?complaint|confirm.?submit)/i.test(el.getAttribute(k) || ''));
  }, buttons[action].source);
  if (unsafe) throw Error('Review controls on the laptop');
  await target.click();
}

const fields = {
  category: [/^category of complaint\s*\*?$/i, 'complaint category'],
  time: [/^(?:incident date and time|date and time of incident)\s*\*?$/i, 'incident date and time'],
  story: [/^(?:incident (?:description|details)|additional information about the incident)\s*\*?$/i, 'incident description'],
  bank: [/^(?:bank\s*\/\s*wallet\s*\/\s*merchant|name of (?:the )?bank(?:\s*\/\s*wallet\s*\/\s*merchant)?|bank name from which payment was made)\s*\*?$/i, 'source bank'],
  reference: [/^(?:transaction (?:id|reference)(?:\s*\/\s*(?:UTR(?: no\.?)?|details))?|UTR(?: no\.?)?)\s*\*?$/i, 'transaction reference'],
  date: [/^(?:date of transaction|transaction date|date\/time of transaction)\s*\*?$/i, 'transaction date'],
  amount: [/^(?:fraud amount|amount paid|transaction amount)\s*\*?$/i, 'fraud amount'],
  suspectPhone: [/^suspect(?:'s)? mobile (?:number|no\.?)\s*\*?$/i, 'suspect mobile number'],
};

async function mapped(scope, obj, keys, checkpoint) {
  for (const key of keys) {
    if (!obj[key]) continue;
    const [locator, title] = fields[key];
    await fill(scope, locator, obj[key], title, checkpoint);
  }
}

async function transactionRows(page, rows, checkpoint) {
  const groups = page.getByRole('group', { name: /^(?:payment|transaction)\s+\d+$/i }).filter({ visible: true });
  for (const [index, row] of rows.entries()) {
    let count = await groups.count();
    if (index >= count && index > 0) {
      if (!count) throw Error('Check additional payments on the laptop');
      await click(page, 'add');
      await groups.nth(index).waitFor();
      count = await groups.count();
    }
    const scope = count ? groups.nth(index) : page;
    await mapped(scope, row, ['bank','reference','date','amount'], checkpoint);
  }
  if ((await groups.count()) > rows.length) throw Error('Review extra transaction rows');
}

export async function photograph(page, mode, auth = false) {
  checkPage(page, mode);
  const loginVisible = auth || await findControl(page, otp).catch(() => true) || await findControl(page, captcha).catch(() => true);
  const mask = page.locator(loginVisible ? 'input,textarea,select' : 'input[type=password],input[autocomplete=one-time-code],input[type=tel]');
  return 'data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 62, mask: [mask], timeout: 3000 })).toString('base64');
}

export async function acceptTerms(page, mode) {
  checkPage(page, mode);
  await heading(page, /^Filing a Complaint on National Cyber Crime Reporting Portal$/i).first().waitFor();
  await click(page, 'terms');
}
export async function requestOtp(page, mode, number) {
  checkPage(page, mode);
  await fill(page, mobile, number, 'mobile number');
  await click(page, 'phone');
}
export async function relayOtp(page, mode, value) {
  checkPage(page, mode);
  await fill(page, otp, value, 'OTP', undefined, true);
  const answer = await findControl(page, captcha);
  if (answer) await answer.scrollIntoViewIfNeeded();
}
export async function captchaImage(page, mode) {
  checkPage(page, mode);
  const image = page.locator('img[alt*=captcha i],img[id*=captcha i],canvas[aria-label*=captcha i],img[src*=captcha i]').filter({ visible: true });
  if (await image.count() !== 1) return null;
  return 'data:image/png;base64,' + (await image.screenshot({ timeout: 2500 })).toString('base64');
}
export async function relayCaptcha(page, mode, answer, runtimeMobile) {
  checkPage(page, mode);
  if (!/^[6-9]\d{9}$/.test(runtimeMobile ?? '')) throw new PortalPause('Return to the runtime mobile number step.');
  const phone = await findControl(page, mobile);
  if (phone) {
    const current = (await phone.inputValue()).replace(/[\s()-]/g, '');
    if (current !== runtimeMobile && current !== '+91' + runtimeMobile) {
      throw new PortalPause('The login number changed on the laptop. End this session and start again.');
    }
  }
  await fill(page, captcha, answer, 'captcha answer', undefined, true);
  await click(page, 'login');
}

export async function loginStage(page, mode) {
  checkPage(page, mode);
  if (await findControl(page, otp)) return 'otp';
  if (await findControl(page, mobile)) return 'phone';
  return null;
}

export async function fillComplaint(page, mode, draft, checkpoint, progress = {}) {
  const seen = new Set();
  const stages = Object.entries(sections);
  for (let step = 0; step < 7; step++) {
    checkPage(page, mode);
    // A preview or final action always wins over form labels still visible in the page.
    const current = async () => {
      if (await section(page, sections.preview).count()) return 'preview';
      if (await finalControl(page).count()) throw Error('Check the final action on the laptop');
      const matches = [];
      for (const [key, pattern] of stages.slice(1)) {
        if (await section(page, pattern).count()) matches.push(key);
      }
      if (!matches.length && await page.getByRole('button', { name: buttons.financial })
        .or(page.getByRole('link', { name: buttons.financial })).count() === 1) return 'financial';
      return matches.length === 1 ? matches[0] : '';
    };
    let stage = await current();
    for (let i=0; (!stage || seen.has(stage)) && i<8; i++) {
      await new Promise(resolve => setTimeout(resolve, 300));
      stage = await current();
    }
    if (stage === 'preview') return;
    if (!stage || seen.has(stage)) throw Error('Review this screen on the laptop');
    seen.add(stage);
    if (stage === 'financial') {
      await checkpoint('Opening the financial fraud form');
      await click(page, 'financial');
      continue;
    }
    await checkpoint('Filling ' + stage + ' details');
    if (stage === 'incident') {
      await mapped(page, { ...draft, category: 'Online Financial Fraud' }, ['category','time','story'], checkpoint);
      if (await findControl(page, fields.amount[0])) {
        await transactionRows(page, draft.rows, checkpoint);
        progress.paymentsChecked = true;
      }
    }
    if (stage === 'transactions') {
      await transactionRows(page, draft.rows, checkpoint);
      progress.paymentsChecked = true;
    }
    if (stage === 'suspect') await mapped(page, draft, ['suspectPhone'], checkpoint);
    const missingFile = await page.locator('input[type=file]:visible').evaluateAll(files =>
      files.some(el => el.required && !el.files.length) || (files.length > 0 && files.every(el => !el.files.length)));
    if (missingFile || await page.locator('input:invalid:visible,select:invalid:visible,textarea:invalid:visible').count()) {
      throw new PortalPause('Complete the required fields or attach evidence on the laptop, then continue.');
    }
    // Never skip known payments if the live layout differs from the published one.
    if (stage === 'complainant' && !progress.paymentsChecked) {
      // After manual navigation the person checks all rows on the laptop before moving to preview.
      throw new PortalPause('Check the payment rows on the laptop, then open Preview.');
    }
    if (mode === 'live') await new Promise(resolve => setTimeout(resolve, 1500));
    if (await current() !== stage) throw new PortalPause('The page changed. Check the current step on the laptop.');
    await click(page, 'next');
  }
  throw Error('Review this screen on the laptop');
}

export function extractAcknowledgement(text) {
  const refs = Array.from(text.matchAll(/^\s*(?:(?:complaint\s+)?acknowledg(?:e)?ment\s*(?:number|no\.?|id)|complaint\s+ID)\s*[:#-]?\s*([0-9]{6,24})\s*$/gim), m => m[1]);
  return refs.length === 1 ? refs[0] : null;
}

export async function readConfirmation(page, mode) {
  checkPage(page, mode);
  const receiptHeading = /^(?:(?:your )?complaint (?:has been )?(?:successfully )?(?:submitted|registered)(?: successfully)?|complaint confirmation|acknowledgement)[.!]?$/i;
  const confirmation = page.getByRole('heading', { name: receiptHeading })
    .or(page.getByRole('alert').filter({ hasText: /complaint (?:has been )?(?:submitted|registered) successfully/i }));
  if (mode !== 'live' || !await confirmation.count()) return null;
  return readReceiptLabel(page);
}

export async function readReceiptLabel(page) {
  const labels = page.getByText(/^(?:(?:complaint\s+)?acknowledg(?:e)?ment\s*(?:number|no\.?|id)|complaint\s+ID)\s*[:#-]?\s*(?:\d{6,24})?$/i).filter({ visible: true });
  if (await labels.count() !== 1) return null;
  const text = await labels.evaluate(el => {
    if (el.closest('textarea,input,pre,[contenteditable=true]')) return '';
    const own = el.textContent.trim();
    if (/\d$/.test(own)) return own;
    const adjacent = el.nextElementSibling?.textContent.trim() || '';
    return /^\d{6,24}$/.test(adjacent) ? own + ' ' + adjacent : '';
  });
  return extractAcknowledgement(text);
}

