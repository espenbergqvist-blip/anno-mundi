import { defineConfig, devices } from '@playwright/test';

/** Browser storage that chooses the map (Phase 10 settings). */
function mapSetting(map: '2d' | '3d') {
  return {
    cookies: [],
    origins: [
      {
        origin: 'http://localhost:4173',
        localStorage: [
          {
            name: 'anno-mundi.settings',
            value: JSON.stringify({
              scrollPct: 100,
              uiPct: 100,
              colourBlind: false,
              pacing: 2,
              map,
            }),
          },
        ],
      },
    ],
  };
}

/**
 * Phase 16a device checks: the start, save and offline tests also run in Firefox and in WebKit
 * (Safari's engine). Only when ALL_BROWSERS=1 (`npm run e2e:browsers`, and nightly), so the
 * per-push run needs only Chromium.
 */
const CROSS_BROWSER = /(smoke|saves|frontdoor|offline)\.spec\.ts$/;
const otherEngines = process.env['ALL_BROWSERS']
  ? (['firefox', 'webkit'] as const).map((name) => ({
      name,
      testMatch: CROSS_BROWSER,
      use: {
        ...devices[name === 'firefox' ? 'Desktop Firefox' : 'Desktop Safari'],
        viewport: { width: 1920, height: 1080 },
        storageState: mapSetting('2d'),
        launchOptions: {},
      },
    }))
  : [];

export default defineConfig({
  testDir: 'tests/e2e',
  // The bigger world (Phase 9) takes seconds to load, more so with several tests in parallel or
  // on slow CI machines: checks wait up to 15 s on CI (10 s locally); each test may take 2 minutes.
  timeout: 120_000,
  expect: { timeout: process.env['CI'] ? 15_000 : 10_000 },
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 1920, height: 1080 },
    trace: 'retain-on-failure',
    launchOptions: {
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-webgl'],
    },
  },
  // Phase 10: the game suite runs on the 2D map (the fallback, and fast in a software-rendered
  // test browser); tests named *.3d.spec.ts run on the 3D map.
  projects: [
    {
      name: 'chromium',
      testIgnore: /\.3d\.spec\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1920, height: 1080 },
        storageState: mapSetting('2d'),
      },
    },
    {
      name: 'chromium-3d',
      testMatch: /\.3d\.spec\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1920, height: 1080 },
        storageState: mapSetting('3d'),
      },
    },
    ...otherEngines,
  ],
  webServer: {
    command: 'npx vite preview --config packages/app/vite.config.ts --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env['CI'],
    timeout: 60_000,
  },
});
