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

// ---- Zoomen und Verschieben (FR-EDIT-10) ----

/** Zoomfaktor aus der CSS-Transformation des Bretts (1 = ungezoomt). */
const zoomOf = (page: Page) =>
  page.evaluate(
    () => new DOMMatrix(getComputedStyle(document.querySelector('#board')!).transform).a,
  );

/** Finger-Ereignis auf der Wand (Playwright kennt kein Mehrfinger-Touch). */
async function finger(page: Page, type: string, id: number, x: number, y: number): Promise<void> {
  await page.evaluate(
    ([type, id, x, y]) => {
      document.querySelector('#overlay')!.dispatchEvent(
        new PointerEvent(type as string, {
          bubbles: true,
          pointerId: id as number,
          pointerType: 'touch',
          isPrimary: id === 1,
          clientX: x as number,
          clientY: y as number,
        }),
      );
    },
    [type, id, x, y] as const,
  );
}

test('gezoomt landet ein Griff genau unter dem Finger', async ({ page }) => {
  await page.keyboard.press('+');
  await page.keyboard.press('+');
  expect(await zoomOf(page)).toBeCloseTo(2.25);
  await expect(page.locator('#vtFit')).toBeVisible();

  await tapBoard(page, 0.3, 0.6);
  await expect(holds(page)).toHaveCount(1);
  await page.locator('#shClose').click();

  await page.locator('#vtFit').click();
  expect(await zoomOf(page)).toBe(1);
  await expect(page.locator('#vtFit')).toBeHidden();
  // Ungezoomt muss der Griff an derselben Stelle der Wand liegen
  const b = await boardBox(page);
  const h = (await holds(page).locator('.halo').boundingBox())!;
  expect((h.x + h.width / 2 - b.x) / b.width).toBeCloseTo(0.3, 1);
  expect((h.y + h.height / 2 - b.y) / b.height).toBeCloseTo(0.6, 1);
});

test('zwei Finger zoomen, ein Finger verschiebt – ohne Griff zu setzen', async ({ page }) => {
  const b = await boardBox(page);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  await finger(page, 'pointerdown', 1, cx - 20, cy);
  await finger(page, 'pointerdown', 2, cx + 20, cy);
  await finger(page, 'pointermove', 1, cx - 50, cy);
  await finger(page, 'pointermove', 2, cx + 50, cy);
  await finger(page, 'pointerup', 2, cx + 50, cy);
  await finger(page, 'pointerup', 1, cx - 50, cy);
  expect(await zoomOf(page)).toBeCloseTo(2.5);

  const before = await boardBox(page);
  await finger(page, 'pointerdown', 1, cx, cy);
  await finger(page, 'pointermove', 1, cx + 30, cy + 30);
  await finger(page, 'pointermove', 1, cx + 60, cy + 60);
  await finger(page, 'pointerup', 1, cx + 60, cy + 60);
  const after = await boardBox(page);
  expect(after.x).toBeGreaterThan(before.x + 30);
  expect(after.y).toBeGreaterThan(before.y + 30);

  await expect(holds(page)).toHaveCount(0);
  // Kein Scrollbalken durch das vergrößerte Brett
  expect(
    await page.evaluate(() => {
      const s = document.querySelector('#stageScroll')!;
      return s.scrollWidth > s.clientWidth ? s.scrollLeft : 0;
    }),
  ).toBe(0);
});

test('Strg + Mausrad zoomt am Zeiger', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Mausrad nur am Desktop');
  const b = await boardBox(page);
  await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.2);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -120);
  await page.keyboard.up('Control');
  await expect.poll(() => zoomOf(page)).toBeGreaterThan(1.5);
  await expect(holds(page)).toHaveCount(0);
});
