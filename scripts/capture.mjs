#!/usr/bin/env node
/**
 * Capture the screenshots used by the README from the running preview.
 * Run `npm run preview` in another terminal, then `node scripts/capture.mjs`.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = path.join(ROOT, '.tmp');
const OUT = path.join(ROOT, 'docs', 'screenshots');
mkdirSync(TMP, { recursive: true });
mkdirSync(OUT, { recursive: true });
process.env.TEMP = TMP;
process.env.TMP = TMP;

const { chromium } = await import('playwright-core');
const BASE = (process.env.FANJI_URL || 'http://127.0.0.1:4173/').replace(/\/?$/, '/');
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
if (!executablePath) throw new Error('No Chrome / Edge found. Set CHROME_PATH.');

// A four-item library used only for the documentation screenshots. The sample
// covers all three statuses and both episode-picker variants (known / unknown).
const catalog = JSON.parse(readFileSync(path.join(ROOT, 'src', 'data', 'catalog.json'), 'utf8'));
const byTitle = (title) => {
  const item = catalog.items.find((candidate) => candidate.title === title);
  if (!item) throw new Error(`Screenshot sample not in catalog: ${title}`);
  return item;
};
const sampleNow = Date.now();
const libraryEntries = {
  [byTitle('药屋少女的呢喃 第3期').id]: { status: 'watching', progress: 8, updatedAt: sampleNow },
  [byTitle('赛博朋克 边缘行者2').id]: { status: 'plan', progress: 0, updatedAt: sampleNow },
  [byTitle('青春之箱 第2期').id]: { status: 'completed', progress: 1, updatedAt: sampleNow },
  [byTitle('我家的弟弟们 真是让您费心了').id]: { status: 'watching', progress: 12, updatedAt: sampleNow },
};

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'],
});

async function freezeTicker(page) {
  await page.addStyleTag({ content: '.ticker-track{animation:none !important}' });
}

async function settle(page, milliseconds = 500) {
  await page.waitForTimeout(milliseconds);
}

try {
  /* Desktop */
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: 'zh-CN',
    timezoneId: 'Asia/Hong_Kong',
    deviceScaleFactor: 1,
  });
  const page = await desktop.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  await freezeTicker(page);
  await settle(page, 600);
  await page.screenshot({ path: path.join(OUT, 'desktop-home.png') });
  console.log('captured desktop-home.png');

  await page.evaluate(() => {
    const catalog = document.getElementById('catalog');
    window.scrollTo({ top: catalog.offsetTop - 70, behavior: 'instant' });
  });
  await settle(page, 650);
  await page.screenshot({ path: path.join(OUT, 'desktop-catalog.png') });
  console.log('captured desktop-catalog.png');

  await page.locator('.nav-link').filter({ hasText: '放送表' }).click();
  await settle(page, 1100);
  await page.screenshot({ path: path.join(OUT, 'desktop-schedule.png') });
  console.log('captured desktop-schedule.png');

  await page.locator('.timeline-item').filter({ hasText: '药屋少女' }).first().click();
  await page.waitForSelector('.detail-drawer');
  await page.waitForFunction(() => !document.querySelector('.wiki-skeleton'), null, { timeout: 16000 }).catch(() => {});
  await settle(page, 500);
  await page.screenshot({ path: path.join(OUT, 'desktop-detail.png') });
  console.log('captured desktop-detail.png');

  await page.locator('.preview-row').click();
  await page.waitForSelector('.player-dialog');
  await settle(page, 2000);
  const biliFrame = page.frames().find((frame) => /player\.bilibili\.com/.test(frame.url()));
  if (biliFrame) {
    try {
      await biliFrame.waitForSelector('.bpx-player-ctrl-play', { timeout: 12000 });
      await biliFrame.locator('.bpx-player-ctrl-play').first().click({ timeout: 4000 });
      await settle(page, 3600);
      await page.mouse.move(720, 520);
      await settle(page, 250);
    } catch {
      // Keep the screenshot useful even when Bilibili is slow or offline.
    }
  }
  await page.screenshot({ path: path.join(OUT, 'desktop-player.png') });
  console.log('captured desktop-player.png');

  await page.locator('.player-close').click();
  await settle(page, 400);
  await page.locator('.source-button').click();
  await page.waitForSelector('.sources-dialog');
  await settle(page, 400);
  await page.screenshot({ path: path.join(OUT, 'desktop-sources.png') });
  console.log('captured desktop-sources.png');

  const library = await desktop.newPage();
  await library.goto(BASE, { waitUntil: 'networkidle' });
  await library.evaluate((entries) => {
    localStorage.setItem('fanji:follows:v2', JSON.stringify(entries));
    localStorage.removeItem('fanji:bookmarks:v1');
  }, libraryEntries);
  await library.reload({ waitUntil: 'networkidle' });
  await library.locator('.nav-link').filter({ hasText: '我的追番' }).click();
  await settle(library, 1000);
  await library.evaluate(() => {
    const bar = document.querySelector('.library-bar');
    if (bar) window.scrollTo({ top: bar.getBoundingClientRect().top + window.scrollY - 84, behavior: 'instant' });
  });
  await settle(library, 450);
  await library.screenshot({ path: path.join(OUT, 'desktop-library.png') });
  console.log('captured desktop-library.png');
  await desktop.close();

  /* Mobile */
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    timezoneId: 'Asia/Hong_Kong',
  });
  const phone = await mobile.newPage();
  await phone.goto(BASE, { waitUntil: 'networkidle' });
  await phone.waitForFunction(() => document.fonts.status === 'loaded');
  await freezeTicker(phone);
  await settle(phone, 600);
  await phone.screenshot({ path: path.join(OUT, 'mobile-home.png') });
  console.log('captured mobile-home.png');

  await phone.locator('.hero-stage').evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await settle(phone, 500);
  await phone.screenshot({ path: path.join(OUT, 'mobile-hero.png') });
  console.log('captured mobile-hero.png');

  await phone.evaluate(() => {
    const catalog = document.getElementById('catalog');
    window.scrollTo({ top: catalog.offsetTop - 60, behavior: 'instant' });
  });
  await settle(phone, 500);
  await phone.screenshot({ path: path.join(OUT, 'mobile-catalog.png') });
  console.log('captured mobile-catalog.png');

  await phone.locator('.anime-card .card-cover-button').first().click();
  await phone.waitForSelector('.detail-drawer');
  await phone.waitForFunction(() => !document.querySelector('.wiki-skeleton'), null, { timeout: 16000 }).catch(() => {});
  await settle(phone, 500);
  await phone.screenshot({ path: path.join(OUT, 'mobile-detail.png') });
  console.log('captured mobile-detail.png');

  await phone.locator('.preview-row').evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await settle(phone, 400);
  await phone.locator('.preview-row').click();
  await phone.waitForSelector('.player-dialog');
  await settle(phone, 600);
  await phone.screenshot({ path: path.join(OUT, 'mobile-player.png') });
  console.log('captured mobile-player.png');

  const mobileLibrary = await mobile.newPage();
  await mobileLibrary.goto(BASE, { waitUntil: 'networkidle' });
  await mobileLibrary.evaluate((entries) => {
    localStorage.setItem('fanji:follows:v2', JSON.stringify(entries));
    localStorage.removeItem('fanji:bookmarks:v1');
  }, libraryEntries);
  await mobileLibrary.reload({ waitUntil: 'networkidle' });
  await mobileLibrary.locator('.mobile-nav button').filter({ hasText: '我的追番' }).click();
  await settle(mobileLibrary, 1000);
  await mobileLibrary.locator('.library-tab').filter({ hasText: '未看完' }).click();
  await settle(mobileLibrary, 300);
  await mobileLibrary.evaluate(() => {
    const bar = document.querySelector('.library-bar');
    if (bar) window.scrollTo({ top: bar.getBoundingClientRect().top + window.scrollY - 70, behavior: 'instant' });
  });
  await settle(mobileLibrary, 400);
  await mobileLibrary.screenshot({ path: path.join(OUT, 'mobile-library.png') });
  console.log('captured mobile-library.png');
  await mobile.close();
} finally {
  await browser.close();
}
