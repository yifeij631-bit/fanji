#!/usr/bin/env node
/**
 * Browser verification for the Fanji prototype.
 *
 *   npm run verify                         # UI + local-data checks; live checks are best-effort
 *   VERIFY_NETWORK=1 npm run verify        # also require Moegirl + Bilibili playback to work
 *   VERIFY_NETWORK=1 SKIP_NETWORK_TESTS=1 npm run verify  # intentionally skip live checks
 *
 * The script starts Vite preview on 127.0.0.1:4173 when nothing is serving there.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = path.join(ROOT, '.tmp');
mkdirSync(TMP, { recursive: true });
// Playwright creates its browser profile under TEMP. Keep that inside the workspace.
process.env.TEMP = TMP;
process.env.TMP = TMP;

const { chromium } = await import('playwright-core');
const BASE = (process.env.FANJI_URL || 'http://127.0.0.1:4173/').replace(/\/?$/, '/');
const REQUIRE_NETWORK = process.env.VERIFY_NETWORK === '1' && process.env.SKIP_NETWORK_TESTS !== '1';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
if (!executablePath) {
  console.error('未找到可用的 Chrome / Edge。可以用 CHROME_PATH 指定浏览器路径。');
  process.exit(1);
}

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function reachable() {
  try {
    // Local preview answers in milliseconds; public Pages can take several
    // seconds from this network before the first byte arrives.
    const response = await fetch(BASE, {
      signal: AbortSignal.timeout(process.env.FANJI_URL ? 15000 : 1500),
    });
    return response.ok;
  } catch {
    return false;
  }
}

let previewProcess = null;
if (!(await reachable())) {
  if (process.env.FANJI_URL) {
    console.error(`FANJI_URL 无法访问：${BASE}`);
    process.exit(1);
  }
  previewProcess = spawn(
    process.execPath,
    [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--host', '127.0.0.1', '--port', '4173'],
    { cwd: ROOT, stdio: 'ignore', windowsHide: true },
  );
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (await reachable()) break;
    await sleep(250);
  }
  if (!(await reachable())) {
    console.error('预览服务没有在 127.0.0.1:4173 启动。');
    previewProcess.kill();
    process.exit(1);
  }
}

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'],
});
const PUBLIC_BASE = Boolean(process.env.FANJI_URL);
const NAVIGATION_OPTIONS = PUBLIC_BASE
  ? { waitUntil: 'domcontentloaded', timeout: 90000 }
  : { waitUntil: 'networkidle' };
async function waitForApp(page) {
  await page.waitForSelector('.hero-title', { timeout: PUBLIC_BASE ? 60000 : 15000 });
}

const passed = [];
const failures = [];
const ignoredThirdPartyConsole = [];

async function step(name, fn) {
  try {
    await fn();
    passed.push(name);
    console.log(`  ✓ ${name}`);
    return true;
  } catch (error) {
    failures.push({ name, message: error?.message || String(error) });
    console.log(`  ✗ ${name}\n    ${String(error?.message || error).split('\n').slice(0, 4).join('\n    ')}`);
    return false;
  }
}

function norm(value) {
  return value.replace(/\s+/g, ' ').trim();
}

async function waitForFrame(page, pattern, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const frame = page.frames().find((candidate) => pattern.test(candidate.url()));
    if (frame) return frame;
    await page.waitForTimeout(200);
  }
  return null;
}

function attachErrorCollectors(page, errors) {
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (/bili-user-fingerprint|player\.bilibili\.com|bilibili/i.test(text)) {
      ignoredThirdPartyConsole.push(text);
    } else if (/Failed to load resource: net::ERR_/i.test(text)) {
      // Optional external content (e.g. Moegirl) can be blocked at the network
      // layer without the app throwing; its UX fallback is asserted in the
      // detail-drawer step instead.
      ignoredThirdPartyConsole.push(text);
    } else {
      errors.push(`console: ${text.slice(0, 240)}`);
    }
  });
}

let desktopContext;
let mobileContext;
try {
  /* ------------------------------------------------------------------ */
  /* Desktop                                                             */
  /* ------------------------------------------------------------------ */
  console.log(`\nDesktop · 1440 × 1000 · ${BASE}`);
  desktopContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: 'zh-CN',
    timezoneId: 'Asia/Hong_Kong',
  });
  const desktopErrors = [];
  const page = await desktopContext.newPage();
  attachErrorCollectors(page, desktopErrors);
  await page.goto(BASE, NAVIGATION_OPTIONS);
  if (PUBLIC_BASE) await waitForApp(page);
  await page.waitForFunction(() => document.fonts.status === 'loaded');

  await step('首页加载、标题与无横向溢出', async () => {
    assert.match(await page.title(), /番迹 FANJI/);
    assert.equal(await page.locator('.hero-title').count(), 1);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
    );
  });

  await step('首屏显示 12 张卡片、1765 部作品、1476 支预告、1304 部正版入口', async () => {
    assert.equal(await page.locator('.anime-card').count(), 12);
    const footnote = norm(await page.locator('.hero-footnote').innerText());
    assert.match(footnote, /1765 部作品/);
    assert.match(footnote, /1476 支预告/);
    assert.match(footnote, /1304 部有正版入口/);
    assert.equal(await page.locator('.quarter-chips .filter-chip').count(), 5);
    assert.equal(await page.locator('[data-filter="year"] .filter-chip').count(), 10);
  });

  await step('GiriGiri 映射数据：1189 个精确标题 + 127 个相关搜索，查询均已验证', async () => {
    const catalog = JSON.parse(readFileSync(new URL('../src/data/catalog.json', import.meta.url), 'utf8'));
    const counts = { exact: 0, broad: 0, none: 0 };
    for (const item of catalog.items) {
      const kind = item.girigiri?.kind || 'none';
      counts[kind] += 1;
      if (item.girigiri) {
        assert.ok(item.girigiri.query.length >= 2 && item.girigiri.query.length <= 50);
        if (kind === 'exact') assert.ok(item.girigiri.matchedTitle);
      }
    }
    assert.deepEqual(counts, { exact: 1189, broad: 127, none: 449 });
    const drug = catalog.items.find((item) => item.id === '2026-10:15346d0a');
    assert.equal(drug.girigiri.kind, 'exact');
    assert.equal(drug.girigiri.query, '药屋少女的呢喃 第三季');
  });

  await step('搜索「药屋」只命中 1 部，回车后滚动到片单', async () => {
    const input = page.locator('.hero-search-input');
    await input.fill('药屋');
    await page.waitForFunction(() => document.querySelector('.result-copy')?.textContent?.includes('1 部作品'));
    assert.match(norm(await page.locator('.result-copy').innerText()), /1 部作品.*搜索「药屋」/);
    assert.deepEqual(await page.locator('.card-title').allInnerTexts(), ['药屋少女的呢喃 第3期']);
    await input.press('Enter');
    await page.waitForTimeout(1200);
    const top = await page.locator('#catalog').evaluate((element) => element.getBoundingClientRect().top);
    assert.ok(top > 0 && top < 140, `片单应滚动到顶部附近，实际 top=${top}`);
    await page.locator('.search-clear').click();
    await page.waitForTimeout(260);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^75 部作品/);
  });

  await step('季度 + 年份组合：2026 冬 71 部，切到 2025 冬 56 部，重置回 2026 秋 75 部', async () => {
    const yearRow = page.locator('[data-filter="year"]');
    const quarterRow = page.locator('.quarter-chips');
    assert.match(norm(await yearRow.innerText()), /2027 0/);
    assert.match(norm(await yearRow.innerText()), /2026 75/);
    assert.match(norm(await quarterRow.innerText()), /全部 296/);
    assert.match(norm(await quarterRow.innerText()), /冬季 · 1 月 71/);
    await quarterRow.getByRole('button', { name: /^冬季/ }).click();
    await page.waitForTimeout(220);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^71 部作品.*2026 年.*冬季 1 月/);
    await yearRow.getByRole('button', { name: /^2025/ }).click();
    await page.waitForTimeout(250);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^56 部作品.*2025 年.*冬季 1 月/);
    await page.locator('.reset-button').click();
    await page.waitForTimeout(220);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^75 部作品.*2026 年.*秋季 10 月/);
    assert.match(norm(await page.locator('.quarter-chips .is-active').innerText()), /^秋季/);
    assert.match(norm(await page.locator('[data-filter="year"] .is-active').innerText()), /^2026/);
  });

  await step('跨范围空结果：2027 + 秋季为 0，可放宽到全部年份 / 季度查看 1765 部', async () => {
    await page.locator('[data-filter="year"]').getByRole('button', { name: /^2027/ }).click();
    await page.waitForTimeout(250);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^0 部作品.*2027 年.*秋季 10 月/);
    assert.match(norm(await page.locator('.empty-state').innerText()), /在全部年份 \/ 季度查看 1765 部/);
    await page.locator('.empty-state .primary-button').click();
    await page.waitForTimeout(250);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^1765 部作品/);
    assert.match(norm(await page.locator('.quarter-chips .is-active').innerText()), /^全部/);
    assert.match(norm(await page.locator('[data-filter="year"] .is-active').innerText()), /^全部/);
    await page.locator('.reset-button').click();
    await page.waitForTimeout(220);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^75 部作品/);
  });

  await step('类型 + 放送日组合筛选：类型「奇幻」26 部，周五 2 部', async () => {
    const genreRow = page.locator('[data-filter="genre"]');
    await genreRow.getByRole('button', { name: /^奇幻/ }).click();
    await page.waitForTimeout(220);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^26 部作品.*类型 · 奇幻/);
    assert.equal(await page.locator('[data-filter="tag"]').count(), 0, '细分题材筛选应已移除');
    assert.equal(await page.locator('.filter-label').filter({ hasText: '细分题材' }).count(), 0);
    await page.locator('[data-filter="day"]').getByRole('button', { name: /^周五/ }).click();
    await page.waitForTimeout(220);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^2 部作品.*类型 · 奇幻.*周五/);
    assert.deepEqual(await page.locator('.card-title').allInnerTexts(), ['药屋少女的呢喃 第3期', '苍蓝传承']);
    await page.locator('.reset-button').click();
    await page.waitForTimeout(220);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^75 部作品/);
    assert.equal(await page.locator('.reset-button').isDisabled(), true);
  });

  await step('版本筛选：TV 番 / 泡面番 / 其他形态可区分', async () => {
    const formatRow = page.locator('[data-filter="format"]');
    assert.match(norm(await formatRow.innerText()), /TV 番 70/);
    assert.match(norm(await formatRow.innerText()), /泡面番 1/);
    assert.match(norm(await formatRow.innerText()), /其他形态 4/);
    await formatRow.getByRole('button', { name: /^泡面番/ }).click();
    await page.waitForTimeout(220);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^1 部作品.*泡面番/);
    assert.deepEqual(await page.locator('.card-title').allInnerTexts(), ['小游家']);
    await page.locator('.reset-button').click();
    await page.waitForTimeout(220);
    await formatRow.getByRole('button', { name: /^其他形态/ }).click();
    await page.waitForTimeout(220);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^4 部作品.*其他形态/);
    assert.equal(await page.locator('.anime-card').count(), 4);
    await page.locator('.reset-button').click();
    await page.waitForTimeout(220);
  });

  await step('原作筛选：原创 7 部', async () => {
    await page.locator('[data-filter="origin"]').getByRole('button', { name: /^原创/ }).click();
    await page.waitForTimeout(220);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^7 部作品.*原创/);
    assert.equal(await page.locator('.anime-card').count(), 7);
    await page.locator('.reset-button').click();
    await page.waitForTimeout(220);
  });

  await step('空结果引导：2027 冬 + 有正版入口 = 0，可切到全部范围查看 1304 部', async () => {
    await page.locator('.quarter-chips').getByRole('button', { name: /^冬季/ }).click();
    await page.locator('[data-filter="year"]').getByRole('button', { name: /^2027/ }).click();
    await page.waitForTimeout(250);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^74 部作品.*2027 年.*冬季 1 月/);
    await page.locator('.filter-toggle').filter({ hasText: '有正版入口' }).click();
    await page.waitForTimeout(250);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^0 部作品/);
    assert.equal(await page.locator('.empty-state').count(), 1);
    assert.match(norm(await page.locator('.empty-state').innerText()), /在全部年份 \/ 季度查看 1304 部/);
    await page.locator('.empty-state .primary-button').click();
    await page.waitForTimeout(250);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^1304 部作品/);
    await page.locator('.reset-button').click();
    await page.waitForTimeout(220);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^75 部作品/);
  });

  await step('声优搜索「悠木碧」：当前季 6 部，放宽年份 / 季度后 82 部', async () => {
    await page.locator('.hero-search-input').fill('悠木碧');
    await page.waitForTimeout(550);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^6 部作品.*搜索「悠木碧」/);
    await page.locator('.other-season-link').click();
    await page.waitForTimeout(250);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^82 部作品.*搜索「悠木碧」/);
    await page.locator('.search-clear').click();
    await page.waitForTimeout(550);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^1765 部作品/);
    await page.locator('.reset-button').click();
    await page.waitForTimeout(250);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^75 部作品/);
  });

  await step('排序：最新开播、名称 A–Z 可用，并可恢复推荐顺序', async () => {
    const select = page.locator('.sort-select-wrap select');
    await select.selectOption('newest');
    await page.waitForTimeout(250);
    assert.equal(await page.locator('.card-title').first().innerText(), '愚者之夜');
    await select.selectOption('name');
    await page.waitForTimeout(250);
    const titles = await page.locator('.card-title').allInnerTexts();
    assert.equal(titles.length, 12);
    assert.ok(
      titles.every((title, index) => index === 0 || titles[index - 1].localeCompare(title, 'zh-Hans-CN') <= 0),
      '名称排序应单调递增',
    );
    await select.selectOption('recommended');
    await page.waitForTimeout(250);
    assert.equal(await page.locator('.card-title').first().innerText(), '药屋少女的呢喃 第3期');
  });

  await step('追番升级：旧版收藏自动迁移为没开始看，并保留我的追番', async () => {
    await page.evaluate(() => {
      localStorage.removeItem('fanji:follows:v2');
      localStorage.setItem('fanji:bookmarks:v1', JSON.stringify(['2026-10:15346d0a']));
    });
    await page.reload(NAVIGATION_OPTIONS);
    if (PUBLIC_BASE) await waitForApp(page);
    await page.waitForTimeout(350);
    assert.match(norm(await page.locator('.nav-link').filter({ hasText: '我的追番' }).innerText()), /我的追番 1/);
    const migrated = await page.evaluate(() => JSON.parse(localStorage.getItem('fanji:follows:v2') || '{}'));
    assert.equal(migrated['2026-10:15346d0a'].status, 'plan');
    assert.equal(migrated['2026-10:15346d0a'].progress, 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('fanji:bookmarks:v1')), null);

    await page.locator('.nav-link').filter({ hasText: '我的追番' }).click();
    await page.waitForTimeout(800);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^1 部作品.*我的追番/);
    assert.deepEqual(await page.locator('.card-title').allInnerTexts(), ['药屋少女的呢喃 第3期']);
    assert.deepEqual(
      (await page.locator('.library-tab').allInnerTexts()).map(norm),
      ['全部 1', '未看完 0', '没开始看 1', '已看完 0'],
    );
    assert.equal(norm(await page.locator('.follow-status-option.is-active').innerText()), '没开始看');
    assert.equal(await page.locator('.follow-progress').count(), 0);

    await page.reload(NAVIGATION_OPTIONS);
    if (PUBLIC_BASE) await waitForApp(page);
    await page.waitForTimeout(300);
    assert.match(norm(await page.locator('.nav-link').filter({ hasText: '我的追番' }).innerText()), /我的追番 1/);
    await page.locator('.nav-link').filter({ hasText: '我的追番' }).click();
    await page.waitForTimeout(700);
    assert.equal(await page.locator('.anime-card').count(), 1);
  });

  await step('观看状态：没开始看 / 未看完 / 已看完可切换，未看完可填看到第 8 集', async () => {
    await page.locator('.follow-status-option').filter({ hasText: '未看完' }).click();
    await page.waitForTimeout(280);
    assert.equal(norm(await page.locator('.follow-status-option.is-active').innerText()), '未看完');
    assert.equal(await page.locator('.follow-progress-input').count(), 1);
    assert.equal(await page.locator('.follow-progress-input').inputValue(), '1');
    assert.deepEqual(
      (await page.locator('.library-tab').allInnerTexts()).map(norm),
      ['全部 1', '未看完 1', '没开始看 0', '已看完 0'],
    );
    await page.locator('.follow-progress-input').fill('8');
    await page.waitForTimeout(280);
    assert.match(norm(await page.locator('.toast').innerText()), /已看到第 8 集/);
    let stored = await page.evaluate(() => JSON.parse(localStorage.getItem('fanji:follows:v2') || '{}'));
    assert.equal(stored['2026-10:15346d0a'].status, 'watching');
    assert.equal(stored['2026-10:15346d0a'].progress, 8);

    await page.locator('.library-tab').filter({ hasText: '已看完' }).click();
    await page.waitForTimeout(280);
    assert.match(norm(await page.locator('.empty-state').innerText()), /这个状态下还没有番剧/);
    assert.match(norm(await page.locator('.empty-state').innerText()), /查看全部追番/);
    await page.locator('.empty-state .primary-button').click();
    await page.waitForTimeout(280);
    assert.equal(await page.locator('.anime-card').count(), 1);

    await page.locator('.follow-status-option').filter({ hasText: '已看完' }).click();
    await page.waitForTimeout(280);
    stored = await page.evaluate(() => JSON.parse(localStorage.getItem('fanji:follows:v2') || '{}'));
    assert.equal(stored['2026-10:15346d0a'].status, 'completed');
    assert.equal(await page.locator('.follow-progress').count(), 0);
    assert.match(norm(await page.locator('.library-tab').filter({ hasText: '已看完' }).innerText()), /1/);
    await page.locator('.follow-status-option').filter({ hasText: '没开始看' }).click();
    await page.waitForTimeout(250);
    stored = await page.evaluate(() => JSON.parse(localStorage.getItem('fanji:follows:v2') || '{}'));
    assert.equal(stored['2026-10:15346d0a'].status, 'plan');
    assert.equal(stored['2026-10:15346d0a'].progress, 0);

    await page.locator('.anime-card .bookmark-button').first().click();
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.anime-card').count(), 0);
    assert.match(norm(await page.locator('.empty-state').innerText()), /追番清单还是空的/);
    await page.locator('.empty-state .primary-button').click();
    await page.waitForTimeout(500);
    assert.match(norm(await page.locator('.nav-link.is-active').innerText()), /发现/);
    assert.equal(await page.locator('.anime-card').count(), 12);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('fanji:follows:v2') || 'null')), {});
  });

  await step('看到第几集：全 24 话可选 1–24，选到第 24 集自动归入已看完', async () => {
    await page.locator('.hero-search-input').fill('我家的弟弟们');
    await page.waitForTimeout(600);
    assert.deepEqual(await page.locator('.card-title').allInnerTexts(), ['我家的弟弟们 真是让您费心了']);
    await page.locator('.anime-card .bookmark-button').first().click();
    await page.waitForTimeout(250);
    assert.match(norm(await page.locator('.toast').innerText()), /已加入追番 · 没开始看/);
    await page.locator('.nav-link').filter({ hasText: '我的追番' }).click();
    await page.waitForTimeout(850);
    assert.deepEqual(await page.locator('.card-title').allInnerTexts(), ['我家的弟弟们 真是让您费心了']);
    await page.locator('.follow-status-option').filter({ hasText: '未看完' }).click();
    await page.waitForTimeout(280);
    const progressSelect = page.locator('.follow-progress-select');
    assert.equal(await progressSelect.count(), 1);
    assert.equal(await progressSelect.locator('option').count(), 24);
    assert.equal(await progressSelect.inputValue(), '1');
    assert.match(norm(await page.locator('.follow-progress').innerText()), /共 24 集/);
    await progressSelect.selectOption('12');
    await page.waitForTimeout(280);
    let stored = await page.evaluate(() => JSON.parse(localStorage.getItem('fanji:follows:v2') || '{}'));
    assert.equal(stored['2026-10:0cdb1d14'].status, 'watching');
    assert.equal(stored['2026-10:0cdb1d14'].progress, 12);
    assert.match(norm(await page.locator('.toast').innerText()), /已看到第 12 集/);
    await progressSelect.selectOption('24');
    await page.waitForTimeout(300);
    stored = await page.evaluate(() => JSON.parse(localStorage.getItem('fanji:follows:v2') || '{}'));
    assert.equal(stored['2026-10:0cdb1d14'].status, 'completed');
    assert.equal(stored['2026-10:0cdb1d14'].progress, 24);
    assert.equal(await page.locator('.follow-progress').count(), 0);
    assert.equal(norm(await page.locator('.follow-status-option.is-active').innerText()), '已看完');
    assert.deepEqual(
      (await page.locator('.library-tab').allInnerTexts()).map(norm),
      ['全部 1', '未看完 0', '没开始看 0', '已看完 1'],
    );

    await page.locator('.anime-card .bookmark-button').first().click();
    await page.waitForTimeout(300);
    assert.match(norm(await page.locator('.empty-state').innerText()), /追番清单还是空的/);
    await page.locator('.empty-state .primary-button').click();
    await page.waitForTimeout(500);
    assert.match(norm(await page.locator('.result-copy').innerText()), /^75 部作品/);
  });

  await step('放送表：7 个星期列、今日高亮、网络/待定区 10 部', async () => {
    await page.locator('.nav-link').filter({ hasText: '放送表' }).click();
    await page.waitForTimeout(1050);
    assert.equal(await page.locator('.day-column').count(), 7);
    assert.match(norm(await page.locator('.nav-link.is-active').innerText()), /放送表/);
    assert.equal(await page.locator('.other-schedule .anime-card').count(), 10);
    assert.equal(await page.locator('.day-column.is-today').count(), 1);
    const expectedToday = await page.evaluate(() => {
      const labels = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
      const day = new Date().getDay();
      return labels[day === 0 ? 7 : day];
    });
    assert.match(norm(await page.locator('.day-column.is-today .day-name').innerText()), new RegExp(expectedToday));
  });

  let wikiLoaded = false;
  await step('详情抽屉：元数据、平台、可关闭与惰性背景', async () => {
    await page.locator('.timeline-item').filter({ hasText: '药屋少女' }).first().click();
    await page.waitForSelector('.detail-drawer');
    await page.waitForTimeout(250);
    assert.equal(await page.locator('.detail-title').innerText(), '药屋少女的呢喃 第3期');
    assert.match(norm(await page.locator('.watch-section').innerText()), /Netflix/);
    assert.ok((await page.locator('.platform-link').count()) >= 1);
    assert.equal(await page.locator('.site').getAttribute('inert'), '');
    assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
    await page.waitForFunction(() => !document.querySelector('.wiki-skeleton'), null, { timeout: 16000 }).catch(() => {});
    wikiLoaded = (await page.locator('.wiki-found').count()) === 1;
    if (wikiLoaded) {
      assert.match(norm(await page.locator('.wiki-meta a').innerText()), /药屋少女的呢喃/);
      assert.match(norm(await page.locator('.wiki-extract').innerText()), /药屋少女的呢喃/);
    } else {
      const actual = norm(await page.locator('.wiki-section').innerText());
      if (REQUIRE_NETWORK) assert.fail(`萌娘百科摘要未加载成功：${actual.slice(0, 140)}`);
      console.log(`    ⚠ 萌娘百科实时摘要本次未加载（离线或上游波动），预览与正版入口仍可用。`);
    }
  });

  await step('GiriGiri 普通外链：使用站内存在的标题「药屋少女的呢喃 第三季」', async () => {
    const externalLink = page.locator('.external-search-link');
    const externalHref = await externalLink.getAttribute('href');
    assert.equal(
      externalHref,
      `https://ani.girigirilove.com/search?q=${encodeURIComponent('药屋少女的呢喃 第三季')}`,
    );
    assert.equal(await externalLink.getAttribute('target'), '_blank');
    assert.match((await externalLink.getAttribute('rel')) || '', /noopener/);
    assert.match((await externalLink.getAttribute('rel')) || '', /noreferrer/);
    assert.match((await externalLink.getAttribute('rel')) || '', /nofollow/);
    assert.match(norm(await externalLink.innerText()), /前往 GiriGiri/);
    const externalCard = norm(await page.locator('.external-search-card').innerText());
    assert.match(externalCard, /第三方外链.*新窗口/);
    assert.match(externalCard, /已匹配到 GiriGiri 的标题「药屋少女的呢喃 第三季」/);
    assert.match(externalCard, /并非版权方平台/);
  });

  await step('官方预告：桌面端内嵌 B 站 iframe，BVID 正确', async () => {
    await page.locator('.preview-row').click();
    await page.waitForSelector('.player-dialog');
    assert.equal(await page.locator('.player-frame iframe').count(), 1);
    const source = await page.locator('.player-frame iframe').getAttribute('src');
    assert.match(source || '', /player\.bilibili\.com\/player\.html/);
    assert.match(source || '', /BV1nMb16iEbp/);
    assert.equal(await page.locator('.player-platform-links a').count(), 1);
    assert.match(norm(await page.locator('.player-dialog').innerText()), /正片请前往正版平台/);
  });

  await step('预告播放：B 站播放器加载并实际开始播放', async () => {
    const frame = await waitForFrame(page, /player\.bilibili\.com/, 15000);
    if (!frame) {
      if (REQUIRE_NETWORK) assert.fail('B 站 iframe 未加载');
      console.log('    ⚠ B 站 iframe 本次未加载；跳过实际播放检查。');
      return;
    }
    try {
      await frame.waitForSelector('.bpx-player-ctrl-play', { timeout: 20000 });
    } catch {
      if (REQUIRE_NETWORK) throw new Error('B 站播放控件未出现');
      console.log('    ⚠ 未等到 B 站播放控件；跳过实际播放检查。');
      return;
    }
    await frame.locator('.bpx-player-ctrl-play').first().click({ timeout: 5000 });
    await page.waitForTimeout(2200);
    const state = await frame.locator('video').first().evaluate((video) => ({
      paused: video.paused,
      currentTime: video.currentTime,
      duration: video.duration,
      readyState: video.readyState,
    }));
    assert.equal(state.paused, false, '预告片应处于播放状态');
    assert.ok(state.currentTime > 0.2, `预告片进度应前进，实际 ${state.currentTime}`);
    assert.ok(state.duration > 10, `预告片时长应大于 10 秒，实际 ${state.duration}`);
    console.log(`    live preview: ${state.currentTime.toFixed(1)}s / ${state.duration.toFixed(0)}s · playing`);
  });

  await step('关闭播放器并恢复页面滚动', async () => {
    // After interacting with the cross-origin Bilibili player, keyboard focus
    // lives inside its iframe, so use the dialog's visible close control.
    await page.locator('.player-close').click();
    await page.waitForTimeout(350);
    assert.equal(await page.locator('.player-dialog').count(), 0);
    assert.equal(await page.locator('.site').getAttribute('inert'), null);
    assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
  });

  await step('数据说明弹窗：三站边界、GiriGiri 分类参考 + 普通外链、Esc 关闭并回收焦点', async () => {
    await page.locator('.source-button').click();
    await page.waitForSelector('.sources-dialog');
    assert.equal(await page.locator('.source-card').count(), 3);
    const text = norm(await page.locator('.sources-dialog').innerText());
    assert.match(text, /yuc\.wiki/);
    assert.match(text, /萌娘百科/);
    assert.match(text, /ani\.girigirilove\.com/);
    assert.match(text, /分类参考 \+ 外链/);
    assert.match(text, /年份、季度、类型、版本、原作/);
    assert.match(text, /普通外链/);
    assert.match(text, /不嵌入、不解析/);
    assert.equal(await page.locator('.site').getAttribute('inert'), '');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(350);
    assert.equal(await page.locator('.sources-dialog').count(), 0);
    assert.equal(await page.locator('.site').getAttribute('inert'), null);
    assert.equal(
      await page.evaluate(() => document.activeElement?.classList.contains('source-button')),
      true,
      '关闭数据说明后应把焦点还给触发按钮',
    );
  });

  await step('键盘快捷键 / 聚焦全局搜索', async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(350);
    await page.locator('.hero-title').click();
    await page.keyboard.press('/');
    await page.waitForTimeout(350);
    assert.equal(
      await page.evaluate(() => document.activeElement?.classList.contains('hero-search-input')),
      true,
    );
  });

  await step('桌面端运行期间无本站脚本错误', async () => {
    assert.deepEqual(desktopErrors, []);
  });

  /* ------------------------------------------------------------------ */
  /* Mobile                                                              */
  /* ------------------------------------------------------------------ */
  console.log('\nMobile · 390 × 844');
  mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    timezoneId: 'Asia/Hong_Kong',
  });
  const mobileErrors = [];
  const mobile = await mobileContext.newPage();
  attachErrorCollectors(mobile, mobileErrors);
  await mobile.goto(BASE, NAVIGATION_OPTIONS);
  if (PUBLIC_BASE) await waitForApp(mobile);
  await mobile.waitForTimeout(350);

  await step('移动端无横向溢出，顶部导航切换为底部固定栏', async () => {
    assert.equal(
      await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
    );
    assert.equal(await mobile.locator('.mobile-nav').evaluate((element) => getComputedStyle(element).display), 'flex');
    assert.equal(await mobile.locator('.desktop-nav').evaluate((element) => getComputedStyle(element).display), 'none');
    assert.equal(await mobile.locator('.hero-title').count(), 1);
  });

  await step('窄屏播放器：不嵌 iframe，给出 B 站官方预告直达按钮', async () => {
    await mobile.locator('.stage-play-button').evaluate((element) => element.scrollIntoView({ block: 'center' }));
    await mobile.waitForTimeout(300);
    await mobile.locator('.stage-play-button').click();
    await mobile.waitForSelector('.player-dialog');
    assert.equal(await mobile.locator('.player-mobile-stage').count(), 1);
    assert.equal(await mobile.locator('.player-frame iframe').count(), 0);
    assert.equal(
      await mobile.locator('.player-mobile-content a').getAttribute('href'),
      'https://www.bilibili.com/video/BV1nMb16iEbp/',
    );
    assert.equal(await mobile.evaluate(() => document.body.style.overflow), 'hidden');
    await mobile.keyboard.press('Escape');
    await mobile.waitForTimeout(350);
    assert.equal(await mobile.locator('.player-dialog').count(), 0);
    assert.notEqual(await mobile.evaluate(() => document.body.style.overflow), 'hidden');
  });

  await step('移动端放送表：7 列且可横向滚动', async () => {
    await mobile.locator('.mobile-nav button').filter({ hasText: '放送表' }).click();
    await mobile.waitForTimeout(1000);
    assert.equal(await mobile.locator('.day-column').count(), 7);
    assert.equal(
      await mobile.locator('.timetable-scroll').evaluate((element) => element.scrollWidth > element.clientWidth + 100),
      true,
    );
    assert.match(norm(await mobile.locator('.view-switch .is-active').innerText()), /放送表/);
    await mobile.locator('.view-switch button').filter({ hasText: '卡片' }).click();
    await mobile.waitForTimeout(350);
  });

  await step('移动端追番入口与角标联动', async () => {
    await mobile.locator('.anime-card').first().evaluate((element) => element.scrollIntoView({ block: 'center' }));
    await mobile.waitForTimeout(300);
    await mobile.locator('.anime-card .bookmark-button').first().click();
    await mobile.waitForTimeout(300);
    assert.equal(norm(await mobile.locator('.mobile-icon-wrap i').innerText()), '1');
    await mobile.locator('.mobile-nav button').filter({ hasText: '我的追番' }).click();
    await mobile.waitForTimeout(850);
    assert.equal(await mobile.locator('.anime-card').count(), 1);
    assert.deepEqual(await mobile.locator('.card-title').allInnerTexts(), ['药屋少女的呢喃 第3期']);
    assert.equal(await mobile.locator('.library-bar').count(), 1);
    assert.equal(await mobile.locator('.follow-controls').count(), 1);
    await mobile.locator('.follow-status-option').filter({ hasText: '未看完' }).click();
    await mobile.waitForTimeout(280);
    assert.equal(await mobile.locator('.follow-progress-input').count(), 1);
    await mobile.locator('.follow-progress-input').fill('5');
    await mobile.waitForTimeout(280);
    const mobileStored = await mobile.evaluate(() =>
      JSON.parse(localStorage.getItem('fanji:follows:v2') || '{}'),
    );
    assert.equal(mobileStored['2026-10:15346d0a'].status, 'watching');
    assert.equal(mobileStored['2026-10:15346d0a'].progress, 5);
    assert.equal(
      await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
    );
  });

  await step('移动端运行期间无本站脚本错误', async () => {
    assert.deepEqual(mobileErrors, []);
  });
} finally {
  await desktopContext?.close().catch(() => {});
  await mobileContext?.close().catch(() => {});
  await browser.close().catch(() => {});
  previewProcess?.kill();
}

console.log('\n────────────────────────────────────────');
console.log(`通过 ${passed.length} 项，失败 ${failures.length} 项。`);
if (ignoredThirdPartyConsole.length) {
  console.log(`已忽略 ${ignoredThirdPartyConsole.length} 条来自第三方播放器或外部网络的浏览器控制台消息。`);
}
if (failures.length) {
  for (const failure of failures) console.log(`  ✗ ${failure.name}: ${failure.message.split('\n')[0]}`);
  process.exit(1);
}
console.log('✅ 番迹试用品验证通过');
