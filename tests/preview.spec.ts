import { expect, test, type Page } from '@playwright/test';

// Development builds expose the running game for these tests.
declare const __game: any;

const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on('pageerror', (e) => list.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') list.push(m.text()); });
});
test.afterEach(async ({ page }) => { expect(errors.get(page), 'browser console errors').toEqual([]); });

async function open(page: Page) {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__game, null, { timeout: 60_000 });
  await expect(page.getByRole('heading', { name: 'Singapore Dash' }).last()).toBeVisible();
}
async function startRun(page: Page, length: 'Full Run' | 'Quick Run' = 'Quick Run') {
  await page.getByRole('button', { name: /Marina Bay Run/ }).click();
  await page.getByRole('radio', { name: length }).click();
  await page.getByRole('button', { name: 'Play with Keyboard' }).click();
  await playing(page);
}
async function startRide(page: Page) {
  await page.getByRole('button', { name: /Singapore City Ride/ }).click();
  await page.getByRole('button', { name: 'Ride with Keyboard' }).click();
  await playing(page);
}
const playing = (page: Page) => page.waitForFunction(() => __game.phase === 'playing', null, { timeout: 20_000 });
const run = (page: Page) => page.evaluate(() => { const r = __game.run; return { time: r.time, score: r.score, coins: r.coins, hits: r.hits, lane: r.lane, speed: r.speed }; });
const ride = (page: Page) => page.evaluate(() => { const r = __game.ride; return { time: r.time, score: r.score, rpm: r.rpm, speed: r.speed, zone: r.zoneSeconds, reached: r.reached }; });
const holdClock = (page: Page) => page.evaluate(() => __game.renderer.setAnimationLoop(null));

/** Advances the game quickly in fixed steps. With `play`, follows coins and avoids obstacles. */
const advanceRun = (page: Page, until: number, play: boolean) => page.evaluate(([until, play]) => {
  const g = __game, { coins, obstacles } = g.run.course;
  for (let i = 0; i < 40_000 && g.phase !== 'results' && !(g.phase === 'playing' && g.run.time >= until); i++) {
    const r = g.run;
    if (play && g.phase === 'playing') {
      const coin = coins.find((k: any) => k.at > r.time + 0.12), o = obstacles.find((k: any) => k.at > r.time);
      let want = coin && coin.at - r.time < 3 ? Math.max(-1, Math.min(1, Math.round(coin.x / 3))) : r.lane;
      if (o && o.at - r.time < 1.7 && o.kind === 'barrier' && o.lanes.includes(want)) want = [-1, 0, 1].find((l) => !o.lanes.includes(l))!;
      if (want !== r.lane) r.steer(Math.sign(want - r.lane));
      if (o?.lanes.includes(r.lane) && o.at - r.time < 0.38) { if (o.kind === 'hurdle') r.jump(); if (o.kind === 'bar') r.duck(); }
    }
    g.step(1 / 60);
  }
}, [until, play] as const);
const advanceRide = (page: Page, until: number, target = 70) => page.evaluate(([until, target]) => {
  const g = __game;
  for (let i = 0; i < 20_000 && g.phase !== 'results' && !(g.phase === 'playing' && g.ride.time >= until); i++) { g.ride.pedal = g.ride.rpm < target ? 1 : 0; g.step(1 / 60); }
  g.ride.pedal = 0;
}, [until, target] as const);

test.describe('Menu', () => {
  test('shows both modes, and every control works', async ({ page }) => {
    await open(page);
    await expect(page.getByText('Run. Ride. Discover Singapore.')).toBeVisible();
    await expect(page.getByText('Private Preview')).toBeVisible();
    await page.getByRole('button', { name: 'Turn sound off' }).click();
    await expect(page.getByRole('button', { name: 'Turn sound on' })).toBeVisible();
    await page.keyboard.press('m');
    await expect(page.getByRole('button', { name: 'Turn sound off' })).toBeVisible();
    await page.getByRole('button', { name: 'Full screen' }).click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    await page.keyboard.press('f');
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
    await page.getByRole('button', { name: 'How to Play' }).click();
    await expect(page.getByRole('dialog')).toContainText('Each hit costs 20');
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    expect(await page.evaluate(() => { scrollTo(0, 500); return scrollY; })).toBe(0);
  });

  test('offers Retry when loading fails, and recovers', async ({ page }) => {
    let blocked = true;
    await page.route('**/runner.glb', (r) => (blocked ? r.abort() : r.continue()));
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible({ timeout: 60_000 });
    blocked = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('button', { name: /Marina Bay Run/ })).toBeVisible({ timeout: 60_000 });
    errors.get(page)!.length = 0;
  });

  for (const [width, height] of [[1280, 720], [1366, 768], [1920, 1080]]) {
    test(`fits ${width} x ${height}, including after a resize`, async ({ page }) => {
      await open(page);
      await page.setViewportSize({ width, height });
      const visible = async (name: RegExp | string) => expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
      await visible(/Marina Bay Run/); await visible(/Singapore City Ride/); await visible('How to Play');
      const size = await page.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return [c.width, c.height]; });
      expect(size).toEqual([width, height]);
      await page.evaluate(() => __game.openRideIntro());
      await visible('Ride with Your Body'); await visible('Ride with Keyboard');
      await page.evaluate(() => __game.beginRide());
      await holdClock(page);
      await advanceRide(page, 999);
      for (const b of ['Ride Again', 'Main Menu']) await visible(b);
      await expect(page.getByRole('link', { name: 'Explore the Real Ride' })).toBeInViewport({ ratio: 1 });
    });
  }
});

test.describe('Marina Bay Run', () => {
  test('keyboard moves one lane at a time, jumps and ducks', async ({ page }) => {
    await open(page);
    await startRun(page);
    await page.keyboard.press('ArrowLeft');
    expect((await run(page)).lane).toBe(-1);
    await page.keyboard.press('ArrowLeft');
    expect((await run(page)).lane).toBe(-1);
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
    expect((await run(page)).lane).toBe(1);
    await page.keyboard.press('Space');
    expect(await page.evaluate(() => __game.athlete.jumping)).toBe(true);
    await expect.poll(() => page.evaluate(() => __game.athlete.jumping)).toBe(false);
    await page.keyboard.press('ArrowDown');
    expect(await page.evaluate(() => __game.athlete.ducking)).toBe(true);
  });

  test('every obstacle type costs 20 points once, and the score never goes below zero', async ({ page }) => {
    await open(page);
    await startRun(page);
    await holdClock(page);
    await advanceRun(page, 24.6, false);
    const before = await run(page);
    await advanceRun(page, 25.4, false);
    const hurdle = await run(page);
    expect(hurdle.hits).toBe(1);
    expect(hurdle.score).toBe(before.score - 20 + (hurdle.coins - before.coins) * 10);
    await page.evaluate(() => { __game.run.score = 5; });
    await advanceRun(page, 38.4, false);
    const barrier = await run(page);
    expect(barrier.hits).toBe(2);
    expect(barrier.score).toBe((barrier.coins - hurdle.coins) * 10 >= 20 ? barrier.score : 0);
    expect(barrier.score).toBeGreaterThanOrEqual(0);
    await advanceRun(page, 55.6, false);
    expect((await run(page)).hits).toBe(4);
  });

  test('three clean runs in a row avoid every obstacle, and each restart begins fresh', async ({ page }) => {
    await open(page);
    await startRun(page);
    await holdClock(page);
    const total = await page.evaluate(() => __game.run.course.coins.length);
    const memory: number[] = [];
    for (let i = 0; i < 3; i++) {
      await advanceRun(page, 999, true);
      const r = await run(page);
      expect(r.hits).toBe(0);
      expect(r.coins).toBeGreaterThan(total * 0.93);
      expect(r.score).toBe(r.coins * 10);
      const results = page.locator('.results');
      await expect(results).toContainText('Marina Bay Complete!');
      await expect(results).toContainText(r.score.toLocaleString('en-US'));
      await expect(results).toContainText('01:30');
      memory.push(await page.evaluate(() => { const m = __game.renderer.info.memory; return m.geometries + m.textures; }));
      if (i === 2) break;
      await page.getByRole('button', { name: 'Run Again' }).click();
      await expect.poll(() => page.evaluate(() => __game.phase)).toBe('countdown');
      expect(await run(page)).toMatchObject({ time: 0, score: 0, coins: 0, hits: 0, lane: 0 });
    }
    expect(memory[2]).toBe(memory[1]);
  });

  test('the full five-minute lap passes all six sections in order and can be finished cleanly', async ({ page }) => {
    await open(page);
    await startRun(page, 'Full Run');
    await holdClock(page);
    const names: string[] = [];
    for (const t of [10, 60, 110, 150, 178, 240]) { await advanceRun(page, t, true); names.push((await page.locator('.place').innerText()).replace(/\s+/g, ' ').replace(' / ', '/').toUpperCase()); }
    expect(names).toEqual(['1/6 MERLION PARK', '2/6 FULLERTON BAY', '3/6 FINANCIAL CENTRE', '4/6 MARINA BAY SANDS', '5/6 HELIX BRIDGE', '6/6 ESPLANADE']);
    await advanceRun(page, 999, true);
    const r = await run(page), total = await page.evaluate(() => __game.run.course.coins.length);
    expect(r.hits).toBe(0);
    expect(r.coins).toBeGreaterThan(total * 0.93);
    await expect(page.locator('.results')).toContainText('05:00');
    await expect(page.locator('.results')).toContainText(r.score.toLocaleString('en-US'));
  });

  test('the training partner never blocks, scores or collides', async ({ page }) => {
    await open(page);
    await startRun(page);
    await holdClock(page);
    await advanceRun(page, 24.6, false);
    const before = await run(page);
    await page.evaluate(() => { __game.run.partner.x = __game.run.x; });
    await advanceRun(page, 24.8, false);
    expect((await run(page)).hits).toBe(before.hits);
  });

  test('pause stops the clock, and losing focus pauses the game', async ({ page }) => {
    await open(page);
    await startRun(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
    const t = (await run(page)).time;
    await page.waitForTimeout(600);
    expect((await run(page)).time).toBe(t);
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect.poll(async () => (await run(page)).time).toBeGreaterThan(t);
    await page.evaluate(() => dispatchEvent(new Event('blur')));
    await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
    await page.getByRole('button', { name: 'Restart' }).click();
    await expect.poll(() => page.evaluate(() => `${__game.phase} ${__game.run.time}`)).toBe('countdown 0');
    await playing(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Main Menu' }).click();
    await expect(page.getByRole('button', { name: /Marina Bay Run/ })).toBeVisible();
  });
});

test.describe('Singapore City Ride', () => {
  test('arrow keys change pace, and pause stops the clock and scoring', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: /Singapore City Ride/ }).click();
    await expect(page.getByText('Pedal a stationary bike facing the camera')).toBeVisible();
    await page.getByRole('button', { name: 'Ride with Keyboard' }).click();
    await playing(page);
    await expect(page.getByText('Simulated RPM')).toBeVisible();
    await page.keyboard.down('ArrowUp');
    await expect.poll(async () => (await ride(page)).rpm, { timeout: 10_000 }).toBeGreaterThan(62);
    await page.keyboard.up('ArrowUp');
    await expect(page.getByText('Great pace!')).toBeVisible();
    await expect.poll(async () => (await ride(page)).speed).toBeGreaterThan(4);
    await page.keyboard.press('Escape');
    const held = await ride(page);
    await page.waitForTimeout(500);
    expect(await ride(page)).toEqual(held);
    await page.keyboard.press('Escape');
    await page.keyboard.down('ArrowDown');
    await expect.poll(async () => (await ride(page)).rpm).toBeLessThan(20);
    await page.keyboard.up('ArrowDown');
    await expect(page.getByText('Too slow')).toBeVisible();
    await expect.poll(async () => (await ride(page)).speed, { timeout: 8000 }).toBeLessThan(3);
  });

  test('only time inside the target zone scores', async ({ page }) => {
    await open(page);
    await startRide(page);
    await holdClock(page);
    await advanceRide(page, 20, 110);
    const fast = await ride(page);
    expect(fast.rpm).toBeGreaterThan(100);
    await advanceRide(page, 30, 110);
    expect((await ride(page)).score).toBe(fast.score);
  });

  test('three rides reach both checkpoints and finish with a stamp and matching score', async ({ page, context }) => {
    await open(page);
    await startRide(page);
    await holdClock(page);
    await advanceRide(page, 38);
    await expect(page.getByRole('status')).toHaveText('Checkpoint 1/2 • Marina Barrage');
    expect((await ride(page)).reached).toBe(1);
    await advanceRide(page, 69);
    await expect(page.getByRole('status')).toHaveText('Checkpoint 2/2 • Gardens by the Bay');
    for (let i = 0; i < 3; i++) {
      await advanceRide(page, 999);
      const r = await ride(page);
      expect(r.reached).toBe(2);
      expect(r.score).toBe(Math.floor(r.zone + 1e-6) * 10);
      await expect(page.getByRole('heading', { name: 'Singapore City Ride Complete!' })).toBeVisible();
      await expect(page.getByRole('img', { name: /Singapore passport stamp dated/ })).toBeVisible();
      await expect(page.locator('.done-body dl')).toContainText(r.score.toLocaleString('en-US'));
      await expect(page.locator('.done-body dl')).toContainText('2/2');
      if (i < 2) { await page.getByRole('button', { name: 'Ride Again' }).click(); await expect.poll(() => page.evaluate(() => `${__game.phase} ${__game.ride.score}`)).toBe('countdown 0'); }
    }
    const tour = page.getByRole('link', { name: 'Explore the Real Ride' });
    await expect(tour).toHaveAttribute('href', 'https://www.bromptonexperiences.com/singapore-curated-rides/r0:-brompton-city-ride');
    await expect(tour).toHaveAttribute('rel', /noopener.*noreferrer/);
    await expect(page.getByRole('link', { name: 'see all Singapore rides' })).toHaveAttribute('href', 'https://www.bromptonexperiences.com/singapore-rides');
    await context.route('https://www.bromptonexperiences.com/**', (r) => r.fulfill({ body: 'tour page' }));
    const [tab] = await Promise.all([context.waitForEvent('page'), tour.click()]);
    expect(tab.url()).toContain('brompton-city-ride');
    await tab.close();
    await expect(page.getByRole('heading', { name: 'Singapore City Ride Complete!' })).toBeVisible();
  });

  test('a rider who never pedals still finishes, without points or checkpoints', async ({ page }) => {
    await open(page);
    await startRide(page);
    await holdClock(page);
    await advanceRide(page, 999, 0);
    expect(await ride(page)).toMatchObject({ score: 0, reached: 0 });
    await expect(page.locator('.done-body dl')).toContainText('0/2');
  });
});

test.describe('Camera', () => {
  const camera = async (page: Page, failure: string | null) => {
    await page.addInitScript((name) => {
      navigator.mediaDevices.getUserMedia = async () => {
        if (name) throw new DOMException('test', name);
        const c = document.createElement('canvas');
        c.width = 640; c.height = 480;
        const x = c.getContext('2d')!;
        setInterval(() => { x.fillStyle = `hsl(${performance.now() / 50}, 20%, 50%)`; x.fillRect(0, 0, 640, 480); }, 50);
        return ((window as any).__stream = c.captureStream(20));
      };
    }, failure);
    await open(page);
    await page.getByRole('button', { name: /Marina Bay Run/ }).click();
    await page.getByRole('button', { name: 'Play with Your Body' }).click();
  };
  for (const [error, message] of [['NotAllowedError', 'The camera is blocked'], ['NotFoundError', 'No camera was found']]) {
    test(`${error} leads straight to keyboard play`, async ({ page }) => {
      await camera(page, error);
      await page.getByRole('button', { name: 'Enable Camera' }).click();
      await expect(page.getByText(message)).toBeVisible({ timeout: 20_000 });
      await page.getByRole('button', { name: 'Use Keyboard Instead' }).click();
      await playing(page);
      await page.keyboard.press('ArrowRight');
      expect((await run(page)).lane).toBe(1);
    });
  }
  test('opens only on request, prompts the player, and closes on leaving', async ({ page }) => {
    await camera(page, null);
    await expect(page.getByText('never recorded or uploaded')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__stream)).toBeUndefined();
    await page.getByRole('button', { name: 'Enable Camera' }).click();
    await expect(page.getByText('Step into view')).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => { (window as any).__tracks = (window as any).__stream.getTracks(); __game.openMenu(); });
    expect(await page.evaluate(() => (window as any).__tracks.every((t: MediaStreamTrack) => t.readyState === 'ended'))).toBe(true);
  });
});
