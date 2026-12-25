import { chromium } from 'playwright';

const chromePath = process.env.LOCALAPPDATA + '\\ms-playwright\\chromium-1260\\chrome-win64\\chrome.exe';
const browser = await chromium.launch({ executablePath: chromePath, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', err => errors.push(err.message));
const dir = process.argv[2] || '.';

await page.goto('http://127.0.0.1:5173/', { timeout: 30000, waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);
await page.screenshot({ path: `${dir}/01-menu-v3.png`, timeout: 60000 });
console.log('1. Menu');

await page.locator('button:has-text("QUICK PLAY")').first().click({ force: true });
await page.waitForTimeout(5000);
await page.screenshot({ path: `${dir}/02-start-v3.png`, timeout: 60000 });
console.log('2. Start');

for (let i = 0; i < 4; i++) {
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(250);
  await page.keyboard.press('Space');
  await page.waitForTimeout(250);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(250);
}
await page.screenshot({ path: `${dir}/03-mid-v3.png`, timeout: 60000 });
console.log('3. Mid');

console.log('\nErrors:', errors.length ? errors.join('; ') : 'None');
await browser.close();
