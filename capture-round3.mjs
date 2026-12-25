import { chromium } from 'playwright';

const chromePath = process.env.LOCALAPPDATA + '\\ms-playwright\\chromium-1260\\chrome-win64\\chrome.exe';
const browser = await chromium.launch({ executablePath: chromePath, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', err => errors.push(err.message));
page.on('console', msg => { if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text()); });
const dir = 'D:/devel/escapesquide/screenshots-round3';

await page.goto('http://127.0.0.1:5173/', { timeout: 30000, waitUntil: 'domcontentloaded' });
await page.waitForTimeout(8000);
await page.screenshot({ path: `${dir}/01-menu.png`, timeout: 120000 });
console.log('1. Menu - done');

await page.locator('button:has-text("QUICK PLAY")').first().click({ force: true });
await page.waitForTimeout(5000);
await page.screenshot({ path: `${dir}/02-gameplay-start.png`, timeout: 120000 });
console.log('2. Gameplay start - done');

for (let i = 0; i < 10; i++) {
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(200);
}
await page.screenshot({ path: `${dir}/03-gameplay-action.png`, timeout: 120000 });
console.log('3. Gameplay action - done');

console.log(`\nERRORS: ${errors.length}`);
errors.forEach(e => console.log('  ' + e));
if (!errors.length) console.log('  None!');
await browser.close();
