import { expect, type Page } from '@playwright/test';

/**
 * Starts the game chosen in the new-game window and waits until it is the one on the page. A first
 * game already stands behind the window, with its lists and buttons, and the new one clears the
 * selection and moves the camera when it comes: a click made before that is lost.
 */
export async function startGame(page: Page): Promise<void> {
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  // (Only the number: one of the tests runs in the test language.)
  await expect(page.getByTestId('status')).toContainText(seed, { timeout: 60_000 });
}
