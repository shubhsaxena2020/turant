import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const home = 'https://cybercrime.gov.in/home';
const sim = 'https://portal-sim.invalid/';

export async function openPortal(mode, { headless = false } = {}) {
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
    await page.goto(mode === 'sim' ? sim : home, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.getByText('Register a Complaint', { exact: true }).filter({ visible: true }).waitFor();
    // This is the public home entry. It only opens the complaint terms. Never reuse it inside a complaint.
    if (page.url() !== (mode === 'sim' ? sim : home)) throw Error();
    await page.getByText('Register a Complaint', { exact: true }).filter({ visible: true }).click();
    return { page, close: () => browser.close() };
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

function control(scope, name) {
  // Match accessible labels and placeholders first. Also recognise conventional name attributes.
  const named = scope.locator('input[name],textarea[name],select[name]');
  return { async find() {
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
  } };
}

async function fill(scope, pattern, value, title, onVerified) {
  const input = await control(scope, pattern).find();
  if (!input) throw Error('Cannot identify ' + title);
  const before = await input.inputValue();
  if (await input.evaluate(e => e.tagName === 'SELECT')) {
    if (before && (await input.locator('option:checked').innerText()).trim() === value) return;
    if (before) throw Error('Review existing ' + title);
    await input.selectOption({ label: value });
    if ((await input.locator('option:checked').innerText()).trim() !== value) throw Error('Check ' + title);
  } else {
    if (before && before !== value) throw Error('Review existing ' + title);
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
  next: /^(?:save (?:&|and) next|next|continue|preview(?:\s*(?:&|and)\s*next)?)$/i,
};
async function click(page, action) {
  if (await finalControl(page).count()) throw Error('Review controls on the laptop');
  const target = page.getByRole('button', { name: buttons[action] }).or(page.getByRole('link', { name: buttons[action] })).filter({ visible: true });
  if (await target.count() !== 1) throw Error('Review controls on the laptop');
  const unsafe = await target.evaluate(el => ['id','name','value','title','formaction','onclick','href'].some(k =>
    /(?:final.?submit|submit.?complaint|register.?complaint|confirm.?submit)/i.test(el.getAttribute(k) || '')));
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
  const loginVisible = auth || await control(page, otp).find() || await control(page, captcha).find();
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
  await fill(page, otp, value, 'OTP');
  const answer = await control(page, captcha).find();
  if (answer) await answer.scrollIntoViewIfNeeded();
}
export async function captchaImage(page, mode) {
  checkPage(page, mode);
  const image = page.locator('img[alt*=captcha i],img[id*=captcha i],canvas[aria-label*=captcha i],img[src*=captcha i]').filter({ visible: true });
  if (await image.count() !== 1) return null;
  return 'data:image/png;base64,' + (await image.screenshot({ timeout: 2500 })).toString('base64');
}
export async function relayCaptcha(page, mode, answer) {
  checkPage(page, mode);
  await fill(page, captcha, answer, 'captcha answer');
  await click(page, 'login');
}

export async function fillComplaint(page, mode, draft, checkpoint) {
  const seen = new Set();
  let paymentsChecked = false;
  const stages = Object.entries(sections);
  for (let step = 0; step < 7; step++) {
    checkPage(page, mode);
    // A preview or final action always wins over form labels still visible in the page.
    const current = async () => {
      if (await page.getByRole('heading', { name: sections.preview }).count()) return 'preview';
      if (await finalControl(page).count()) throw Error('Check the final action on the laptop');
      const matches = [];
      for (const [key, pattern] of stages.slice(1)) {
        if (await page.getByRole('heading', { name: pattern }).count()) matches.push(key);
      }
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
    await checkpoint('Filling ' + stage + ' details');
    if (stage === 'incident') {
      await mapped(page, { ...draft, category: 'Online Financial Fraud' }, ['category','time','story'], checkpoint);
      if (await control(page, fields.amount[0]).find()) {
        await transactionRows(page, draft.rows, checkpoint);
        paymentsChecked = true;
      }
    }
    if (stage === 'transactions') {
      await transactionRows(page, draft.rows, checkpoint);
      paymentsChecked = true;
    }
    if (stage === 'suspect') await mapped(page, draft, ['suspectPhone'], checkpoint);
    if (await page.locator('input[type=file]:visible').count() || await page.locator('input:invalid:visible,select:invalid:visible,textarea:invalid:visible').count()) {
      throw Error('Complete the missing fields or attach evidence on the laptop');
    }
    // Never skip known payments if the live layout differs from the published one.
    if (stage === 'complainant' && !paymentsChecked) {
      // After manual navigation the person checks all rows on the laptop before moving to preview.
      throw Error('Check the payment rows on the laptop, then open Preview');
    }
    if (mode === 'live') await new Promise(resolve => setTimeout(resolve, 1500));
    await click(page, 'next');
  }
  throw Error('Review this screen on the laptop');
}

export function extractAcknowledgement(text) {
  const refs = Array.from(text.matchAll(/^\s*(?:complaint\s+)?acknowledg(?:e)?ment\s*(?:number|no\.?|id)\s*[:#-]?\s*([0-9]{6,24})\s*$/gim), m => m[1]);
  return refs.length === 1 ? refs[0] : null;
}

export async function readConfirmation(page, mode) {
  checkPage(page, mode);
  if (mode !== 'live' || !await page.getByRole('heading', { name: /^(?:complaint (?:submitted|registered)(?: successfully)?|complaint confirmation|acknowledgement)$/i }).count()) return null;
  return extractAcknowledgement(await page.locator('body').first().innerText());
}

