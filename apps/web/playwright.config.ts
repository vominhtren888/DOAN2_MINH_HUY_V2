import { defineConfig, devices } from '@playwright/test';

// Chạy bằng scripts/chay-e2e.sh: bản build nối Supabase cục bộ, dữ liệu [TEST]. Một worker vì các test dùng chung database.
// E2E_PORT: đổi cổng khi 3000 đang bị app khác chiếm
const port = process.env.E2E_PORT || '3000';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: { baseURL: `http://localhost:${port}` },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm start -- -p ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});
