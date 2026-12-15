import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'packages/web-admin/e2e',
  outputDir: 'e2e-results',
  timeout: 60_000,
  expect: {
    timeout: 10_000
  },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4200',
    locale: 'es-ES',
    video: 'on',
    trace: 'retain-on-failure'
  },
  webServer: [
    {
      command: 'npm run seed && npm run dev:api',
      url: 'http://localhost:3000/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000
    },
    {
      command: 'npm run dev:admin',
      url: 'http://localhost:4200',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000
    }
  ]
})
