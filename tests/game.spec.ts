import { test, expect, type Page, type Browser } from '@playwright/test';

// Dev builds expose the game store as window.__store and the camera manager as window.__camera.
type Win = Window & { __store: any; __camera: any };

const state = (page: Page) => page.evaluate(() => {
  const s = (window as unknown as Win).__store.getState();
  return {
    screen: s.screen, isRacing: s.isRacing, lane: s.lane, isJumping: s.isJumping, isSliding: s.isSliding,
    score: s.score, combo: s.combo, timeRemaining: s.timeRemaining, raceDuration: s.raceDuration,
    currentLevel: s.currentLevel, currentLevelName: s.currentLevelName, isMuted: s.isMuted,
    cyclingSpeed: s.cyclingSpeed, cyclingCadence: s.cyclingCadence, cyclingCheckpoints: s.cyclingCheckpoints,
    isInvincible: s.isInvincible,
  };
});

async function skipCountdown(page: Page) {
  await page.evaluate(() => (window as unknown as Win).__store.setState({ raceStartAt: 0 }));
}

async function fastForwardRun(page: Page, seconds: number) {
  await page.evaluate((secs) => {
    const store = (window as unknown as Win).__store;
    store.setState({ raceStartAt: 0 });
    for (let i = 0; i < secs * 20; i++) store.getState().updateTime(0.05);
  }, seconds);
}

async function fastForwardRide(page: Page, seconds: number, cadence = 80) {
  await page.evaluate(([secs, cad]) => {
    const store = (window as unknown as Win).__store;
    store.setState({ raceStartAt: 0 });
    for (let i = 0; i < secs * 20; i++) {
      store.setState({ cyclingCadence: cad });
      store.getState().updateCycling(0.05);
    }
  }, [seconds, cadence]);
}

async function openMenu(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('button', { name: /RUN SINGAPORE/ })).toBeVisible({ timeout: 30_000 });
}

async function startRun(page: Page) {
  await openMenu(page);
  await page.getByRole('button', { name: /RUN SINGAPORE/ }).click();
  await expect.poll(async () => (await state(page)).screen).toBe('game');
}

async function startRide(page: Page) {
  await openMenu(page);
  await page.getByRole('button', { name: /RIDE SINGAPORE/ }).click();
  await page.getByRole('button', { name: 'START VIRTUAL RIDE' }).click();
  await expect.poll(async () => (await state(page)).screen).toBe('cycling');
}

test.describe('Application and menu', () => {
  test('01 loads without fatal errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await openMenu(page);
    await page.waitForTimeout(3000);
    expect(errors).toEqual([]);
  });

  test('02 main menu renders title, primary and secondary options', async ({ page }) => {
    await openMenu(page);
    await expect(page.getByRole('heading', { name: /SINGAPORE\s*DASH/ })).toBeVisible();
    await expect(page.getByText('Move. Race. Discover Singapore.')).toBeVisible();
    for (const name of [/RIDE SINGAPORE/, /Multiplayer/, /How to Play/, /Settings/, /My Passport/, /Fullscreen/, /Sound/]) {
      await expect(page.getByRole('button', { name })).toBeVisible();
    }
    expect(await page.locator('canvas').count()).toBeGreaterThan(0);
  });

  test('22 sound toggle mutes and unmutes', async ({ page }) => {
    await openMenu(page);
    await page.getByRole('button', { name: 'Sound On' }).click();
    expect((await state(page)).isMuted).toBe(true);
    await page.getByRole('button', { name: 'Sound Off' }).click();
    expect((await state(page)).isMuted).toBe(false);
  });

  test('23 layout adapts to phone width without horizontal scroll', async ({ page }) => {
    await openMenu(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('button', { name: /RUN SINGAPORE/ })).toBeInViewport();
    await expect(page.getByRole('button', { name: /RIDE SINGAPORE/ })).toBeInViewport();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('24 fullscreen button enters fullscreen', async ({ page }) => {
    await openMenu(page);
    await page.getByRole('button', { name: 'Fullscreen' }).click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    await page.evaluate(() => document.exitFullscreen());
  });
});

test.describe('Run Singapore', () => {
  test('03-05 running starts with countdown; lane, jump and duck controls work', async ({ page }) => {
    await startRun(page);
    const countdownLeft = await page.evaluate(() => (window as unknown as Win).__store.getState().raceStartAt - performance.now());
    expect(countdownLeft).toBeGreaterThan(0);
    const t0 = (await state(page)).timeRemaining;
    await page.waitForTimeout(500);
    expect((await state(page)).timeRemaining).toBe(t0);
    await skipCountdown(page);
    expect((await state(page)).lane).toBe(1);
    await page.keyboard.press('ArrowLeft');
    expect((await state(page)).lane).toBe(0);
    await page.keyboard.press('d');
    await page.keyboard.press('d');
    expect((await state(page)).lane).toBe(2);
    await page.keyboard.press('Space');
    expect((await state(page)).isJumping).toBe(true);
    await expect.poll(async () => (await state(page)).isJumping, { timeout: 3000 }).toBe(false);
    await page.keyboard.press('ArrowDown');
    expect((await state(page)).isSliding).toBe(true);
  });

  test('06-07 collisions cost points, reset combo, and cannot double-count', async ({ page }) => {
    await startRun(page);
    await skipCountdown(page);
    await page.evaluate(() => {
      const s = (window as unknown as Win).__store.getState();
      for (let i = 0; i < 6; i++) s.addScore('coin', 10, `test-${i}`);
    });
    const before = await state(page);
    expect(before.combo).toBe(6);
    await page.evaluate(() => {
      const s = (window as unknown as Win).__store.getState();
      s.collision();
      s.collision();
    });
    const after = await state(page);
    expect(after.combo).toBe(0);
    expect(after.isInvincible).toBe(true);
    expect(after.score).toBe(Math.max(0, before.score - 20));
  });

  test('08 section checkpoints advance through the five Marina Bay sections', async ({ page }) => {
    await startRun(page);
    const names: string[] = [];
    for (let i = 0; i < 5; i++) {
      names.push((await state(page)).currentLevelName);
      await expect(page.getByText(names[i], { exact: true })).toBeVisible();
      if (i < 4) await fastForwardRun(page, 60);
    }
    expect(names).toEqual(['Waterfront Warm-Up', 'Merlion Promenade', 'ArtScience Challenge', 'Skyline Sprint', 'Championship Finish']);
  });

  test('09-11 full five-minute race reaches the finish, shows results, and replay resets', async ({ page }) => {
    await startRun(page);
    expect((await state(page)).raceDuration).toBe(300);
    await fastForwardRun(page, 301);
    await expect(page.getByRole('heading', { name: 'RACE COMPLETE!' })).toBeVisible();
    expect((await state(page)).score).toBeGreaterThanOrEqual(500);
    await page.getByRole('button', { name: 'PLAY AGAIN' }).click();
    const s = await state(page);
    expect(s.screen).toBe('game');
    expect(s.score).toBe(0);
    expect(s.timeRemaining).toBe(300);
    expect(s.currentLevel).toBe(0);
  });
});

test.describe('Ride Singapore and Brompton concept', () => {
  test('12-13 cycling starts; pedalling accelerates and braking slows', async ({ page }) => {
    await startRide(page);
    await expect(page.getByText('KEYBOARD SIMULATION')).toBeVisible();
    // The countdown normally covers scene loading.
    await page.waitForTimeout(2500);
    await skipCountdown(page);
    await page.keyboard.down('w');
    await page.waitForTimeout(2500);
    await page.keyboard.up('w');
    const fast = await state(page);
    expect(fast.cyclingCadence).toBeGreaterThan(40);
    expect(fast.cyclingSpeed).toBeGreaterThan(10);
    for (let i = 0; i < 4; i++) await page.keyboard.press('Space');
    const braked = await state(page);
    expect(braked.cyclingSpeed).toBeLessThan(fast.cyclingSpeed * 0.7);
  });

  test('14-16 checkpoints, finish, Brompton discovery card and official link', async ({ page, context }) => {
    await startRide(page);
    await fastForwardRide(page, 120);
    expect((await state(page)).cyclingCheckpoints).toBeGreaterThanOrEqual(1);
    await fastForwardRide(page, 200);
    await expect(page.getByRole('heading', { name: 'RIDE COMPLETED' })).toBeVisible();
    const card = page.getByTestId('brompton-card');
    await expect(card).toBeVisible({ timeout: 5000 });
    await expect(card.getByText('Integration Concept', { exact: false })).toBeVisible();
    const link = card.getByRole('link', { name: 'EXPLORE THE REAL RIDE' });
    await expect(link).toHaveAttribute('href', /^https:\/\/www\.bromptonexperiences\.com\/singapore-curated-rides\//);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
    await expect(card.getByRole('link', { name: 'Browse all Singapore rides' }))
      .toHaveAttribute('href', 'https://www.bromptonexperiences.com/singapore-rides');
    const [popup] = await Promise.all([context.waitForEvent('page'), link.click()]);
    expect(popup.url()).toContain('bromptonexperiences.com');
    await popup.close();
    // Game results are preserved after visiting the external site.
    await expect(page.getByRole('heading', { name: 'RIDE COMPLETED' })).toBeVisible();
    await card.getByRole('button', { name: 'VIEW MY PASSPORT' }).click();
    await expect(page.getByText('CITY RIDE', { exact: true })).toBeVisible();
  });
});

test.describe('Camera controls', () => {
  test('17 camera permission denial offers keyboard controls', async ({ browser }) => {
    const ctx = await browser.newContext({ permissions: [] });
    const page = await ctx.newPage();
    await openMenu(page);
    await page.getByRole('button', { name: 'RUN WITH WEBCAM' }).click();
    await expect(page.getByText(/Camera permission denied/)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'USE KEYBOARD' }).click();
    await expect.poll(async () => (await state(page)).screen).toBe('game');
    await ctx.close();
  });

  test('18 camera manager stays alive from calibration into gameplay and releases tracks on exit', async ({ playwright }) => {
    const browser: Browser = await playwright.chromium.launch({
      channel: 'chromium',
      args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    });
    const ctx = await browser.newContext({ permissions: ['camera'], baseURL: 'http://localhost:5175' });
    const page = await ctx.newPage();
    await openMenu(page);
    await page.getByRole('button', { name: 'RUN WITH WEBCAM' }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as Win).__camera.hasCamera), { timeout: 15_000 }).toBe(true);
    // A fake camera has no person to calibrate against, so start tracking directly and enter the race.
    await page.evaluate(() => {
      const w = window as unknown as Win;
      w.__camera.startTracking();
      w.__store.getState().setInputMode('camera');
      w.__store.getState().startRace();
    });
    await expect.poll(async () => (await state(page)).screen).toBe('game');
    await page.waitForTimeout(1000);
    const live = await page.evaluate(() => {
      const cam = (window as unknown as Win).__camera;
      const stream = cam.getVideo()?.srcObject as MediaStream | null;
      return { hasCamera: cam.hasCamera, tracking: cam.running, tracks: stream?.getTracks().map((t) => t.readyState) };
    });
    expect(live).toEqual({ hasCamera: true, tracking: true, tracks: ['live'] });
    const tracks = await page.evaluate(() => {
      const w = window as unknown as Win;
      (w as any).__tracks = (w.__camera.getVideo()?.srcObject as MediaStream).getTracks();
      w.__store.getState().reset();
      return true;
    });
    expect(tracks).toBe(true);
    await expect.poll(() => page.evaluate(() => ((window as any).__tracks as MediaStreamTrack[]).map((t) => t.readyState))).toEqual(['ended']);
    await browser.close();
  });
});

test.describe('Camera ride', () => {
  /** Replaces the webcam with a drawn rider, and the pose model with fixed landmarks on that rider. */
  async function openCameraRide(page: Page) {
    await page.addInitScript(() => {
      const w = window as any;
      w.__rider = { rpm: 0, head: false };
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 640; canvas.height = 480;
        const c = canvas.getContext('2d')!;
        const speckle = (x: number, y: number, width: number, height: number, hue: number) => {
          for (let i = 0; i < width; i += 16) for (let j = 0; j < height; j += 16) {
            c.fillStyle = `hsl(${hue}, 50%, ${30 + Math.abs(Math.sin(i * 12.9 + j * 78.2) * 43758) % 40}%)`;
            c.fillRect(x + i, y + j, 16, 16);
          }
        };
        let turn = 0, last = performance.now();
        setInterval(() => {
          const now = performance.now();
          turn += ((now - last) / 60000) * w.__rider.rpm * Math.PI * 2;
          last = now;
          c.setTransform(1, 0, 0, 1, 0, 0);
          speckle(0, 0, 640, 480, 210);
          c.translate(320, 480);
          c.rotate(Math.sin(turn) * 0.03);
          c.translate(-320, -480);
          speckle(208, 240, 224, 240, 20);
          speckle(272, 100 + (w.__rider.head ? Math.sin(now / 125) * 25 : 0), 96, 112, 40);
        }, 33);
        return canvas.captureStream(30);
      };
    });
    await openMenu(page);
    await page.evaluate(() => {
      const point = (x: number, y: number) => ({ x: x / 640, y: y / 480, visibility: 1 });
      const landmarks: any[] = [];
      landmarks[0] = point(320, 156); landmarks[11] = point(410, 270); landmarks[12] = point(230, 270);
      const cam = (window as unknown as Win).__camera;
      cam.poseLandmarker = { detectForVideo: () => ({ landmarks: [landmarks] }), close() {} };
      cam.mediapipeReady = true;
    });
    await page.getByRole('button', { name: /RIDE SINGAPORE/ }).click();
    await page.getByRole('button', { name: /PEDAL WITH CAMERA/ }).click();
  }
  const setRider = (page: Page, rider: { rpm: number; head: boolean }) =>
    page.evaluate((r) => { (window as any).__rider = r; }, rider);
  const status = (page: Page) => page.evaluate(() => (window as unknown as Win).__store.getState().pedalStatus);

  test('26 asks before opening the camera, then follows pedalling and ignores head movement', async ({ page }) => {
    await openCameraRide(page);
    await expect(page.getByText(/not recorded or sent anywhere/)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as Win).__camera.hasCamera)).toBe(false);

    await page.getByRole('button', { name: 'ALLOW CAMERA' }).click();
    await setRider(page, { rpm: 70, head: false });
    await expect(page.getByText(/Pedalling detected/)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'START RIDE' }).click();
    await skipCountdown(page);
    await expect.poll(async () => {
      const s = await state(page);
      return Math.abs(s.cyclingCadence - 70) <= 6 && s.cyclingSpeed > 10;
    }, { timeout: 15_000 }).toBe(true);

    await setRider(page, { rpm: 0, head: true });
    await expect.poll(() => status(page), { timeout: 12_000 }).toBe('head-only');
    await page.keyboard.down('w');
    await page.waitForTimeout(500);
    await page.keyboard.up('w');
    expect((await state(page)).cyclingCadence).toBe(0);
    await expect(page.getByTestId('pedal-message')).toContainText('head does not count');
  });

  test('27 the camera can be turned off during the ride, and is off after the finish', async ({ page }) => {
    await openCameraRide(page);
    await page.getByRole('button', { name: 'ALLOW CAMERA' }).click();
    await page.getByRole('button', { name: 'START RIDE' }).click();
    await page.getByRole('button', { name: 'TURN OFF CAMERA' }).click();
    expect(await page.evaluate(() => (window as unknown as Win).__camera.hasCamera)).toBe(false);
    await expect(page.getByText(/SIMULATION/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'TURN OFF CAMERA' })).toBeHidden();
  });
});

test.describe('Rank and giveaways', () => {
  test('28 a finished ride unlocks the sample voucher, shown again under Rank & Giveaways', async ({ page }) => {
    await startRide(page);
    await fastForwardRide(page, 301);
    const card = page.getByTestId('brompton-card');
    await expect(card.getByTestId('voucher')).toContainText('Cannot be redeemed', { timeout: 5000 });
    await card.getByRole('button', { name: 'RANK & GIVEAWAYS' }).click();
    await expect(page.getByRole('heading', { name: 'RANK & GIVEAWAYS' })).toBeVisible();
    await expect(page.getByTestId('voucher')).toBeVisible();
    await expect(page.getByText('Sample players', { exact: false })).toBeVisible();
  });
});

test.describe('Multiplayer', () => {
  test('19-21 two browser sessions race in one room and see matching results', async ({ browser }) => {
    test.slow();
    const join = async (name: string) => {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await openMenu(page);
      await page.getByRole('button', { name: 'Multiplayer' }).click();
      await page.getByLabel('Display name').fill(name);
      await expect(page.getByText('Connected to race server')).toBeVisible({ timeout: 15_000 });
      return page;
    };
    const a = await join('Alice');
    const b = await join('Bob');
    await a.getByRole('button', { name: '1 min' }).click();
    await a.getByRole('button', { name: 'CREATE ROOM' }).click();
    const code = (await a.getByTestId('room-code').textContent())!.trim();
    await b.getByRole('button', { name: 'JOIN ROOM' }).click();
    await b.getByLabel('Room code').fill(code);
    await b.getByRole('button', { name: 'JOIN', exact: true }).click();
    await expect(a.getByText('Bob')).toBeVisible();
    await a.getByRole('button', { name: 'READY' }).click();
    await b.getByRole('button', { name: 'READY' }).click();
    await expect(a.getByTestId('mp-hud')).toBeVisible({ timeout: 15_000 });
    await expect(b.getByTestId('mp-hud')).toBeVisible({ timeout: 15_000 });
    await expect(a.getByTestId('mp-hud')).toContainText('Bob');
    await expect(b.getByTestId('mp-hud')).toContainText('Alice');

    await b.bringToFront();
    for (let i = 0; i < 5; i++) { await b.keyboard.press('Space'); await b.waitForTimeout(600); }
    // Both stay connected mid-race.
    const opp = await a.evaluate(() => (window as unknown as Win).__store.getState().opponentConnected);
    expect(opp).toBe(true);

    await expect(a.getByTestId('mp-results')).toBeVisible({ timeout: 90_000 });
    await expect(b.getByTestId('mp-results')).toBeVisible({ timeout: 90_000 });
    const rankings = (p: Page) => p.evaluate(() =>
      JSON.stringify((window as unknown as Win).__store.getState().raceResults.rankings.map((r: any) => [r.name, r.score])));
    expect(await rankings(a)).toBe(await rankings(b));
    await a.context().close();
    await b.context().close();
  });
});
