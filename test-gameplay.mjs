import { chromium } from 'playwright';

const chromePath = process.env.LOCALAPPDATA + '\\ms-playwright\\chromium-1260\\chrome-win64\\chrome.exe';
const browser = await chromium.launch({
  executablePath: chromePath,
  args: ['--no-sandbox', '--disable-gpu']
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

const errors = [];
page.on('pageerror', err => errors.push('PAGE_ERROR: ' + err.message));

const scratchpad = process.argv[2] || '.';

console.log('Loading game...');
await page.goto('http://127.0.0.1:5173/', { timeout: 30000, waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);

// Click Quick Play
console.log('Starting race...');
await page.locator('button:has-text("QUICK PLAY")').first().click({ force: true });
await page.waitForTimeout(2000);

// Play the game - press keys
console.log('Playing... pressing keys');
for (let i = 0; i < 5; i++) {
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(500);
  await page.keyboard.press('Space');
  await page.waitForTimeout(500);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(500);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(500);
  await page.keyboard.press('Space');
  await page.waitForTimeout(500);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(500);
}

await page.screenshot({ path: `${scratchpad}/game-mid.png` });
console.log('Mid-game screenshot saved');

// Check HUD text
const scoreText = await page.locator('[style*="font-weight: 900"][style*="gold"]').first().textContent().catch(() => 'N/A');
const timerText = await page.locator('[style*="font-weight: 700"]').nth(1).textContent().catch(() => 'N/A');
console.log(`Score visible: ${scoreText}, Timer area found`);

console.log('\n=== PAGE ERRORS ===');
if (errors.length > 0) {
  errors.forEach((e, i) => console.log(`${i + 1}. ${e}`));
} else {
  console.log('None.');
}

await browser.close();
console.log('\nDone.');
