import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

async function mockYouTube(context) {
  await context.route('https://www.youtube-nocookie.com/embed/**', (route) => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><title>Test video player</title><p>Embedded player fixture</p>',
  }));
  await context.route('https://www.youtube.com/iframe_api', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      window.testVideoPlayers = [];
      window.YT = {
        PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
        Player: class {
          constructor(iframe, options) {
            this.iframe = iframe;
            this.events = options.events;
            this.state = -1;
            this.muted = false;
            this.playCalls = 0;
            this.muteCalls = 0;
            window.testVideoPlayers.push(this);
            queueMicrotask(() => this.events.onReady({ target: this }));
          }
          mute() { this.muted = true; this.muteCalls++; }
          getPlayerState() { return this.state; }
          playVideo() { this.playCalls++; this.state = 1; this.events.onStateChange({ data: 1, target: this }); }
          pauseVideo() { this.state = 2; this.events.onStateChange({ data: 2, target: this }); }
          destroy() { this.destroyed = true; this.iframe.remove(); }
        }
      };
      window.onYouTubeIframeAPIReady();
    `,
  }));
}

test.beforeEach(async ({ context }) => mockYouTube(context));

async function clockedGallery(page) {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  await page.goto('/#research');
  await page.addStyleTag({ content: '.research-track { scroll-behavior: auto !important; }' });
  const gallery = page.getByRole('region', { name: 'Thesis figure gallery' });
  await gallery.scrollIntoViewIfNeeded();
  await page.clock.runFor(250);
  return gallery;
}

test('site pages and CV have working internal links and load without browser errors', async ({ page, request }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const route of ['/', '/curriculum/', '/publications/', '/cv/']) {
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
    for (const route of ['/', '/curriculum/', '/publications/', '/cv/']) {
      await page.goto(route);
      if (route !== '/cv/' && width <= 1000) {
        await page.getByRole('button', { name: 'Open navigation' }).click();
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${route} at ${width}px`).toBeLessThanOrEqual(1);
      const navigationOverflow = await page.locator('nav').evaluate((element) => element.scrollWidth - element.clientWidth);
      expect(navigationOverflow, `Navigation on ${route} at ${width}px`).toBeLessThanOrEqual(1);
      if (route === '/') {
        const portrait = await page.locator('.portrait-frame').boundingBox();
        expect(portrait).not.toBeNull();
        expect(Math.abs(portrait.width - portrait.height), `Portrait at ${width}px`).toBeLessThanOrEqual(1);
        const featured = await page.locator('.video-featured').boundingBox();
        const player = await page.locator('.featured-video').boundingBox();
        const sideList = await page.locator('.video-side-list').boundingBox();
        const thumbnail = await page.locator('.video-compact .video-poster').first().boundingBox();
        expect(player.width, `Featured video at ${width}px`).toBeGreaterThan(thumbnail.width * 2);
        expect(player.width).toBeGreaterThanOrEqual(200);
        expect(player.height).toBeGreaterThanOrEqual(200);
        if (width > 1000) {
          expect(sideList.x).toBeGreaterThanOrEqual(featured.x + featured.width);
        } else {
          expect(sideList.y).toBeGreaterThanOrEqual(featured.y + featured.height);
        }
      }
    }
  }
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

test('navigation, reduced motion, and CV remain usable without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false, reducedMotion: 'reduce', viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4175/');
  await expect(page.locator('.menu-toggle')).toBeHidden();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Profile links' })).toBeVisible();
  await expect(page.locator('.video-featured iframe')).toHaveCount(0);
  await expect(page.locator('.video-featured').getByRole('link', { name: 'Watch on YouTube' }))
    .toHaveAttribute('href', 'https://www.youtube.com/watch?v=PCnUUzM1OaU&t=25s');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Publications' }).click();
  await expect(page).toHaveURL(/\/publications\/$/);
  await expect(page.locator('#publications-page-title')).toBeInViewport();
  expect(await page.locator('html').evaluate((element) => getComputedStyle(element).scrollBehavior)).toBe('auto');
  await page.goto('http://127.0.0.1:4175/cv/');
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  await expect(page.locator('#print-cv')).toBeHidden();
  await context.close();
});

test('featured video loads only when visible, starts muted inline, and respects pauses', async ({ page }) => {
  let apiRequests = 0;
  page.on('request', (request) => { if (request.url() === 'https://www.youtube.com/iframe_api') apiRequests++; });
  await page.goto('/');
  const stage = page.locator('.featured-video');
  await expect(stage.locator('iframe')).toHaveCount(0);
  expect(apiRequests).toBe(0);
  await stage.scrollIntoViewIfNeeded();
  const iframe = stage.locator('iframe');
  await expect(iframe).toBeVisible();
  const source = new URL(await iframe.getAttribute('src'));
  expect(source.origin).toBe('https://www.youtube-nocookie.com');
  expect(source.pathname).toBe('/embed/PCnUUzM1OaU');
  expect(source.searchParams.get('origin')).toBe('http://127.0.0.1:4175');
  expect(source.searchParams.get('enablejsapi')).toBe('1');
  expect(source.searchParams.get('start')).toBe('25');
  await expect(iframe).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  await expect(iframe).toHaveAttribute('allow', /autoplay/);
  await expect.poll(() => page.evaluate(() => window.testVideoPlayers[0].state)).toBe(1);
  expect(await page.evaluate(() => window.testVideoPlayers[0].muted)).toBe(true);
  await page.locator('#contact').scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.testVideoPlayers[0].state)).toBe(2);
  await page.evaluate(() => window.testVideoPlayers[0].playVideo());
  await expect.poll(() => page.evaluate(() => window.testVideoPlayers[0].state)).toBe(2);
  await stage.scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.testVideoPlayers[0].state)).toBe(1);
  await page.evaluate(() => { window.testVideoPlayers[0].muted = false; window.testVideoPlayers[0].pauseVideo(); });
  const playCalls = await page.evaluate(() => window.testVideoPlayers[0].playCalls);
  await page.locator('#contact').scrollIntoViewIfNeeded();
  await stage.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.testVideoPlayers[0].playCalls)).toBe(playCalls);
  expect(await page.evaluate(() => window.testVideoPlayers[0].muted)).toBe(false);
  expect(apiRequests).toBe(1);
  expect(await page.evaluate(() => window.testVideoPlayers[0].muteCalls)).toBe(1);
});

test('reduced motion and blocked autoplay retain usable inline player controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.featured-video').scrollIntoViewIfNeeded();
  await expect(page.locator('.featured-status')).toContainText('reduced-motion');
  expect(await page.evaluate(() => window.testVideoPlayers[0].playCalls)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => page.evaluate(() => window.testVideoPlayers[0].state)).toBe(1);
  await page.evaluate(() => {
    const player = window.testVideoPlayers[0];
    player.state = -1;
    player.events.onAutoplayBlocked({ target: player });
  });
  await expect(page.locator('.featured-status')).toContainText('Press Play in the player');
  await expect(page.locator('.featured-video iframe')).toBeVisible();
  await page.evaluate(() => window.testVideoPlayers[0].playVideo());
  await expect(page.locator('.featured-status')).toBeHidden();
});

test('YouTube loading and playback errors are visible with an explicit fallback link', async ({ page, context }) => {
  await context.route('https://www.youtube.com/iframe_api', (route) => route.abort());
  await page.goto('/');
  await page.locator('.featured-video').scrollIntoViewIfNeeded();
  await expect(page.locator('.featured-error')).toContainText('could not be loaded');
  await expect(page.locator('.video-featured').getByRole('link', { name: 'Watch on YouTube' })).toBeVisible();
  await context.unroute('https://www.youtube.com/iframe_api');
  await mockYouTube(context);
  await page.reload();
  await page.locator('.featured-video').scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.testVideoPlayers?.length ?? 0)).toBe(1);
  await page.evaluate(() => window.testVideoPlayers[0].events.onError({ data: 153 }));
  await expect(page.locator('.featured-error')).toContainText('YouTube error 153');
  await expect(page.locator('.featured-video iframe')).toHaveCount(0);
  expect(await page.evaluate(() => window.testVideoPlayers[0].destroyed)).toBe(true);
});

test('a stalled YouTube player reports its readiness timeout', async ({ page, context }) => {
  await context.route('https://www.youtube.com/iframe_api', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      window.testVideoPlayers = [];
      window.YT = { Player: class {
        constructor(iframe) { this.iframe = iframe; window.testVideoPlayers.push(this); }
        destroy() { this.destroyed = true; this.iframe.remove(); }
      }};
      window.onYouTubeIframeAPIReady();
    `,
  }));
  await page.clock.install();
  await page.goto('/');
  await page.locator('.featured-video').scrollIntoViewIfNeeded();
  await expect(page.locator('.featured-status')).toHaveText('Loading video...');
  await expect(page.locator('.featured-video iframe')).toBeVisible();
  await page.clock.fastForward(20001);
  await expect(page.locator('.featured-error')).toContainText('did not become ready');
  await expect(page.locator('.featured-video iframe')).toHaveCount(0);
  await expect(page.locator('.featured-video img')).toBeVisible();
  expect(await page.evaluate(() => window.testVideoPlayers[0].destroyed)).toBe(true);
});

test('interacting with the embedded player closes the mobile navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.featured-video').scrollIntoViewIfNeeded();
  await expect(page.locator('#featured-video-player')).toBeVisible();
  const toggle = page.locator('.menu-toggle');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.frameLocator('#featured-video-player').getByText('Embedded player fixture').click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('header profile icons use configured links and Home returns to the start of the page', async ({ page }) => {
  const profile = JSON.parse(await readFile(new URL('../data/profile.json', import.meta.url), 'utf8'));
  await page.goto('/#experience');
  await page.locator('#experience-title').scrollIntoViewIfNeeded();
  const header = page.getByRole('banner');
  const profiles = header.getByRole('group', { name: 'Profile links' });
  await expect(profiles.getByRole('link')).toHaveCount(3);
  for (const label of ['GitHub', 'Google Scholar', 'LinkedIn']) {
    const expected = profile.links.find((item) => item.label === label);
    await expect(profiles.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', expected.url);
  }
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await header.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page).toHaveURL(/#top$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('mobile navigation supports opening, Escape, page links, outside clicks, and resizing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const toggle = page.locator('.menu-toggle');
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(toggle).toHaveAccessibleName('Open navigation');
  await expect(navigation).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(navigation).toBeVisible();
  await expect(page.getByRole('group', { name: 'Profile links' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(navigation).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await navigation.getByRole('link', { name: 'Experience', exact: true }).click();
  await expect(page).toHaveURL(/\/curriculum\/$/);
  await expect(navigation).toBeHidden();
  await expect(page.locator('#curriculum-title')).toBeInViewport();
  await toggle.click();
  await page.locator('#curriculum-title').click();
  await expect(navigation).toBeHidden();
  await toggle.click();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(toggle).toBeHidden();
  await expect(navigation).toBeVisible();
  await expect(page.locator('.wordmark')).toBeFocused();
  await navigation.getByRole('link', { name: 'Home', exact: true }).focus();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(navigation).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

test('compact navigation opens complete curriculum and publication pages and returns Home', async ({ page }) => {
  const profile = JSON.parse(await readFile(new URL('../data/profile.json', import.meta.url), 'utf8'));
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(navigation.getByRole('link')).toHaveText(['Home', 'Experience', 'Publications']);
  await expect(navigation.getByRole('link', { name: 'Experience', exact: true })).toHaveAttribute('href', '/curriculum/');
  await expect(navigation.getByRole('link', { name: 'Publications', exact: true })).toHaveAttribute('href', '/publications/');
  expect(await page.locator('#publications .publications h3').allTextContents())
    .toEqual(profile.publications.filter((item) => item.selected).map((item) => item.title));
  await navigation.getByRole('link', { name: 'Experience', exact: true }).click();
  await expect(page).toHaveURL(/\/curriculum\/$/);
  await expect(navigation.getByRole('link', { name: 'Experience', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#career .timeline-entry')).toHaveCount(profile.experience.length);
  await expect(page.locator('#education .education-record')).toHaveCount(profile.education.length);
  await expect(page.locator('#career')).toContainText(profile.experience[0].bullets[3]);
  await expect(page.locator('#education')).toContainText('Awarded February 2026');
  const icra = page.locator('#recognition .recognition-card').filter({ hasText: 'IEEE ICRA Best Paper Award' });
  await expect(icra).toContainText('Finalist - IEEE ICRA Best Paper Award on Unmanned Aerial Vehicles');
  await expect(icra).not.toContainText(/\bWinner\b/);
  const eth = page.locator('#recognition .recognition-card').filter({ hasText: 'Exploration Robotic Competition' });
  await expect(eth).toHaveCount(1);
  await expect(eth).toContainText('Winner - Exploration Robotic Competition');
  await expect(eth).toContainText('2023');
  await expect(eth).toContainText('ETH Robotics Summer School');
  await expect(eth).not.toContainText(/undefined|co-authored paper/i);
  await expect(eth.locator('a')).toHaveCount(0);
  await expect(page.locator('#skills')).toContainText('English: professional working proficiency.');
  await expect(page.getByRole('link', { name: 'Download CV', exact: false })).toHaveAttribute('href', '/assets/Antonello_Paolino_CV.pdf');
  await navigation.getByRole('link', { name: 'Publications', exact: true }).click();
  await expect(page).toHaveURL(/\/publications\/$/);
  await expect(navigation.getByRole('link', { name: 'Publications', exact: true })).toHaveAttribute('aria-current', 'page');
  expect((await page.locator('.publications h3').allTextContents()).sort())
    .toEqual(profile.publications.map((item) => item.title).sort());
  await expect(page.locator('#journal-articles .publications li')).toHaveCount(2);
  await expect(page.locator('#conference-papers .publications li')).toHaveCount(3);
  await expect(page.locator('#preprints .publications li')).toHaveCount(1);
  await expect(page.locator('#posters-abstracts .publication-year span')).toHaveText(['Poster', 'Conference abstract']);
  await expect(page.locator('#doctoral-thesis')).toContainText(profile.thesis.title);
  await navigation.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page).toHaveURL('http://127.0.0.1:4175/');
  await expect(page.locator('.hero')).toBeInViewport();
});

test('experience retains full online detail and uses the approved concise CV variants', async ({ page }) => {
  const profile = JSON.parse(await readFile(new URL('../data/profile.json', import.meta.url), 'utf8'));
  await page.goto('/');
  const overview = page.locator('#experience .timeline-entry');
  await expect(overview.locator('h3')).toHaveText(profile.experience.map((item) => item.role));
  await expect(overview.locator('.timeline-date')).toHaveText(profile.experience.map((item) => item.dates));
  await expect(overview.locator('div > p:last-child')).toHaveText(profile.experience.map((item) => item.summary));
  await page.goto('/curriculum/');
  await expect(page.locator('.profile-summary')).toHaveText(profile.summary);
  const fullEntries = page.locator('#career .timeline-entry');
  for (const [index, item] of profile.experience.entries()) {
    await expect(fullEntries.nth(index).locator('li')).toHaveText(item.bullets);
    await expect(fullEntries.nth(index).locator('.timeline-date')).toHaveText(item.dates);
    await expect(fullEntries.nth(index).locator('.organization')).toHaveText(item.organization);
  }
  for (const [index, item] of profile.education.entries()) {
    if (item.supervisors) {
      await expect(page.locator('#education .education-record').nth(index))
        .toContainText(`Supervisors: ${item.supervisors}`);
    }
  }
  await page.goto('/cv/');
  await expect(page.locator('.cv-section').first().locator('p')).toHaveText(profile.cvSummary);
  const conciseEntries = page.locator('.cv-page:first-child .cv-entry:not(.cv-education)');
  await expect(conciseEntries).toHaveCount(profile.experience.length);
  for (const [index, item] of profile.experience.entries()) {
    await expect(conciseEntries.nth(index).locator('h3')).toHaveText(item.role);
    await expect(conciseEntries.nth(index).locator('.cv-entry-heading > span')).toHaveText(item.dates);
    await expect(conciseEntries.nth(index).locator('li')).toHaveText(item.cvBullets ?? item.bullets);
  }
  for (const [index, item] of profile.education.entries()) {
    if (item.supervisors) {
      await expect(page.locator('.cv-education').nth(index))
        .toContainText(`Supervisors: ${item.supervisors}`);
    }
  }
  await expect(page.locator('.cv-recognition')).toHaveCount(profile.recognition.length);
});

test('new routes resolve with and without trailing slashes and have distinct metadata', async ({ page, request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const [route, title, heading] of [
    ['/curriculum', 'Experience & Education', 'curriculum-title'],
    ['/publications', 'Publications', 'publications-page-title'],
  ]) {
    for (const url of [route, `${route}/`]) {
      const response = await request.get(url);
      expect(response.ok(), url).toBeTruthy();
      expect(await response.text()).toContain(`id="${heading}"`);
    }
    await page.goto(`${route}/`);
    await expect(page).toHaveTitle(`Antonello Paolino | ${title}`);
    const canonical = `https://antonellopaolino.github.io${route}/`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
    expect(sitemap).toContain(`<loc>${canonical}</loc>`);
  }
});

test('research figures support dot and keyboard navigation and stay selected on resize', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/#research');
  const gallery = page.getByRole('region', { name: 'Thesis figure gallery' });
  const track = gallery.locator('.research-track');
  const status = gallery.locator('.gallery-status');
  const dots = gallery.locator('.gallery-dot');
  const lastSlideOffset = () => track.evaluate((element) => {
    const last = element.lastElementChild.getBoundingClientRect();
    return Math.abs(last.left - element.getBoundingClientRect().left);
  });
  const figures = ['5.11(a)', '5.12(a)', '7.1', '8.3', '8.17'];
  await expect(dots).toHaveCount(figures.length);
  for (const [index, number] of figures.entries()) {
    await expect(dots.nth(index)).toHaveAccessibleName(`Show Figure ${number}`);
  }
  await expect(gallery.locator('figcaption').getByText(/^Figure\s/)).toHaveCount(0);
  await expect(gallery.getByRole('link', { name: 'Open GIF' })).toHaveCount(0);
  await expect(gallery.locator('figcaption').first()).toContainText('Surface pressure from RANS CFD');
  await expect(dots.first()).toHaveAttribute('aria-current', 'true');
  await dots.nth(1).click();
  await expect(status).toHaveText('2 of 5');
  await expect.poll(() => track.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await track.focus();
  await page.keyboard.press('ArrowRight');
  await expect(status).toHaveText('3 of 5');
  await page.keyboard.press('End');
  await expect(status).toHaveText('5 of 5');
  await expect(dots.last()).toHaveAttribute('aria-current', 'true');
  await expect.poll(lastSlideOffset).toBeLessThan(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(lastSlideOffset).toBeLessThan(2);
  await expect(status).toHaveText('5 of 5');
  await track.focus();
  await page.keyboard.press('Home');
  await expect(status).toHaveText('1 of 5');
  await expect(dots.first()).toHaveAttribute('aria-current', 'true');
  expect(await track.evaluate((element) => getComputedStyle(element).scrollbarWidth)).toBe('none');
});

test('dots can be scrubbed and scrolling over images changes slides without trapping page scrolling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/#research');
  const gallery = page.getByRole('region', { name: 'Thesis figure gallery' });
  const dots = gallery.locator('.gallery-dot');
  await dots.first().scrollIntoViewIfNeeded();
  const first = await dots.first().boundingBox();
  const last = await dots.last().boundingBox();
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(last.x + last.width / 2, last.y + last.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(dots.last()).toHaveAttribute('aria-current', 'true');
  await dots.first().click();
  await gallery.locator('.research-image-link').first().hover();
  await page.mouse.wheel(0, 150);
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
  await dots.last().click();
  await page.clock.fastForward(500);
  await gallery.locator('.research-image-link').last().hover();
  const top = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 240);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(top);
  await expect(dots.last()).toHaveAttribute('aria-current', 'true');
});

test('touch dragging across dots selects a figure', async ({ browser }) => {
  const context = await browser.newContext({
    hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  await mockYouTube(context);
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4175/#research');
  const dots = page.locator('.gallery-dot');
  await dots.first().scrollIntoViewIfNeeded();
  const first = await dots.first().boundingBox();
  const last = await dots.last().boundingBox();
  const client = await context.newCDPSession(page);
  const x = first.x + first.width / 2;
  const y = first.y + first.height / 2;
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let step = 1; step <= 5; step++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{ x: x + (last.x - first.x) * step / 5, y }],
    });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(dots.last()).toHaveAttribute('aria-current', 'true');
  await context.close();
});

test('the gallery supports native mobile swipes and animation links without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false, hasTouch: true, isMobile: true,
    viewport: { width: 390, height: 844 }, reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const animations = [];
  page.on('request', (request) => { if (request.url().endsWith('.gif')) animations.push(request.url()); });
  await page.goto('http://127.0.0.1:4175/#research');
  const gallery = page.getByRole('region', { name: 'Thesis figure gallery' });
  const track = gallery.locator('.research-track');
  await track.scrollIntoViewIfNeeded();
  await expect(gallery.locator('.gallery-dots')).toBeHidden();
  const box = await track.boundingBox();
  const client = await context.newCDPSession(page);
  const y = box.y + Math.min(box.height / 2, 150);
  const start = box.x + box.width - 25;
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start, y }] });
  for (let step = 1; step <= 6; step++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{ x: start - (box.width - 50) * step / 6, y }],
    });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => track.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  const figure = gallery.locator('.research-figure').nth(1);
  await expect(figure.locator('.research-image-link')).toHaveAttribute('href', '/assets/research/lbm-simulation.gif');
  await expect(gallery.getByRole('button')).toHaveCount(0);
  expect(animations).toEqual([]);
  await context.close();
});

test('only the active GIF plays automatically, loops, and stops offscreen or for reduced motion', async ({ page }) => {
  const requests = [];
  page.on('request', (request) => { if (request.url().endsWith('.gif')) requests.push(request.url()); });
  await page.goto('/#research');
  const gallery = page.getByRole('region', { name: 'Thesis figure gallery' });
  const dots = gallery.locator('.gallery-dot');
  const lbm = gallery.locator('.research-figure').nth(1);
  const flight = gallery.locator('.research-figure').nth(2);
  await expect(lbm.locator('img')).toHaveAttribute('src', /-poster\.png$/);
  expect(requests).toEqual([]);
  await dots.nth(1).click();
  await expect(lbm.locator('img')).toHaveAttribute('src', '/assets/research/lbm-simulation.gif');
  await expect.poll(() => lbm.locator('img').evaluate((image) => image.complete && image.naturalWidth > 0)).toBeTruthy();
  await dots.nth(2).click();
  await expect(lbm.locator('img')).toHaveAttribute('src', /-poster\.png$/);
  await expect(flight.locator('img')).toHaveAttribute('src', '/assets/research/aerodynamic-flight.gif');
  await expect.poll(() => flight.locator('img').evaluate((image) => image.complete && image.naturalWidth > 0)).toBeTruthy();
  await page.locator('#contact').scrollIntoViewIfNeeded();
  await expect(flight.locator('img')).toHaveAttribute('src', /-poster\.png$/);
  await gallery.scrollIntoViewIfNeeded();
  await expect(flight.locator('img')).toHaveAttribute('src', '/assets/research/aerodynamic-flight.gif');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(flight.locator('img')).toHaveAttribute('src', /-poster\.png$/);
  expect(await gallery.locator('.research-track').evaluate((element) => getComputedStyle(element).scrollBehavior)).toBe('auto');
  await expect(gallery.getByRole('button', { name: /play|pause|stop/i })).toHaveCount(0);
  expect(new Set(requests).size).toBe(2);
  for (const name of ['lbm-simulation', 'aerodynamic-flight']) {
    const gif = await readFile(new URL(`../dist/assets/research/${name}.gif`, import.meta.url));
    const extension = gif.indexOf('NETSCAPE2.0');
    expect(extension).toBeGreaterThan(0);
    expect([...gif.subarray(extension + 11, extension + 16)]).toEqual([3, 1, 0, 0, 0]);
  }
});

test('slideshow waits eight seconds for stills and a full GIF cycle, then wraps to the first figure', async ({ page }) => {
  const gallery = await clockedGallery(page);
  const dots = gallery.locator('.gallery-dot');
  const status = gallery.locator('.gallery-status');
  const durations = [8000, 21100, 15030, 8000, 8000];
  for (let index = 0; index < durations.length; index++) {
    await expect.poll(() => gallery.locator('.research-figure').nth(index).locator('img')
      .evaluate((image) => image.complete && image.naturalWidth > 0)).toBeTruthy();
    await gallery.hover();
    await page.clock.runFor(500);
    await page.mouse.move(0, 0);
    await expect(status).toHaveAttribute('aria-live', 'off');
    await page.clock.fastForward(durations[index] - 1);
    await expect(dots.nth(index)).toHaveAttribute('aria-current', 'true');
    await page.clock.fastForward(1);
    await expect(dots.nth((index + 1) % durations.length)).toHaveAttribute('aria-current', 'true');
    await page.clock.runFor(250);
  }
});

test('automatic changes pause on hover and focus, and reduced motion disables all autoplay', async ({ page }) => {
  const gallery = await clockedGallery(page);
  const dots = gallery.locator('.gallery-dot');
  await gallery.hover();
  await page.clock.fastForward(30000);
  await expect(dots.first()).toHaveAttribute('aria-current', 'true');
  await dots.nth(1).click();
  await page.clock.runFor(250);
  const image = gallery.locator('.research-figure').nth(1).locator('img');
  await expect(image).toHaveAttribute('src', '/assets/research/lbm-simulation.gif');
  await page.mouse.move(0, 0);
  await page.clock.fastForward(90000);
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(image).toHaveAttribute('src', /-poster\.png$/);
  await page.locator('#research-title').click();
  await page.clock.fastForward(90000);
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
  await expect(image).toHaveAttribute('src', /-poster\.png$/);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(image).toHaveAttribute('src', '/assets/research/lbm-simulation.gif');
});

test('an automatic animation loading failure is visible and revisiting the figure retries it', async ({ page }) => {
  await page.route('**/research/lbm-simulation.gif', (route) => route.abort());
  await page.goto('/#research');
  const gallery = page.getByRole('region', { name: 'Thesis figure gallery' });
  const dots = gallery.locator('.gallery-dot');
  await dots.nth(1).click();
  const figure = gallery.locator('.research-figure').nth(1);
  await expect(figure.getByRole('alert')).toBeVisible();
  await expect(figure.locator('img')).toHaveAttribute('src', /-poster\.png$/);
  await dots.first().click();
  await page.unroute('**/research/lbm-simulation.gif');
  await dots.nth(1).click();
  await expect(figure.getByRole('alert')).toBeHidden();
  await expect(figure.locator('img')).toHaveAttribute('src', '/assets/research/lbm-simulation.gif');
  await expect.poll(() => figure.locator('img').evaluate((image) => image.complete && image.naturalWidth > 0)).toBeTruthy();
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
    expect(texts[0]).toContain('AESTAR');
    expect(texts[0]).toContain('Kalman');
    expect(texts[0]).toContain('Prof. Tommaso Astarita');
    expect(texts[0]).toContain('Dr. Mattia Contino');
    expect(texts[0]).toContain('Dr. Gabriele Nava');
    expect(texts[1]).toContain('Selected publications'.toUpperCase());
    expect(texts[1]).toContain('Preprint');
    expect(texts[1]).toContain('Isaac Lab');
    expect(texts[1]).toContain('English: professional working proficiency.');
    expect(texts[1]).toContain('Winner - Exploration Robotic Competition');
    expect(texts[1]).toContain('ETH Robotics Summer School');
    expect(texts[1]).toContain('Finalist - IEEE ICRA Best Paper Award');
    const text = texts.join(' ');
    expect(text).not.toMatch(/\+39|\b\d{9,11}\b|\b(?:home address|telephone|phone|postcode)\b/i);
    expect(text.match(/DOI:/g)).toHaveLength(5);
  } finally {
    await task.destroy();
  }
});
