// Run with the lane app on 5422, an isolated brain on 8822 and TURANT_PLAYWRIGHT_DIR set.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(resolve(process.env.TURANT_PLAYWRIGHT_DIR, 'package.json'));
const { chromium, devices } = require('playwright');
const origin = 'http://localhost:5422';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-fake-device-for-media-stream'] });
try {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const { targetInfo } = await cdp.send('Target.getTargetInfo');
  const permission = setting => cdp.send('Browser.setPermission', {
    permission: { name: 'microphone' }, setting, origin, browserContextId: targetInfo.browserContextId,
  });
  await permission('denied');
  await page.goto(origin + '/report?mode=call&speech=gpu');
  const mic = page.getByTestId('call-mic');
  await mic.click();
  await page.getByText(/Turant needs the microphone/).waitFor();
  assert.equal(await page.getByTestId('call-end').isVisible(), false, 'Denied call must finish');
  await permission('granted');
  await mic.click();
  await page.locator('[data-testid="call-mic"][data-state="listening"]').waitFor();
  assert.equal(await page.getByTestId('call-end').isVisible(), true);
  await page.getByTestId('call-end').click();
  console.log('Denied, granted, restarted and reached Listening in the same tab.');
} finally {
  await browser.close();
}
