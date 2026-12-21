import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5196'

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: 'platform.spec.ts',
  fullyParallel: true,
  workers: 2,
  use: { baseURL, screenshot: 'only-on-failure' },
  webServer: {
    command:
      process.env.PLAYWRIGHT_TEST_BUILD === '1'
        ? 'npm run preview -- --host 127.0.0.1 --port 5196 --strictPort'
        : 'npm run dev -- --host 127.0.0.1 --port 5196 --strictPort',
    url: baseURL + '/eval',
    env: { VITE_API_BASE_URL: '' },
    reuseExistingServer: false,
  },
})
