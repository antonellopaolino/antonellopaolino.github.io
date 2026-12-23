import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

test('home and CV have working internal links and load without browser errors', async ({ page, request }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const route of ['/', '/cv/']) {
    await page.goto(route);
    await expect(page.locator('h1')).toHaveCount(1);
    const links = await page.locator('a[href]').evaluateAll((items) => items.map((item) => item.getAttribute('href')));
    for (const href of new Set(links)) {
      if (href.startsWith('#')) {
        await expect(page.locator(href)).toHaveCount(1);
      } else if (href.startsWith('/')) {
        const response = await request.get(href);
        expect(response.ok(), href).toBeTruthy();
      }
    }
    for (const image of await page.locator('img[src^="/"]').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((element) => element.complete && element.naturalWidth > 0)).toBeTruthy();
    }
  }
  expect(errors).toEqual([]);
});

test('responsive layout fits the viewport and keeps the portrait square', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/', '/cv/']) {
      await page.goto(route);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${route} at ${width}px`).toBeLessThanOrEqual(1);
      const navigationOverflow = await page.locator('nav').evaluate((element) => element.scrollWidth - element.clientWidth);
      expect(navigationOverflow, `Navigation on ${route} at ${width}px`).toBeLessThanOrEqual(1);
      if (route === '/') {
        const portrait = await page.locator('.portrait-frame').boundingBox();
        expect(portrait).not.toBeNull();
        expect(Math.abs(portrait.width - portrait.height), `Portrait at ${width}px`).toBeLessThanOrEqual(1);
      }
    }
  }
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

test('navigation, reduced motion, and CV remain usable without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4175/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Publications' }).click();
  await expect(page).toHaveURL(/#publications$/);
  await expect(page.locator('#publications-title')).toBeInViewport();
  expect(await page.locator('html').evaluate((element) => getComputedStyle(element).scrollBehavior)).toBe('auto');
  await page.goto('http://127.0.0.1:4175/cv/');
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  await expect(page.locator('#print-cv')).toBeHidden();
  await context.close();
});

test('public CV is two text-based A4 pages with updated facts and no private contact details', async () => {
  const data = new Uint8Array(await readFile(new URL('../dist/assets/Antonello_Paolino_CV.pdf', import.meta.url)));
  const task = getDocument({ data, useSystemFonts: true });
  const pdf = await task.promise;
  try {
    expect(pdf.numPages).toBe(2);
    const texts = [];
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const viewport = page.getViewport({ scale: 1 });
      expect(viewport.width).toBeCloseTo(595.28, 0);
      expect(viewport.height).toBeCloseTo(841.89, 0);
      const content = await page.getTextContent();
      const text = content.items.map((item) => item.str ?? '').join(' ');
      texts.push(text);
      expect(text).toContain(`${index} / 2`);
      expect(await page.getAnnotations()).not.toHaveLength(0);
    }
    expect(texts[0]).toContain('Awarded February 2026');
    expect(texts[0]).toContain('Jan 2026 - Present');
    expect(texts[0]).toContain('PhD in Industrial Engineering');
    expect(texts[0]).toContain('BSc in Aerospace Engineering');
    expect(texts[1]).toContain('Selected publications'.toUpperCase());
    expect(texts[1]).toContain('Preprint');
    expect(texts[1]).toContain('Isaac Lab');
    const text = texts.join(' ');
    expect(text).not.toMatch(/\+39|\b\d{9,11}\b|\b(?:home address|telephone|phone|postcode)\b/i);
    expect(text.match(/DOI:/g)).toHaveLength(5);
  } finally {
    await task.destroy();
  }
});
