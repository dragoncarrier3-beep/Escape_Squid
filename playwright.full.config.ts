import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: 'game.spec.ts',
  timeout: 120_000,
  retries: 0,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: {
    baseURL: 'http://localhost:5175',
    // Full Chromium in its windowless mode, on the real GPU, so WebGL runs as it does for players.
    channel: 'chromium',
    launchOptions: { args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] },
    viewport: { width: 1280, height: 720 },
    screenshot: 'only-on-failure',
  },
  webServer: [
    { command: 'npm run dev:server', port: 3001, reuseExistingServer: true, timeout: 30_000 },
    { command: 'npm run dev:client', port: 5175, reuseExistingServer: true, timeout: 30_000 },
  ],
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
