import { defineConfig, devices } from '@playwright/test';

// Chạy bằng scripts/chay-e2e.sh: bản build nối Supabase cục bộ, dữ liệu [TEST]. Một worker vì các test dùng chung database.
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: { baseURL: 'http://localhost:3000' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm start',
    url: 'http://localhost:3000',
    reuseExistingServer: false,
  },
});
