import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  use: { baseURL: 'http://127.0.0.1:4175', browserName: 'chromium' },
  webServer: {
    command: 'node scripts/serve.mjs 4175',
    url: 'http://127.0.0.1:4175',
    reuseExistingServer: false,
  },
});
