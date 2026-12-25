import { chromium } from 'playwright';

const chromePath = process.env.LOCALAPPDATA + '\\ms-playwright\\chromium-1260\\chrome-win64\\chrome.exe';
const browser = await chromium.launch({ executablePath: chromePath, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', err => errors.push(err.message));
const dir = process.argv[2] || '.';

await page.goto('http://127.0.0.1:5173/', { timeout: 30000, waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
await page.screenshot({ path: `${dir}/01-menu.png` });
console.log('1. Main menu captured');

// How to Play
await page.locator('button:has-text("How to Play")').click({ force: true });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${dir}/02-howtoplay.png` });
console.log('2. How to Play captured');
await page.locator('button:has-text("BACK")').click({ force: true });
await page.waitForTimeout(500);

// Settings
await page.locator('button:has-text("Settings")').click({ force: true });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${dir}/03-settings.png` });
console.log('3. Settings captured');
await page.locator('button:has-text("BACK")').click({ force: true });
await page.waitForTimeout(500);

// Leaderboard
await page.locator('button:has-text("Leaderboard")').click({ force: true });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${dir}/04-leaderboard.png` });
console.log('4. Leaderboard captured');
await page.locator('button:has-text("BACK")').click({ force: true });
await page.waitForTimeout(500);

// Quick Play - gameplay
await page.locator('button:has-text("QUICK PLAY")').first().click({ force: true });
await page.waitForTimeout(3000);
await page.screenshot({ path: `${dir}/05-game-start.png` });
console.log('5. Game start captured');

// Play with keys to get into the action
for (let i = 0; i < 3; i++) {
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.press('Space');
  await page.waitForTimeout(400);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(400);
}
await page.screenshot({ path: `${dir}/06-game-mid-marina.png` });
console.log('6. Marina Bay gameplay captured');

// Wait for level 2 transition (~20s mark)
await page.waitForTimeout(12000);
await page.screenshot({ path: `${dir}/07-game-gardens.png` });
console.log('7. Gardens by the Bay captured');

// Keep playing for level 3
await page.waitForTimeout(20000);
await page.screenshot({ path: `${dir}/08-game-sentosa.png` });
console.log('8. Sentosa captured');

// Wait for race end
await page.waitForTimeout(25000);
await page.waitForTimeout(3000);
await page.screenshot({ path: `${dir}/09-results.png` });
console.log('9. Results screen captured');

console.log('\nErrors:', errors.length ? errors.join('; ') : 'None');
await browser.close();
