import { defineConfig, devices } from '@playwright/test';

// E2E chạy trên Next.js (cổng 3000) nối trực tiếp Supabase Local (không còn API NestJS cổng 3001)
export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:3000' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
});
