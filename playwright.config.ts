import { defineConfig } from '@playwright/test';

const port = Number(process.env.RELOOP_TEST_PORT || 3100);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: 'tests/browser',
  outputDir: 'coverage/browser',
  workers: 2,
  use: {
    baseURL,
    browserName: 'chromium',
    reducedMotion: 'reduce',
    launchOptions: {
      executablePath: process.env.RELOOP_CHROMIUM_PATH,
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  webServer: {
    command: `NODE_ENV=production PORT=${port} npm start`,
    url: baseURL + '/api/health',
    reuseExistingServer: false,
  },
});
