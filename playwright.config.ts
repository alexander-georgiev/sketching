import { defineConfig, devices } from '@playwright/test'

// Its own port and build folder, so that the tests can run next to a dev server and leave dist/ alone.
const PORT = 5299
const OUT_DIR = 'node_modules/.e2e-dist'
const baseURL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  webServer: {
    command: `npx vite build --outDir ${OUT_DIR} && npx vite preview --outDir ${OUT_DIR} --port ${PORT} --strictPort`,
    url: baseURL,
  },
})