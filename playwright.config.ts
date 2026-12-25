import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: 'preview.spec.ts',
  timeout: 150_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    // Full Chromium in its windowless mode, on the real GPU, so WebGL runs as it does for players.
    channel: 'chromium',
    launchOptions: { args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] },
    viewport: { width: 1280, height: 720 },
    screenshot: 'only-on-failure',
  },
  webServer: { command: 'npm run dev', port: 5173, reuseExistingServer: true, timeout: 60_000 },
});
