import { chromium } from 'playwright';

const chromePath = process.env.LOCALAPPDATA + '\\ms-playwright\\chromium-1260\\chrome-win64\\chrome.exe';
const browser = await chromium.launch({ executablePath: chromePath, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', err => errors.push(err.message));
const dir = process.argv[2] || '.';

await page.goto('http://127.0.0.1:5173/', { timeout: 30000, waitUntil: 'domcontentloaded' });
await page.waitForTimeout(5000);
await page.screenshot({ path: `${dir}/01-menu-v2.png` });
console.log('1. Main menu captured');

// Quick Play - gameplay
await page.locator('button:has-text("QUICK PLAY")').first().click({ force: true });
await page.waitForTimeout(4000);
await page.screenshot({ path: `${dir}/02-game-start-v2.png` });
console.log('2. Game start captured');

// Play with keys
for (let i = 0; i < 3; i++) {
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(300);
}
await page.screenshot({ path: `${dir}/03-game-mid-v2.png` });
console.log('3. Mid-game captured');

// Wait for more gameplay
await page.waitForTimeout(15000);
for (let i = 0; i < 5; i++) {
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(200);
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
}
await page.screenshot({ path: `${dir}/04-game-later-v2.png` });
console.log('4. Later gameplay captured');

console.log('\nErrors:', errors.length ? errors.join('; ') : 'None');
await browser.close();
