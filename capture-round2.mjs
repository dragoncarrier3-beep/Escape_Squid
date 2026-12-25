import { chromium } from 'playwright';

const chromePath = process.env.LOCALAPPDATA + '\\ms-playwright\\chromium-1260\\chrome-win64\\chrome.exe';
const browser = await chromium.launch({ executablePath: chromePath, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', err => errors.push(err.message));
page.on('console', msg => { if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text()); });
const dir = 'D:/devel/escapesquide/screenshots-round2';

await page.goto('http://127.0.0.1:5173/', { timeout: 30000, waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);
await page.screenshot({ path: `${dir}/01-menu.png`, timeout: 60000 });
console.log('1. Menu - done');

// Quick Play to start gameplay
await page.locator('button:has-text("QUICK PLAY")').first().click({ force: true });
await page.waitForTimeout(5000);
await page.screenshot({ path: `${dir}/02-level1-gameplay.png`, timeout: 60000 });
console.log('2. Level 1 (Marina Bay) gameplay - done');

// Play forward to generate more of the scene
for (let i = 0; i < 8; i++) {
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(300);
}
await page.screenshot({ path: `${dir}/03-level1-action.png`, timeout: 60000 });
console.log('3. Level 1 action with obstacles/coins - done');

console.log(`\n=== ERRORS: ${errors.length} ===`);
errors.forEach((e, i) => console.log(`  ${i + 1}. ${e}`));
if (!errors.length) console.log('  None!');
await browser.close();
