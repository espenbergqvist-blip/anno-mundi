import { test } from '@playwright/test';
import { landsWithTheShip } from './landingGame.ts';

// (A smaller window: the test browser draws the map without a graphics chip.)
test.use({ viewport: { width: 1280, height: 800 } });

test('an army put ashore is seen only once its ship has arrived', async ({ page }) => {
  test.setTimeout(300_000);
  await landsWithTheShip(page);
});
