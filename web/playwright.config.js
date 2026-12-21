import fs from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const containerChromium = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const useContainerChromium = !process.env.CI && fs.existsSync(containerChromium);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'on-first-retry',
    ...(useContainerChromium ? { launchOptions: { executablePath: containerChromium } } : {}),
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
