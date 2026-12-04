import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

const holds = (page: Page) => page.locator('#overlay .hold-hit');
const boardBox = async (page: Page) => (await page.locator('#overlay').boundingBox())!;

/** Tippt auf die Wand, Position relativ (0–1) zum Board. */
async function tapBoard(page: Page, rx: number, ry: number): Promise<void> {
  const b = await boardBox(page);
  await page.mouse.click(b.x + b.width * rx, b.y + b.height * ry);
}

let errors: string[];
let external: string[];

test.beforeEach(async ({ page, baseURL }) => {
  errors = [];
  external = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => {
    const url = r.url();
    if (/^https?:/.test(url) && !url.startsWith(baseURL!)) external.push(url);
  });
  await page.goto('/');
});

test.afterEach(() => {
  expect(errors, 'Fehler in der Browser-Konsole').toEqual([]);
  expect(external, 'NFR-01: keine externen Requests').toEqual([]);
});

test('Griff setzen, speichern und nach Neustart wieder laden', async ({ page }) => {
  await page.locator('#routeName').fill('E2E-Route');
  await tapBoard(page, 0.5, 0.6);
  await expect(holds(page)).toHaveCount(1);
  await page.locator('#shClose').click();
  await page.locator('#btnSave').click();
  await expect(page.locator('#toast')).toContainText('Gespeichert');

  await page.reload();
  await expect(holds(page)).toHaveCount(0);
  await page.locator('#btnLibrary').click();
  await page.locator('.ritem-open', { hasText: 'E2E-Route' }).click();
  await expect(holds(page)).toHaveCount(1);
});

test('Griff ziehen verschiebt ihn, Rückgängig holt ihn zurück', async ({ page }) => {
  await tapBoard(page, 0.4, 0.4);
  await page.locator('#shClose').click();
  const before = (await holds(page).boundingBox())!;
  const cx = before.x + before.width / 2;
  const cy = before.y + before.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy + 40, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(async () => (await holds(page).boundingBox())!.x)
    .toBeGreaterThan(before.x + 30);

  await page.locator('#vtUndo').click();
  await expect
    .poll(async () => Math.abs((await holds(page).boundingBox())!.x - before.x))
    .toBeLessThan(2);
});

test('ungespeicherter Entwurf übersteht einen Neustart', async ({ page }) => {
  await page.locator('#btnGen').click();
  const count = await holds(page).count();
  expect(count).toBeGreaterThan(5);
  // visibilitychange ist das letzte Ereignis, das Mobilbrowser zuverlässig liefern
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('#toast')).toContainText('wiederhergestellt');
  await expect(holds(page)).toHaveCount(count);
});

test('PNG-Export lädt eine Bilddatei herunter', async ({ page, isMobile }) => {
  test.skip(isMobile, 'auf dem Handy öffnet sich das System-Teilen-Menü');
  await page.locator('#btnGen').click();
  const download = page.waitForEvent('download');
  await page.locator('#btnExport').click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.png$/);
  const bytes = readFileSync(await file.path());
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
});

test('startet ohne Netz (Service Worker)', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload(); // jetzt steuert der Service Worker die Seite
  await context.setOffline(true);
  await page.reload();
  await tapBoard(page, 0.5, 0.5);
  await expect(holds(page)).toHaveCount(1);
  await context.setOffline(false);
});

test('Layout: kein Querscrollen, Wand liegt frei, alle Werkzeuge erreichbar', async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const board = await boardBox(page);
  const toolbar = (await page.locator('#toolbar').boundingBox())!;
  const overlapX = board.x < toolbar.x + toolbar.width && toolbar.x < board.x + board.width;
  const overlapY = board.y < toolbar.y + toolbar.height && toolbar.y < board.y + board.height;
  expect(overlapX && overlapY).toBe(false);
  for (const tool of await page.locator('#toolbar .tool').all()) {
    await tool.click({ trial: true });
  }
});

test('Bibliothek: Version sichtbar, kein Knopf abgeschnitten', async ({ page }) => {
  await page.locator('#btnLibrary').click();
  await expect(page.locator('#appVersion')).toContainText(`Version ${version}`);
  for (const button of await page.locator('#drawer .backup-row button:visible').all()) {
    await expect(button).toBeInViewport({ ratio: 1 });
  }
});

// Fokus oder scrollIntoView auf ein Element im noch einfahrenden Panel hat den
// Arbeitsbereich dauerhaft verschoben ("overflow: hidden" ist per Skript scrollbar).
test('einfahrendes Griff-Panel verschiebt die Wand nicht', async ({ page }) => {
  const top = (await boardBox(page)).y;
  await tapBoard(page, 0.4, 0.4);
  await page.evaluate(() => document.querySelector('#shClose')!.scrollIntoView({ block: 'end' }));
  await page.locator('#shClose').click();
  await expect.poll(() => page.evaluate(() => document.querySelector('main')!.scrollTop)).toBe(0);
  expect((await boardBox(page)).y).toBeCloseTo(top, 0);
});
