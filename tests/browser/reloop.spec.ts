import { expect, test } from '@playwright/test';
import path from 'node:path';

const photo = path.resolve('tests/fixtures/photos/demo-lamp.webp');

test('homepage has working imagery and fits eight viewport widths in English and Hindi', async ({ page }, testInfo) => {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  const checkOverflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  for (const width of [320, 360, 390, 768, 1024, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Give everything a second life.' })).toBeVisible();
    await expect.poll(() => page.locator('.hero-image img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    expect(await checkOverflow()).toBeLessThanOrEqual(1);
    if ([390, 768, 1440].includes(width)) {
      await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`), fullPage: true });
    }
    await page.getByRole('button', { name: 'हिन्दी में बदलें' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    expect(await checkOverflow()).toBeLessThanOrEqual(1);
    await page.getByRole('button', { name: 'Switch to English' }).click();
  }
  expect(failures).toEqual([]);
});

test('marketplace filters, saves, preserves URL state and supports browser history', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/marketplace');
  await page.getByRole('searchbox').fill('teak');
  await expect(page.getByText('1 item', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'List view' }).click();
  const save = page.getByRole('button', { name: /save refurbished teakwood/i });
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('heading', { name: /refurbished teakwood/i }).getByRole('link').click();
  await expect(page.getByRole('heading', { name: /refurbished teakwood/i })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('searchbox')).toHaveValue('teak');
  await expect(page.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: testInfo.outputPath('marketplace-390.png'), fullPage: true });
});

test('listing workflow captures a simulated webcam image, uploads a file, and restores its local draft', async ({ page, context }) => {
  await context.grantPermissions(['camera']);
  await page.goto('/listings/create');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Open Camera' }).click();
  const dialog = page.getByRole('dialog', { name: 'Live camera capture' });
  await dialog.getByRole('button', { name: 'Capture Photo' }).click();
  await dialog.getByRole('button', { name: 'Retake' }).click();
  await dialog.getByRole('button', { name: 'Capture Photo' }).click();
  await dialog.getByRole('button', { name: 'Use Photo' }).click();
  await expect(page.getByText('Demo preview only', { exact: false })).toHaveCount(1);
  await page.locator('input[type=file][multiple]').setInputFiles(photo);
  await expect(page.getByText('Demo preview only', { exact: false })).toHaveCount(2);
  await page.getByRole('button', { name: 'Move photo 2 earlier' }).click();
  await page.getByRole('button', { name: 'Preview photo 1' }).click();
  await expect(page.getByRole('dialog', { name: 'Photo preview' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Item Title').fill('Restored test chair');
  await page.getByLabel('Description & Condition Notes').fill('This fictional chair is available for a reuse test.');
  await expect(page.getByText('Draft saved on this device.', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByLabel('Item Title')).toHaveValue('Restored test chair');
  await context.setOffline(true);
  await page.getByLabel('Item Title').fill('Offline test chair');
  await expect.poll(() => page.evaluate(() => new Promise<string>((resolve, reject) => {
    const open = indexedDB.open('reloop-offline-drafts');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const request = db.transaction('drafts').objectStore('drafts').get('draft_create_listing');
      request.onsuccess = () => { db.close(); resolve(request.result?.payload?.title ?? ''); };
      request.onerror = () => { db.close(); reject(request.error); };
    };
  }))).toBe('Offline test chair');
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Create demo listing' }).click();
  await expect(page.getByRole('heading', { name: 'Offline test chair' })).toBeVisible();
});

test('pickup accepts geolocation, preserves location, and creates an isolated demo order', async ({ page, context }, testInfo) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 23.1815, longitude: 79.9864, accuracy: 18 });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/pickup?category=sell-scrap&title=Demo%20paper%20bundle');
  await page.getByRole('button', { name: 'Continue to Photos' }).click();
  await page.getByRole('button', { name: 'Continue to Location' }).click();
  await page.getByRole('button', { name: 'Use Current Location' }).click();
  await expect(page.getByText(/reported accuracy/i)).toContainText('18');
  const street = page.getByRole('textbox', { name: /street/i });
  await street.fill('Sample Lane');
  await page.getByRole('button', { name: 'Continue to Partner & Payment' }).click();
  await expect(page.getByText('Sample Lane, Napier Town')).toBeVisible();
  await expect(page.getByText('Credit card', { exact: true })).toBeVisible();
  await expect(page.getByText('Debit card', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /cash on pickup/i }).click();
  await expect(page.getByRole('button', { name: /cash on pickup/i })).toHaveAttribute('aria-pressed', 'true');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: testInfo.outputPath('pickup-320.png'), fullPage: true });
  await page.getByRole('button', { name: 'Confirm demo pickup' }).click();
  await expect(page.getByRole('heading', { name: 'Demo paper bundle' })).toBeVisible();
  await expect(page.getByText('Synthetic Demo Record', { exact: true })).toBeVisible();
});

test('role-gated pages and app routes survive direct production requests', async ({ page, request }) => {
  const health = await request.get('/api/health');
  expect(health.ok()).toBe(true);
  expect((await health.json()).readiness.mode).toBe('public');
  expect((await request.get('/api/nonexistent')).status()).toBe(404);
  for (const [route, heading] of [
    ['/profile', /citizen profile/i], ['/settings/payouts', /upi payout/i], ['/dashboard', /welcome/i],
    ['/orders', /orders/i], ['/admin', /restricted/i], ['/collector', /restricted/i], ['/partner', /restricted/i],
  ] as const) {
    await page.goto(route);
    await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
  }
  await page.selectOption('#demo-portal-role', 'admin');
  await page.getByRole('link', { name: 'Open workspace' }).click();
  await expect(page.getByRole('heading', { name: /admin/i })).toBeVisible();
});

test('invalid photo selection leaves a recoverable error and supports keyboard dismissal', async ({ page }) => {
  await page.goto('/listings/create');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  const files = page.locator('input[type=file][multiple]');
  await files.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('demo file') });
  await expect(page.getByText(/unsupported image type/i)).toBeVisible();
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await files.setInputFiles(photo);
  await page.getByRole('button', { name: 'Preview photo 1' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Preview photo 1' })).toBeFocused();
});

test('pickup handles denied geolocation and accepts a keyboard-selected map pin', async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Browser.setPermission', {
    permission: { name: 'geolocation' },
    setting: 'denied',
    origin: new URL(String(test.info().project.use.baseURL)).origin,
  });
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort());
  await page.goto('/pickup?title=Demo%20paper%20bundle');
  await page.getByRole('button', { name: 'Continue to Photos' }).click();
  await page.getByRole('button', { name: 'Continue to Location' }).click();
  await page.getByRole('button', { name: 'Use Current Location' }).click();
  await expect(page.getByText(/location permission denied/i)).toBeVisible();
  await page.getByRole('button', { name: 'Pick on Map' }).click();
  await expect(page.getByTestId('reloop-leaflet-map')).toBeVisible();
  const useCenter = page.getByRole('button', { name: 'Use map center as pickup pin' });
  await useCenter.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('textbox', { name: /street/i }).fill('Sample Map Lane');
  await page.getByRole('button', { name: 'Continue to Partner & Payment' }).click();
  await expect(page.getByText('Sample Map Lane, Napier Town')).toBeVisible();
});
