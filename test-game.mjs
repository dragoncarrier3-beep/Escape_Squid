import { chromium } from 'playwright';

const chromePath = process.env.LOCALAPPDATA + '\\ms-playwright\\chromium-1260\\chrome-win64\\chrome.exe';
const browser = await chromium.launch({
  executablePath: chromePath,
  args: ['--no-sandbox', '--disable-gpu']
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

const errors = [];
const warnings = [];
page.on('console', msg => {
  if (msg.type() === 'error') errors.push(msg.text());
  if (msg.type() === 'warning') warnings.push(msg.text());
});
page.on('pageerror', err => errors.push('PAGE_ERROR: ' + err.message));
page.on('requestfailed', req => {
  errors.push('REQUEST_FAILED: ' + req.url() + ' - ' + (req.failure()?.errorText || 'unknown'));
});
page.on('response', res => {
  if (res.status() >= 400) {
    errors.push('HTTP_' + res.status() + ': ' + res.url());
  }
});

console.log('Navigating to http://localhost:5173/ ...');
try {
  await page.goto('http://127.0.0.1:5173/', { timeout: 30000, waitUntil: 'domcontentloaded' });
} catch (e) {
  console.log('Navigation note:', e.message.split('\n')[0]);
}

await page.waitForTimeout(5000);

const scratchpad = process.argv[2] || '.';
await page.screenshot({ path: `${scratchpad}/game-menu.png`, fullPage: false });
console.log('Screenshot saved: game-menu.png');

console.log('\n=== CONSOLE ERRORS (after menu load) ===');
if (errors.length > 0) {
  errors.forEach((e, i) => console.log(`${i + 1}. ${e}`));
} else {
  console.log('None.');
}

// Click Quick Play
try {
  // Log all visible buttons
  const buttons = await page.locator('button').all();
  console.log(`\nFound ${buttons.length} buttons:`);
  for (const btn of buttons) {
    const text = await btn.textContent();
    const visible = await btn.isVisible();
    console.log(`  - "${text}" visible=${visible}`);
  }

  const quickPlay = page.locator('button:has-text("QUICK PLAY")');
  const count = await quickPlay.count();
  console.log(`QUICK PLAY matches: ${count}`);
  if (count > 0) {
    console.log('Clicking QUICK PLAY...');
    await quickPlay.first().click({ timeout: 5000, force: true });
    await page.waitForTimeout(5000);
    await page.screenshot({ path: `${scratchpad}/game-play.png`, fullPage: false });
    console.log('Screenshot saved: game-play.png');
  } else {
    console.log('QUICK PLAY button not found');
  }
} catch (e) {
  console.log('Error clicking Quick Play:', e.message.split('\n')[0]);
  await page.screenshot({ path: `${scratchpad}/game-error.png`, fullPage: false });
}

console.log('\n=== ALL CONSOLE ERRORS ===');
if (errors.length > 0) {
  errors.forEach((e, i) => console.log(`${i + 1}. ${e}`));
} else {
  console.log('None.');
}

await browser.close();
console.log('\nDone.');
