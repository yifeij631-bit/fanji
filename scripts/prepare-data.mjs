#!/usr/bin/env node
/**
 * Build the Fanji catalog from a local snapshot of the public yuc-wiki-data project.
 *
 * Source: https://github.com/ACGMN-I-Project/yuc-wiki-data
 * Upstream: https://yuc.wiki/ (長門有C), CC BY-NC-SA 4.0
 *
 * Usage:
 *   node scripts/prepare-data.mjs             # build JSON + fetch any missing covers
 *   node scripts/prepare-data.mjs --no-images # skip cover downloads
 */
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ROOT, 'scripts', 'source');
const COVERS = path.join(ROOT, 'public', 'covers');
const TEMP = path.join(ROOT, '.tmp', 'cover-downloads');
const BUNDLED_FFMPEG = path.join(ROOT, '..', 'tools', 'ffmpeg', 'bin', 'ffmpeg.exe');
const FFMPEG = process.env.FFMPEG_PATH || (existsSync(BUNDLED_FFMPEG) ? BUNDLED_FFMPEG : 'ffmpeg');
const SKIP_IMAGES = process.argv.includes('--no-images');

function hongKongQuarter(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const quarterMonth = month <= 3 ? '01' : month <= 6 ? '04' : month <= 9 ? '07' : '10';
  return `${year}-${quarterMonth}`;
}

let CURRENT_SEASON = hongKongQuarter();
const QUARTER_CN = { '01': '冬', '04': '春', '07': '夏', '10': '秋' };

function seasonInfo(key) {
  const [year, month] = key.split('-');
  const startMonth = Number(month);
  const quarter = QUARTER_CN[month] || '';
  return {
    key,
    label: `${year} ${quarter}`,
    short: `${year.slice(2)} ${quarter}`,
    state: key > CURRENT_SEASON ? '新番预报' : key === CURRENT_SEASON ? '放送中' : '已完结',
    range: `${startMonth} 月 — ${startMonth + 2} 月`,
  };
}

const FEATURED_TITLES = [
  '药屋少女的呢喃 第3期',
  '赛博朋克 边缘行者2',
  '青春之箱 第2期',
  'JOJO奇妙冒险 飙马野郎 2nd&3rd STAGE',
  '新 乱马1/2 第3期',
];

// One 2020 cover's upstream host (postimg.cc) can be unreachable. Keep an
// equivalent cover from AniList so `data:build` can rebuild from zero.
const COVER_FALLBACKS = {
  '2020-01:69dcef66': 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx110270-4NVRRcffK70k.jpg',
};

const WEEKDAY_CHARS = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7, 天: 7 };

const ORIGIN_LABELS = {
  original: '原创',
  manga: '漫画改编',
  novel: '小说改编',
  game: '游戏改编',
  other: '其他改编',
};

// Canonical type vocabulary mirrors the public GiriGiri browse page
// (喜剧 / 爱情 / 恐怖 / 动作 / 科幻 / 剧情 / 战争 / 奇幻 / 冒险 / 悬疑 /
// 校园 / 后宫 / 热血 / 运动 / 职场 / 百合 / 乙女 / 机甲 / 日常 /
// 魔法少女 / 异世界 / 爱抖露 / 音乐 / 萌). yuc.wiki tags are more granular,
// so map their aliases into this shared filter vocabulary.
const GENRE_ORDER = [
  '喜剧',
  '爱情',
  '恐怖',
  '动作',
  '科幻',
  '剧情',
  '战争',
  '奇幻',
  '冒险',
  '悬疑',
  '校园',
  '后宫',
  '热血',
  '运动',
  '职场',
  '百合',
  '乙女',
  '机甲',
  '日常',
  '魔法少女',
  '异世界',
  '爱抖露',
  '音乐',
  '萌',
];

const GENRE_ALIASES = {
  喜剧: ['喜剧', '搞笑', '沙雕', '无厘头', '日常喜剧'],
  爱情: ['恋爱', '恋爱喜剧', '甜水'],
  恐怖: ['恐怖', '惊悚', '灵异'],
  动作: ['动作', '战斗', '格斗', '异能战斗', '决斗'],
  科幻: ['科幻', '奇科幻', '赛博朋克', '太空冒险', '末日', '蒸汽朋克', '多重宇宙'],
  剧情: ['剧情', '成长', '群像', '历史', '社会', '传记', '家庭', '青春'],
  战争: ['战争', '军事'],
  奇幻: ['奇幻', '魔法', '神魔', '妖魔', '和风奇幻', '架空中华风', '中华风'],
  冒险: ['冒险', '公路', '旅行', '求生', '开拓'],
  悬疑: ['悬疑', '推理', '轻推理', '侦探', '欺诈', '死亡回溯', '轮回'],
  校园: ['校园', '社团', '男校'],
  后宫: ['后宫', '逆后宫'],
  热血: ['热血', '竞技'],
  运动: ['运动', '足球', '棒球', '网球', '篮球', '排球'],
  职场: ['职场', '金融', '投资', '经营', '社畜'],
  百合: ['百合', '贴贴'],
  乙女: ['乙女', '少女漫'],
  机甲: ['机甲', '机战', '合体', '机器人'],
  日常: ['日常', '治愈', '温馨', '奇妙日常'],
  魔法少女: ['魔法少女', '变身'],
  异世界: ['异世界', '穿越', '转生', '转世', '魔物转生'],
  爱抖露: ['偶像', '爱抖露', '女团', '男团', '虚拟偶像'],
  音乐: ['音乐', '乐队', '舞蹈'],
  萌: ['萌', '兽耳', '拟人', '养女儿', '带娃'],
};

const GENRE_LOOKUP = new Map(
  Object.entries(GENRE_ALIASES).flatMap(([genre, aliases]) => aliases.map((alias) => [alias, genre])),
);

function cleanTags(tags = []) {
  return [...new Set(tags.flatMap((tag) => tag.split(/\s+/)).map((tag) => tag.trim()).filter(Boolean))];
}

function normalizeGenres(tags) {
  const genres = new Set(tags.map((tag) => GENRE_LOOKUP.get(tag)).filter(Boolean));
  return GENRE_ORDER.filter((genre) => genres.has(genre));
}

function derivePremiereDate(air = {}, seasonKey) {
  if (air.start && /^\d{4}-\d{2}-\d{2}$/.test(air.start)) return air.start;
  const match = String(air.raw || '').match(/(\d{1,2})\/(\d{1,2})/);
  if (!match) return null;
  const seasonYear = Number(seasonKey.slice(0, 4));
  const seasonMonth = Number(seasonKey.slice(5, 7));
  const month = Number(match[1]);
  const day = Number(match[2]);
  let year = seasonYear;
  if (month - seasonMonth > 6) year -= 1;
  else if (seasonMonth - month > 6) year += 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getWeekday(air = {}) {
  if (Number.isInteger(air.weekday) && air.weekday >= 1 && air.weekday <= 7) return air.weekday;
  const match = String(air.raw || '').match(/周([一二三四五六日天])/);
  return match ? WEEKDAY_CHARS[match[1]] : null;
}

function normalizeAir(air = {}) {
  return {
    weekday: getWeekday(air),
    time: air.time || null,
    start: air.start || null,
    raw: air.raw || null,
    web: Boolean(air.web),
    note: air.note || null,
  };
}

function getBvid(url = '') {
  const match = url.match(/BV[0-9A-Za-z]+/);
  return match ? match[0] : null;
}

function parsePreview(url = '') {
  const bvid = getBvid(url);
  if (bvid) return { provider: 'bilibili', bvid, aid: null, youtubeId: null };
  const av = url.match(/\/av(\d+)/i);
  if (av) return { provider: 'bilibili', bvid: null, aid: av[1], youtubeId: null };
  const youtube = url.match(/(?:youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/)([\w-]{6,})/i);
  if (youtube) return { provider: 'youtube', bvid: null, aid: null, youtubeId: youtube[1] };
  return null;
}

function normalizeStreams(streams = []) {
  const seen = new Set();
  const out = [];
  for (const stream of streams) {
    if (!stream?.url) continue;
    const key = `${stream.platform}|${stream.url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      platform: stream.platform || 'other',
      url: stream.url,
      area: stream.area || null,
    });
  }
  return out;
}

function coverFileName(id) {
  return `${id.replace(':', '-')}.webp`;
}

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function fetchBuffer(url, attempt = 1) {
  try {
    const referer = attempt === 1 ? 'https://www.bilibili.com/' : attempt === 2 ? new URL(url).origin + '/' : undefined;
    const response = await fetch(url, {
      headers: {
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        ...(referer ? { referer } : {}),
        accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(35000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const type = response.headers.get('content-type') || '';
    if (!type.startsWith('image/')) throw new Error(`unexpected content-type ${type}`);
    return Buffer.from(await response.arrayBuffer());
  } catch (error) {
    if (attempt >= 4) throw error;
    await new Promise((resolve) => setTimeout(resolve, 500 * attempt * attempt));
    return fetchBuffer(url, attempt + 1);
  }
}

async function downloadCover(item) {
  const name = coverFileName(item.id);
  const output = path.join(COVERS, name);
  if (await exists(output)) return name;
  if (!item.cover) return null;

  await mkdir(TEMP, { recursive: true });
  const tempInput = path.join(TEMP, `${item.id.replace(':', '-')}.jpg`);
  try {
    let buffer;
    try {
      buffer = await fetchBuffer(item.cover);
    } catch (primaryError) {
      const fallback = COVER_FALLBACKS[item.id];
      if (!fallback) throw primaryError;
      buffer = await fetchBuffer(fallback);
    }
    await writeFile(tempInput, buffer);
    await execFileAsync(FFMPEG, [
      '-y',
      '-loglevel',
      'error',
      '-i',
      tempInput,
      '-vf',
      'scale=480:600:force_original_aspect_ratio=increase,crop=480:600',
      '-c:v',
      'libwebp',
      '-quality',
      '80',
      '-compression_level',
      '5',
      output,
    ]);
    await rm(tempInput, { force: true });
    return name;
  } catch (error) {
    console.warn(`  cover failed: ${item.title} — ${error.message}`);
    await rm(tempInput, { force: true });
    return null;
  }
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

async function main() {
  await mkdir(COVERS, { recursive: true });
  await mkdir(path.join(ROOT, 'src', 'data'), { recursive: true });

  const index = await readJson(path.join(SOURCE, 'yuc-index.json'));
  const allItems = [];
  const seasonMeta = [];

  // Use every quarter published by yuc-wiki-data (2019-10 … 2027-01 at the
  // time of this snapshot), newest first. The current season is processed
  // first so it stays at the front of the default "all" ordering.
  const dateKeys = index.endpoints.seasons.map((season) => season.season).sort().reverse();
  if (!dateKeys.includes(CURRENT_SEASON)) {
    CURRENT_SEASON =
      dateKeys.find((key) => key < CURRENT_SEASON) || dateKeys[dateKeys.length - 1];
  }
  const orderedKeys = [
    CURRENT_SEASON,
    ...dateKeys.filter((key) => key > CURRENT_SEASON),
    ...dateKeys.filter((key) => key < CURRENT_SEASON),
  ];
  const sourceByKey = new Map();
  await mapLimit(orderedKeys, 6, async (key) => {
    const source = await readJson(path.join(SOURCE, `seasons-${key}.json`));
    sourceByKey.set(key, source);
  });

  for (const key of dateKeys) {
    const source = sourceByKey.get(key);
    seasonMeta.push({
      ...seasonInfo(key),
      sourceUrl: source.source_url || `https://yuc.wiki/${key.replace('-', '')}/`,
      sourceUpdatedAt: source.updated_at || null,
    });
  }
  for (const key of orderedKeys) {
    for (const raw of sourceByKey.get(key).items) {
      allItems.push({ ...raw, season: key });
    }
  }

  console.log(`Building ${allItems.length} titles across ${orderedKeys.length} seasons (${dateKeys.at(-1)} → ${dateKeys[0]})…`);

  let coverOk = 0;
  let coverDone = 0;
  await mapLimit(allItems, 6, async (item) => {
    if (SKIP_IMAGES) {
      item.localCover = (await exists(path.join(COVERS, coverFileName(item.id)))) ? coverFileName(item.id) : null;
    } else {
      item.localCover = await downloadCover(item);
    }
    if (item.localCover) coverOk += 1;
    coverDone += 1;
    if (coverDone % 100 === 0 || coverDone === allItems.length) {
      console.log(`  covers ${coverDone}/${allItems.length} (${coverOk} ready)`);
    }
  });
  console.log(`Covers ready: ${coverOk}/${allItems.length}`);

  const usedFeatured = new Set();
  const mappedItems = allItems.map((item) => {
    const isFeatured = item.season === '2026-10' && FEATURED_TITLES.includes(item.title) && !usedFeatured.has(item.title);
    if (isFeatured) usedFeatured.add(item.title);
    const pvLink = (item.links || []).find((link) => link.kind === 'pv' && parsePreview(link.url));
    const pvInfo = pvLink ? parsePreview(pvLink.url) : null;
    const officialLink = (item.links || []).find((link) => link.kind === 'official' && /^https?:\/\//.test(link.url));
    const tags = cleanTags(item.tags || []);
    const briefLabel = item.brief_label || null;
    let format = 'tv';
    let formatLabel = 'TV 番';
    if (briefLabel === '泡面番' || item.episodes === '泡面') {
      format = 'short';
      formatLabel = '泡面番';
    } else if (item.brief || briefLabel) {
      format = 'other';
      formatLabel = briefLabel || '其他形态';
    }
    return {
      id: item.id,
      season: item.season,
      year: item.season.slice(0, 4),
      title: item.title,
      titleJp: item.title_jp || null,
      cover: item.localCover ? `covers/${item.localCover}` : null,
      origin: item.origin || 'other',
      originLabel: ORIGIN_LABELS[item.origin] || '其他改编',
      originNote: item.origin_note || null,
      tags,
      genres: normalizeGenres(tags),
      format,
      formatLabel,
      briefLabel,
      premiereDate: derivePremiereDate(item.air || {}, item.season),
      status:
        item.status ||
        (item.season === CURRENT_SEASON ? 'airing' : item.season > CURRENT_SEASON ? 'upcoming' : 'finished'),
      episodes: item.episodes || null,
      continuing: Boolean(item.continuing),
      brief: Boolean(item.brief),
      air: normalizeAir(item.air),
      staff: item.staff || {},
      cast: item.cast || [],
      streams: normalizeStreams(item.streams || []),
      pv: pvLink && pvInfo ? { ...pvInfo, url: pvLink.url, label: pvLink.label || 'PV' } : null,
      officialUrl: officialLink?.url || null,
      // Filled by scripts/map-girigiri.mjs after the catalog is rebuilt.
      girigiri: null,
      featured: isFeatured,
      featuredRank: isFeatured ? FEATURED_TITLES.indexOf(item.title) : null,
    };
  });

  // Season pages repeat ongoing shows in later quarters with `continuing: true`.
  // Keep the first complete entry for a title and drop those carry-over copies.
  // If every copy is a carry-over (the show started before the archive), keep
  // the earliest season in this dataset to avoid duplicate cards and counts.
  const titleGroups = new Map();
  for (const item of mappedItems) {
    const key = item.title.trim();
    if (!titleGroups.has(key)) titleGroups.set(key, []);
    titleGroups.get(key).push(item);
  }
  const dropIds = new Set();
  for (const group of titleGroups.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort((a, b) => a.season.localeCompare(b.season));
    const anchor = sorted.find((item) => !item.continuing);
    if (anchor) {
      for (const item of sorted) {
        if (item.continuing) dropIds.add(item.id);
      }
    } else {
      for (const item of sorted.slice(1)) dropIds.add(item.id);
    }
  }
  const items = mappedItems.filter((item) => !dropIds.has(item.id));
  console.log(`Deduplicated ${dropIds.size} continuing entries → ${items.length} unique titles.`);
  const usedCovers = new Set(
    items.map((item) => (item.cover ? path.basename(item.cover) : null)).filter(Boolean),
  );
  let removedCovers = 0;
  for (const file of await readdir(COVERS)) {
    if (file.endsWith('.webp') && !usedCovers.has(file)) {
      await rm(path.join(COVERS, file), { force: true });
      removedCovers += 1;
    }
  }
  if (removedCovers) console.log(`Removed ${removedCovers} stale cover files for dropped continuing entries.`);

  // Keep a deliberate editorial order for the opening carousel.
  items.sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    if (a.featured && b.featured) return (a.featuredRank ?? 0) - (b.featuredRank ?? 0);
    return 0;
  });

  const doc = {
    meta: {
      version: 1,
      // Keep the JSON deterministic across scheduled runs; sourceBuiltAt
      // already records when the upstream snapshot was produced.
      generatedAt: index.built_at || new Date().toISOString(),
      sourceBuiltAt: index.built_at || null,
      title: '番迹 · 试用品片库',
      seasons: seasonMeta,
      source: {
        name: 'yuc.wiki · 長門番堂',
        project: 'ACGMN-I-Project/yuc-wiki-data',
        projectUrl: 'https://github.com/ACGMN-I-Project/yuc-wiki-data',
        sourceUrl: 'https://yuc.wiki/',
        author: '長門有C',
        license: 'CC BY-NC-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
      },
    },
    seasons: seasonMeta,
    items,
  };

  await writeFile(path.join(ROOT, 'src', 'data', 'catalog.json'), JSON.stringify(doc, null, 1) + '\n', 'utf8');
  console.log(`Wrote src/data/catalog.json — ${items.length} items, ${(JSON.stringify(doc).length / 1024).toFixed(0)} KB`);
  console.log(`Featured: ${items.filter((item) => item.featured).map((item) => item.title).join(' / ')}`);
  console.log(
    `PV coverage: ${items.filter((item) => item.pv).length}/${items.length}; official platform coverage: ${
      items.filter((item) => item.streams.length).length
    }/${items.length}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
