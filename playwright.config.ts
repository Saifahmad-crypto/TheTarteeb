import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  // Slow CI runners occasionally miss one timing window; one retry keeps a
  // flake from blocking a PR, while a real break still fails both attempts.
  retries: process.env.CI ? 1 : 0,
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
      testIgnore: /visual\.spec\.ts/,
      use: { ...devices['Pixel 5'], channel: 'chrome' }
    },
    {
      // Same smoke suite against the dark token set.
      name: 'mobile-chrome-dark',
      testIgnore: /visual\.spec\.ts/,
      use: { ...devices['Pixel 5'], channel: 'chrome', colorScheme: 'dark' }
    },
    {
      // Light baselines are captured from the current look; dark baselines
      // prove the finished token set. Both use the same deterministic data.
      name: 'visual-light',
      testMatch: /visual\.spec\.ts/,
      use: { ...devices['Pixel 5'], channel: 'chrome', colorScheme: 'light' }
    },
    {
      name: 'visual-dark',
      testMatch: /visual\.spec\.ts/,
      use: { ...devices['Pixel 5'], channel: 'chrome', colorScheme: 'dark' }
    }
  ]
})
