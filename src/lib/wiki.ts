import type { Anime, WikiSummary } from '../types';
import { moegirlSearchUrl } from './anime';

const API = 'https://zh.moegirl.org.cn/api.php';
const CACHE_KEY = 'fanji:wiki-cache:v1';
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
const memoryCache = new Map<string, WikiSummary>();

interface CacheEntry {
  at: number;
  value: WikiSummary;
}

type CacheMap = Record<string, CacheEntry>;

function readCache(): CacheMap {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CacheMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCache(cache: CacheMap): void {
  try {
    const entries = Object.entries(cache)
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, 80);
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // A prototype should still work when storage is blocked.
  }
}

function getCached(id: string, allowStale = false): WikiSummary | null {
  const fromMemory = memoryCache.get(id);
  if (fromMemory) return fromMemory;
  const entry = readCache()[id];
  if (!entry?.value) return null;
  if (!allowStale && Date.now() - entry.at > SEVEN_DAYS) return null;
  memoryCache.set(id, entry.value);
  return entry.value;
}

function setCached(id: string, value: WikiSummary): void {
  memoryCache.set(id, value);
  const cache = readCache();
  cache[id] = { at: Date.now(), value };
  writeCache(cache);
}

function stripEdition(title: string): string {
  return title
    .replace(/\s+\d+(?:st|nd|rd|th)(?:&\d+(?:st|nd|rd|th))?\s+STAGE.*$/i, '')
    .replace(/\s*[：:]\s*第?\s*[0-9一二三四五六七八九十]+\s*[期季部].*$/u, '')
    .replace(/\s+(?:第\s*[0-9０-９一二三四五六七八九十]+\s*(?:期|季|部|章)|Part\.?\s*\d+|Season\s*\d+).*$/i, '')
    .replace(/\s*\([^)]*(?:第[0-9一二三四五六七八九十]+期|Part)[^)]*\)\s*$/i, '')
    .replace(/\s*続編\s*$/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeCandidates(item: Anime): string[] {
  const candidates: string[] = [];
  const add = (value: string | null | undefined) => {
    if (!value) return;
    const trimmed = value.trim();
    if (trimmed.length >= 2 && !candidates.includes(trimmed)) candidates.push(trimmed);
  };

  for (const title of [item.title, item.titleJp]) {
    if (!title) continue;
    add(title);
    const stripped = stripEdition(title);
    add(stripped);
    if (/^新\s+/.test(stripped)) add(stripped.replace(/^新\s+/, ''));
  }
  return candidates.slice(0, 6);
}

function compactForMatch(value: string): string {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('zh-CN')
    .replace(/[\s的之·・:：!！?？★☆]/g, '');
}

function isRelevant(candidate: string, hit: string): boolean {
  const a = compactForMatch(candidate);
  const b = compactForMatch(hit);
  if (!a || !b) return false;
  if (a === b) return true;
  // Reject generic parent entries. "魔法少女" is not a useful summary for
  // "魔法少女育成计画 restart", and "BanG Dream!" is not the requested series.
  const shorter = Math.min(a.length, b.length);
  const longer = Math.max(a.length, b.length);
  if (shorter / longer < 0.6) return false;
  if (a.startsWith(b) || b.startsWith(a)) return true;
  const prefixLength = Math.min(5, a.length, b.length);
  return prefixLength >= 4 && a.slice(0, prefixLength) === b.slice(0, prefixLength);
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`Moegirl responded with ${response.status}`);
  return (await response.json()) as T;
}

interface QueryResponse {
  query?: {
    pages?: Record<string, { pageid?: number; title?: string; extract?: string; missing?: string }>;
  };
}

async function fetchExact(title: string): Promise<{ title: string; pageId?: number; extract: string } | null> {
  const params = new URLSearchParams({
    action: 'query',
    prop: 'extracts',
    exintro: '1',
    explaintext: '1',
    redirects: '1',
    titles: title,
    format: 'json',
    origin: '*',
  });
  const data = await fetchJson<QueryResponse>(`${API}?${params.toString()}`);
  const pages = Object.values(data.query?.pages || {});
  const page = pages.find((entry) => entry.extract && !entry.missing);
  if (!page?.extract || !page.title) return null;
  return { title: page.title, pageId: page.pageid, extract: page.extract };
}

async function searchTitle(term: string, candidates: string[]): Promise<string | null> {
  const params = new URLSearchParams({
    action: 'opensearch',
    search: term,
    limit: '6',
    namespace: '0',
    format: 'json',
    origin: '*',
  });
  const data = await fetchJson<[string, string[], string[], string[]]>(`${API}?${params.toString()}`);
  const hits = Array.isArray(data[1]) ? data[1] : [];
  return hits.find((hit) => candidates.some((candidate) => isRelevant(candidate, hit))) || null;
}

function clipExtract(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= 280) return clean;
  const head = clean.slice(0, 280);
  const lastSentence = Math.max(head.lastIndexOf('。'), head.lastIndexOf('！'), head.lastIndexOf('？'));
  if (lastSentence >= 120) return head.slice(0, lastSentence + 1);
  return `${head.slice(0, 278)}…`;
}

function foundSummary(title: string, pageId: number | undefined, extract: string, searchUrl: string): WikiSummary {
  return {
    status: 'found',
    title,
    pageId,
    extract: clipExtract(extract),
    url: `https://zh.moegirl.org.cn/${encodeURIComponent(title.replace(/ /g, '_'))}`,
    searchUrl,
  };
}

function withDeadline<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Moegirl lookup timed out')), milliseconds);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function loadWikiSummary(item: Anime): Promise<WikiSummary> {
  const cached = getCached(item.id);
  if (cached) return cached;

  const searchUrl = moegirlSearchUrl(item.title);
  const candidates = makeCandidates(item);

  try {
    const lookup = (async (): Promise<WikiSummary> => {
      // 1) Try likely exact entry titles first. Anonymous Moegirl accounts may read
      //    extracts and use title-prefix opensearch, but not full-text search.
      for (const candidate of candidates) {
        const exact = await fetchExact(candidate);
        if (exact) return foundSummary(exact.title, exact.pageId, exact.extract, searchUrl);
      }

      // 2) Fall back to the permitted title-prefix search, then read the hit.
      const terms = new Set<string>();
      for (const candidate of candidates) {
        terms.add(candidate);
        const firstWord = candidate.split(/\s+/)[0];
        if (firstWord.length >= 2) terms.add(firstWord);
        if (firstWord.length >= 4) terms.add(firstWord.slice(0, 4));
      }
      for (const term of [...terms].slice(0, 7)) {
        const hit = await searchTitle(term, candidates);
        if (!hit) continue;
        const exact = await fetchExact(hit);
        if (exact) return foundSummary(exact.title, exact.pageId, exact.extract, searchUrl);
      }

      return { status: 'missing', title: item.title, url: searchUrl, searchUrl };
    })();

    // The detail panel is usable without the encyclopedia. Keep a hard cap so
    // a slow upstream never leaves the summary skeleton running forever.
    const summary = await withDeadline(lookup, 12000);
    setCached(item.id, summary);
    return summary;
  } catch (error) {
    const stale = getCached(item.id, true);
    if (stale) return stale;
    throw error;
  }
}
