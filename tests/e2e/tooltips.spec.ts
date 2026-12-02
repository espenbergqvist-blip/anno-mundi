import { expect, test } from '@playwright/test';

/** Phase 12b: numbers explain their sources in cards, and terms in a card open their own card. */
test('town order explains its parts, a part opens its glossary card, and cards nest', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.getByTestId('start-game').click();
  await page.getByTestId('outliner-settlement-constantinople').click({ timeout: 30_000 });
  const order = page.getByTestId('order-headline');
  await order.hover();
  const card = page.getByTestId('order-headline-card');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Base');
  await expect(card).toContainText('Garrison');
  // Pin the card, then open the glossary card of one of its parts: the first card stays open.
  await order.click();
  await expect(card).toContainText('Pinned');
  await card.getByTestId('term-garrison').hover();
  const garrison = page.getByTestId('term-garrison-card');
  await expect(garrison).toContainText('Troops stationed in a town');
  // A term inside the glossary card opens a third card.
  await garrison.getByTestId('term-upkeep').hover();
  await expect(page.getByTestId('term-upkeep-card')).toContainText('Soldiers must be paid');
  await expect(card).toBeVisible();
  // Escape closes the top card first; a click outside closes the rest.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('term-upkeep-card')).toHaveCount(0);
  await expect(card).toBeVisible();
  await page.getByTestId('date').click();
  await expect(card).toHaveCount(0);
  // The treasury explains where the money comes from.
  await page.getByTestId('treasury-tip').hover();
  await expect(page.getByTestId('treasury-tip-card')).toContainText('Towns');
  await expect(page.getByTestId('treasury-tip-card')).toContainText('Per turn');
  // Keyboard: focus opens the card.
  await page.getByTestId('income-headline').focus();
  await expect(page.getByTestId('income-headline-card')).toContainText('Tax');
  expect(errors).toEqual([]);
});
