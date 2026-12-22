import { test, expect } from '@playwright/test';
import { operations } from '@starter/contracts/health';
import { startSite } from '../integration/site.ts';

let site: Awaited<ReturnType<typeof startSite>>;
test.beforeAll(async () => {
  site = await startSite();
});
test.afterAll(async () => {
  await site?.close();
});

test('renders the production UI, validates locally and restores keyboard focus', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.name));
  await page.goto(site.origin);
  await expect(page.getByRole('heading', { name: 'Component library' })).toBeVisible();
  await page.waitForFunction(
    () => performance.getEntriesByName('first-contentful-paint').length > 0,
  );
  const paint = await page.evaluate(
    () => performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
  );
  expect(paint).toBeGreaterThan(0);
  process.stdout.write('First contentful paint (ms): ' + String(paint) + '\n');
  const trigger = page.getByRole('button', { name: 'Open dialog' });
  await trigger.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Example dialog' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close dialog' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'Validate form' }).click();
  await expect(page.getByText('Enter some text.')).toBeVisible();
  await expect(page.getByLabel('Text input')).toBeFocused();
  expect(errors).toEqual([]);
});

test('paginates without lost or repeated rows at mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto(site.origin);
  const rows = page.getByRole('rowheader');
  await expect(rows).toHaveText(['Accent', 'Success', 'Warning', 'Danger']);
  const next = page.getByRole('button', { name: 'Next page' });
  const previous = page.getByRole('button', { name: 'Previous page' });
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(rows).toHaveText(['Text', 'Muted', 'Border', 'Surface']);
  await expect(next).toBeDisabled();
  await previous.click();
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
});

test('deep links reach real Express and PostgreSQL through the same origin', async ({ page }) => {
  const ready = page.waitForResponse(site.origin + operations.readiness.path);
  await page.goto(site.origin + '/status');
  const response = await ready;
  expect(response.status()).toBe(200);
  expect(operations.readiness.response.parse(await response.json()).status).toBe('ready');
  await expect(page.getByText('Online')).toBeVisible();
  await expect(page.getByText('Ready', { exact: true })).toBeVisible();
  await page.goto(site.origin + '/missing');
  await page.getByRole('link', { name: 'Back home' }).click();
  await expect(page.getByRole('heading', { name: 'Component library' })).toBeFocused();
});
