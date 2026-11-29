// Playwright config (CP-001): smoke test scaffold via webServer python http.server.
// Viewport acuan DS: 375x812 & 1280x800.
module.exports = {
  testDir: 'tests',
  // Hanya file *.spec.js (Playwright); *.test.js milik vitest.
  testMatch: '**/*.spec.js',
  timeout: 15000,
  webServer: {
    command: 'python3 -m http.server 8096',
    port: 8096,
    reuseExistingServer: true,
  },
  use: {
    baseURL: 'http://localhost:8096',
    headless: true,
    viewport: { width: 375, height: 812 }, // mobile-first acuan utama DS §1
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  reporter: [['list']],
};
