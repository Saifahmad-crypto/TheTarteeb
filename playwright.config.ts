import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    channel: 'chrome',
    trace: 'retain-on-failure'
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  },
  projects: [
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'], channel: 'chrome' }
    },
    {
      // Same smoke suite against the dark token set.
      name: 'mobile-chrome-dark',
      use: { ...devices['Pixel 5'], channel: 'chrome', colorScheme: 'dark' }
    }
  ]
})
