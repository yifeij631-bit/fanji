#!/usr/bin/env node
/**
 * Map each Fanji title to a title that GiriGiri's public search recognises.
 *
 * This is metadata-only link fixing for the plain outbound button in the detail
 * drawer. It calls GiriGiri's public catalog search (Vod/get_list) to find a
 * matching title/year/quarter and stores only:
 *   { kind: "exact", query, matchedTitle }  -> use the GiriGiri title as the query
 *   { kind: "broad", query, matchedTitle: null } -> no exact entry; search a shorter keyword
 *   null -> no result at all, so the UI hides the external button
 *
 * No video listings, detail pages, episode paths, play URLs or stream metadata
 * are requested or stored.
 *
 * Usage:
 *   node scripts/map-girigiri.mjs --limit=20 --dry-run
 *   node scripts/map-girigiri.mjs                 # update src/data/catalog.json
 *   node scripts/map-girigiri.mjs --dry-run       # report only
 *   node scripts/map-girigiri.mjs --refresh       # ignore the query cache
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG_PATH = path.join(ROOT, 'src', 'data', 'catalog.json');
const CACHE_PATH = path.join(ROOT, '.tmp', 'girigiri-search-cache.json');
const REPORT_PATH = path.join(ROOT, '.tmp', 'girigiri-mapping-report.json');
const API = 'https://m3u8.girigirilove.com/api.php/Vod/get_list';
const HEADERS = {
  accept: 'application/json',
  origin: 'https://ani.girigirilove.com',
  referer: 'https://ani.girigirilove.com/',
  'user-agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};
const QUARTER_BY_MONTH = { '01': '一月', '04': '四月', '07': '七月', '10': '十月' };
const ARGS = new Set(process.argv.slice(2));
const DRY_RUN = ARGS.has('--dry-run');
const REFRESH = ARGS.has('--refresh');
const LIMIT_ARG = [...ARGS].find((arg) => arg.startsWith('--limit='));
const LIMIT = LIMIT_ARG ? Number(LIMIT_ARG.split('=')[1]) : Infinity;
const CONCURRENCY = 4;

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function stripEdition(title) {
  return title
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(
      /\s*(?:第\s*[0-9０-９一二三四五六七八九十]+\s*(?:期|季|部|章)|Part\.?\s*\d+|Season\s*\d+|\d+(?:st|nd|rd|th)(?:&\d+(?:st|nd|rd|th))?\s*STAGE|续篇|續篇|最终季|最終季).*$/iu,
      '',
    )
    .replace(
      /\s*\([^)]*(?:第\s*[0-9０-９一二三四五六七八九十]+\s*[期季部]|Part\.?\s*\d+)[^)]*\)\s*$/iu,
      '',
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function titleKey(title) {
  return stripEdition(title)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·•・:：\-—–_/\\|,，。.!！?？"'“”‘’()（）[\]【】「」『』《》<>★☆~～]/g, '')
    .replace(/的/g, '')
    .replace(/^新/g, '');
}

function bigramCounts(text) {
  const counts = new Map();
  for (let index = 0; index < text.length - 1; index += 1) {
    const gram = text.slice(index, index + 2);
    counts.set(gram, (counts.get(gram) || 0) + 1);
  }
  return counts;
}

function diceSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const shorter = Math.min(a.length, b.length);
  const longer = Math.max(a.length, b.length);
  if (a.includes(b) || b.includes(a)) {
    return Math.min(0.97, 0.76 + 0.23 * (shorter / longer));
  }
  const left = bigramCounts(a);
  const right = bigramCounts(b);
  let overlap = 0;
  for (const [gram, count] of left) overlap += Math.min(count, right.get(gram) || 0);
  const total = Math.max(1, a.length - 1) + Math.max(1, b.length - 1);
  return (2 * overlap) / total;
}

function titleSimilarity(item, rowName) {
  const ours = [titleKey(item.title)];
  if (item.titleJp) ours.push(titleKey(item.titleJp));
  const theirs = titleKey(rowName);
  return Math.max(...ours.map((key) => diceSimilarity(key, theirs)));
}

function decodeEntities(value) {
  return String(value)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, decimal) => String.fromCodePoint(Number(decimal)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

const NAME_VARIANTS = {
  塚: '冢',
  剛: '刚',
  內: '内',
  榮: '荣',
  齊: '齐',
  廣: '广',
  邊: '边',
  進: '进',
  達: '达',
  島: '岛',
  嶋: '岛',
  聰: '聪',
  宮: '宫',
  澤: '泽',
  濱: '滨',
  戶: '户',
  間: '间',
  亞: '亚',
  兒: '儿',
  優: '优',
  愛: '爱',
  種: '种',
  鄉: '乡',
  龍: '龙',
  豐: '丰',
  壽: '寿',
  貝: '贝',
  條: '条',
  國: '国',
  學: '学',
  會: '会',
  實: '实',
  紀: '纪',
};

function normalizeActor(name) {
  return name
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/[·•・]/g, '')
    .replace(/[塚剛內榮齊廣邊進達島嶋聰宮澤濱戶間亞兒優愛種鄉龍豐壽貝條國學會實紀]/g, (char) => NAME_VARIANTS[char] || char)
    .toLowerCase();
}

function castOverlap(item, row) {
  const ours = new Set(
    (item.cast || [])
      .map((name) => normalizeActor(String(name).split(':').pop() || name))
      .filter(Boolean),
  );
  const theirs = new Set(
    String(row.actors || '')
      .split('/')
      .map((name) => normalizeActor(name))
      .filter(Boolean),
  );
  let overlap = 0;
  for (const name of ours) if (theirs.has(name)) overlap += 1;
  return overlap;
}

function candidateQueries(item) {
  const queries = [];
  const add = (value) => {
    if (!value) return;
    // GiriGiri's search endpoint rejects vod_name longer than 50 characters.
    const clean = value.normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, 50);
    if (clean.length >= 2 && !queries.includes(clean)) queries.push(clean);
  };
  const addVariants = (raw) => {
    const base = stripEdition(raw);
    const noNew = base.replace(/^新[\s·・]+/u, '');
    add(raw);
    add(base);
    add(noNew);
    add(base.replace(/^新[\s·・]+/u, ''));
    for (const value of [base, noNew]) {
      if (!value) continue;
      const cut = value.split(/[:：!！?？]/)[0].trim();
      if (cut !== value) add(cut);
      const firstChunk = value.split(/\s+/)[0];
      if (firstChunk && firstChunk.length >= 3 && firstChunk !== value) add(firstChunk);
      add(value.replace(/[\s:：!！?？·・—–]/g, ''));
    }
  };

  addVariants(item.title);
  if (item.titleJp) addVariants(item.titleJp);
  // Last resorts: shorter prefixes so "转生成哥布林有什么问题吗" can still
  // find GiriGiri's "转生成哥布林有问题吗？" and "JOJO奇妙冒险 飙马野郎"
  // can find "JOJO的奇妙冒险 飙马野郎".
  const compact = stripEdition(item.title)
    .replace(/^新[\s·・]+/u, '')
    .replace(/[\s:：!！?？·・—–]/g, '');
  for (const length of [10, 7, 5, 4]) {
    if (compact.length > length) add(compact.slice(0, length));
  }
  return queries.slice(0, 12);
}

function readCache() {
  return readFile(CACHE_PATH, 'utf8')
    .then((text) => JSON.parse(text))
    .catch(() => ({}));
}

const cache = REFRESH ? {} : await readCache();

async function fetchSearch(query) {
  const params = new URLSearchParams({ offset: '0', limit: '40', vod_name: query, user_id: '' });
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(`${API}?${params}`, {
        headers: HEADERS,
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      if (payload.code !== 1 || !payload.info) throw new Error(payload.msg || 'unexpected payload');
      return (payload.info.rows || []).map((row) => ({
        id: row.vod_id,
        name: row.vod_name || '',
        year: String(row.vod_year || ''),
        area: row.vod_area || '',
        remarks: row.vod_remarks || '',
        actors: row.vod_actor || '',
      }));
    } catch (error) {
      if (attempt === 3) throw error;
      await sleep(350 * attempt);
    }
  }
  return [];
}

const pendingSearches = new Map();
async function search(query) {
  if (Object.hasOwn(cache, query)) return cache[query];
  if (pendingSearches.has(query)) return pendingSearches.get(query);
  const pending = (async () => {
    const rows = await fetchSearch(query);
    cache[query] = rows;
    await sleep(140);
    return rows;
  })();
  pendingSearches.set(query, pending);
  try {
    return await pending;
  } finally {
    pendingSearches.delete(query);
  }
}

function scoreRow(item, row) {
  const similarity = titleSimilarity(item, row.name);
  const overlap = castOverlap(item, row);
  const sameYear = String(row.year) === item.year;
  const expectedArea = QUARTER_BY_MONTH[item.season.slice(5, 7)] || '';
  const sameQuarter = row.area === expectedArea;

  let score = 0;
  if (similarity >= 0.999) score += 7;
  else if (similarity >= 0.9) score += 6;
  else if (similarity >= 0.78) score += 4.8;
  else if (similarity >= 0.6) score += 3;
  else if (similarity >= 0.42) score += 1.2;
  if (sameYear) score += 3;
  if (sameQuarter) score += 1.7;
  else if (sameYear) score += 0.25;
  if (overlap > 0) score += Math.min(4.5, overlap * 1.05);
  if (overlap >= 2) score += 0.8;
  if (overlap >= 3 && sameYear) score += 1.2;

  // Exact mapping requires the same year and at least one strong identity
  // signal. Quarter mismatch is tolerated for continuous/web releases (JOJO),
  // but a different year is treated as a different season and becomes broad.
  const eligible =
    sameYear &&
    (similarity >= 0.9 ||
      overlap >= 3 ||
      (overlap >= 1 && similarity >= 0.5) ||
      (sameQuarter && similarity >= 0.68) ||
      (sameQuarter && overlap >= 2));

  return { ...row, similarity, overlap, sameYear, sameQuarter, score, eligible };
}

function isBroadRelevant(row, query) {
  if (row.overlap >= 2) return true;
  if (row.sameYear && row.sameQuarter && row.similarity >= 0.35) return true;
  if (row.similarity >= 0.86 && query.length >= 4) return true;
  return false;
}

async function mapItem(item) {
  const queries = candidateQueries(item);
  let best = null;
  let broadBest = null;

  for (const query of queries) {
    const rows = await search(query);
    if (!rows.length) continue;
    const scored = rows.map((row) => scoreRow(item, row)).sort((a, b) => b.score - a.score);
    for (const row of scored) {
      if (row.eligible && (!best || row.score > best.row.score)) best = { query, row };
      if (isBroadRelevant(row, query) && (!broadBest || row.score > broadBest.row.score)) {
        broadBest = { query, row };
      }
    }
    // A very strong match needs no weaker prefix queries.
    if (best && best.row.score >= 15.5) break;
  }

  if (best) {
    // GiriGiri rejects search terms longer than 50 characters. A few official
    // titles exceed that limit, so keep the shorter, already-tested query.
    if (best.row.name.length > 50) {
      return {
        mapping: { kind: 'broad', query: best.query, matchedTitle: null },
        report: {
          kind: 'broad',
          query: best.query,
          reason: 'matched-title-exceeds-search-limit',
          top: {
            name: decodeEntities(best.row.name),
            year: best.row.year,
            area: best.row.area,
            score: Number(best.row.score.toFixed(2)),
            similarity: Number(best.row.similarity.toFixed(2)),
            overlap: best.row.overlap,
          },
        },
      };
    }
    const displayTitle = decodeEntities(best.row.name);
    return {
      mapping: { kind: 'exact', query: best.row.name, matchedTitle: displayTitle },
      report: {
        kind: 'exact',
        query: best.query,
        matchedTitle: displayTitle,
        rawMatchedTitle: best.row.name,
        score: Number(best.row.score.toFixed(2)),
        similarity: Number(best.row.similarity.toFixed(2)),
        overlap: best.row.overlap,
        sameYear: best.row.sameYear,
        sameQuarter: best.row.sameQuarter,
        candidatesTried: queries.indexOf(best.query) + 1,
      },
    };
  }

  if (broadBest) {
    return {
      mapping: { kind: 'broad', query: broadBest.query, matchedTitle: null },
      report: {
        kind: 'broad',
        query: broadBest.query,
        top: {
          name: decodeEntities(broadBest.row.name),
          year: broadBest.row.year,
          area: broadBest.row.area,
          score: Number(broadBest.row.score.toFixed(2)),
          similarity: Number(broadBest.row.similarity.toFixed(2)),
          overlap: broadBest.row.overlap,
        },
      },
    };
  }

  return {
    mapping: null,
    report: { kind: 'none', queriesTried: queries },
  };
}

async function main() {
  const doc = JSON.parse(await readFile(CATALOG_PATH, 'utf8'));
  const items = Number.isFinite(LIMIT) ? doc.items.slice(0, LIMIT) : doc.items;
  const report = {};
  let cursor = 0;
  let completed = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      const item = items[index];
      try {
        const result = await mapItem(item);
        item.girigiri = result.mapping;
        report[item.id] = { title: item.title, season: item.season, ...result.report };
      } catch (error) {
        item.girigiri = null;
        report[item.id] = {
          title: item.title,
          season: item.season,
          kind: 'error',
          error: error.message,
        };
      }
      completed += 1;
      if (completed % 20 === 0 || completed === items.length) {
        const counts = Object.values(report).reduce((acc, entry) => {
          acc[entry.kind] = (acc[entry.kind] || 0) + 1;
          return acc;
        }, {});
        console.log(`  ${completed}/${items.length}`, counts);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker));

  // Re-query every chosen title once. This is the same request the external
  // search page performs, and catches cases where the API's result title does
  // not round-trip through its own search box.
  const mappedItems = items.filter((item) => item.girigiri);
  console.log(`Verifying ${mappedItems.length} chosen search queries…`);
  let verifyCursor = 0;
  async function verifyWorker() {
    while (verifyCursor < mappedItems.length) {
      const item = mappedItems[verifyCursor];
      verifyCursor += 1;
      const mapping = item.girigiri;
      try {
        const rows = await search(mapping.query);
        const verified =
          mapping.kind === 'exact'
            ? rows.some((row) => decodeEntities(row.name) === mapping.matchedTitle)
            : rows.length > 0;
        report[item.id].queryVerified = verified;
        report[item.id].resultCount = rows.length;
        if (!verified) {
          item.girigiri = null;
          report[item.id].kind = 'unverified';
        }
      } catch (error) {
        item.girigiri = null;
        report[item.id].kind = 'error';
        report[item.id].error = `query verification: ${error.message}`;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, mappedItems.length) }, verifyWorker));

  const counts = Object.values(report).reduce((acc, entry) => {
    acc[entry.kind] = (acc[entry.kind] || 0) + 1;
    return acc;
  }, {});

  await mkdir(path.dirname(CACHE_PATH), { recursive: true });
  await writeFile(CACHE_PATH, JSON.stringify(cache), 'utf8');
  await writeFile(REPORT_PATH, JSON.stringify(report, null, 2), 'utf8');

  if (!DRY_RUN) {
    await writeFile(CATALOG_PATH, `${JSON.stringify(doc, null, 1)}\n`, 'utf8');
  }
  console.log(`\nGiriGiri mapping: ${JSON.stringify(counts)}`);
  console.log(`Report: ${REPORT_PATH}`);
  if (DRY_RUN) console.log('Dry run: catalog was not modified.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
