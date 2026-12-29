import { defineConfig, devices } from '@playwright/test';

/** The ports of the page and of the stand-in relay (others, so that two working copies can test at once). */
const PORT = Number(process.env['E2E_PORT'] ?? 4173);
const RELAY_PORT = Number(process.env['E2E_RELAY_PORT'] ?? 8788);

/** Browser storage that chooses the map (Phase 10 settings). */
function mapSetting(map: '2d' | '3d') {
  return {
    cookies: [],
    origins: [
      {
        origin: `http://localhost:${PORT}`,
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

/**
 * Phase 16b screenshot tests (*.visual.spec.ts): only with VISUAL=1, on GitHub's Linux machines
 * (nightly, and the visual workflow). The approved pictures live in tests/visual/.
 */
const visual = process.env['VISUAL']
  ? [
      {
        name: 'visual',
        testMatch: /\.visual\.spec\.ts$/,
        snapshotPathTemplate: `${process.env['VISUAL_DIR'] ?? 'tests/visual'}/{arg}{ext}`,
        expect: {
          // 30 s: taking a picture waits for the fonts and for two identical frames in a row.
          timeout: 30_000,
          toHaveScreenshot: { animations: 'disabled' as const, caret: 'hide' as const },
        },
        use: {
          ...devices['Desktop Chrome'],
          viewport: { width: 1280, height: 800 },
          storageState: mapSetting('2d'),
          reducedMotion: 'reduce' as const,
        },
      },
    ]
  : [];

export default defineConfig({
  testDir: 'tests/e2e',
  // A test.only left behind would silently leave out the other tests of its machine.
  forbidOnly: !!process.env['CI'],
  // The bigger world (Phase 9) takes seconds to load, more so with several tests in parallel or
  // on slow CI machines: checks wait up to 15 s on CI (10 s locally); each test may take 2 minutes
  // (4 on CI: a limit costs nothing when a test passes, and one hit near the end of a long test
  // makes the whole test run again).
  timeout: process.env['CI'] ? 240_000 : 120_000,
  expect: { timeout: process.env['CI'] ? 15_000 : 10_000 },
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1920, height: 1080 },
    // Speed pass 5: on GitHub only a test that is run again is filmed. Filming every test, to throw
    // the film away when it passes, costs time on machines that draw the map without a graphics chip.
    trace: process.env['CI'] ? 'on-first-retry' : 'retain-on-failure',
    // A click on something that stays covered fails after two minutes, not only when the whole test
    // runs out of time: that once kept a publication waiting for twenty.
    actionTimeout: 120_000,
    launchOptions: {
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-webgl'],
    },
  },
  // Phase 10: the game suite runs on the 2D map (the fallback, and fast in a software-rendered
  // test browser); tests named *.3d.spec.ts run on the 3D map.
  projects: [
    {
      name: 'chromium',
      testIgnore: /\.(3d|visual)\.spec\.ts$/,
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
    ...visual,
  ],
  webServer: [
    {
      command: `npx vite preview --config packages/app/vite.config.ts --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env['CI'],
      timeout: 60_000,
    },
    {
      // Multiplayer (19 December 2026): the stand-in relay for the online tests.
      command: 'npx tsx tools/relay-local.ts',
      env: { RELAY_PORT: String(RELAY_PORT) },
      url: `http://localhost:${RELAY_PORT}`,
      reuseExistingServer: !process.env['CI'],
      timeout: 30_000,
    },
  ],
});
