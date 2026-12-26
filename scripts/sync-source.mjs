#!/usr/bin/env node
/**
 * Refresh the local yuc-wiki-data snapshot from the upstream public archive.
 *
 * The scheduled GitHub Actions workflow runs this first. It only replaces
 * scripts/source files; `prepare-data.mjs` rebuilds the catalog afterwards.
 *
 * Usage: node scripts/sync-source.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ROOT, 'scripts', 'source');
const MIRRORS = [
  'https://raw.githubusercontent.com/ACGMN-I-Project/yuc-wiki-data/main/data',
  'https://cdn.jsdelivr.net/gh/ACGMN-I-Project/yuc-wiki-data@main/data',
  'https://raw.github.gumi.dev/ACGMN-I-Project/yuc-wiki-data/main/data',
];
const SEASON_KEY = /^\d{4}-(?:01|04|07|10)$/;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchTextFromMirrors(relative) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    for (const base of MIRRORS) {
      try {
        const response = await fetch(`${base}/${relative}`, {
          headers: { 'user-agent': 'fanji-data-sync', accept: 'application/json' },
          signal: AbortSignal.timeout(45000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const text = await response.text();
        if (text.length > 30 * 1024 * 1024) throw new Error('response unexpectedly large');
        return text;
      } catch (error) {
        lastError = error;
      }
    }
    if (attempt < 3) await sleep(500 * attempt * attempt);
  }
  throw new Error(`Could not fetch ${relative}: ${lastError?.message || 'unknown error'}`);
}

async function readLocal(file) {
  try {
    return JSON.parse(await readFile(path.join(SOURCE, file), 'utf8'));
  } catch {
    return null;
  }
}

function sameData(a, b) {
  return a !== null && JSON.stringify(a) === JSON.stringify(b);
}

async function main() {
  await mkdir(SOURCE, { recursive: true });
  const indexText = await fetchTextFromMirrors('index.json');
  const index = JSON.parse(indexText);
  if (!index || !index.endpoints || !Array.isArray(index.endpoints.seasons)) {
    throw new Error('Upstream index is missing endpoints.seasons');
  }
  const seasons = index.endpoints.seasons;
  const keys = seasons.map((season) => season?.season);
  if (!keys.length || keys.some((key) => !SEASON_KEY.test(key)) || new Set(keys).size !== keys.length) {
    throw new Error('Upstream index contains invalid or duplicate season keys');
  }

  const changes = [];
  const localIndex = await readLocal('yuc-index.json');
  if (!sameData(localIndex, index)) {
    await writeFile(path.join(SOURCE, 'yuc-index.json'), `${JSON.stringify(index, null, 2)}\n`, 'utf8');
    changes.push('yuc-index.json');
  }

  for (const season of seasons) {
    const key = season.season;
    const relative = typeof season.path === 'string' && /^seasons\/[\d-]+\.json$/.test(season.path)
      ? season.path
      : `seasons/${key}.json`;
    const text = await fetchTextFromMirrors(relative);
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error(`Invalid JSON for ${key}`);
    }
    if (!Array.isArray(payload.items)) throw new Error(`Missing items array for ${key}`);
    if (payload.season && payload.season !== key) {
      throw new Error(`Season mismatch: index says ${key}, file says ${payload.season}`);
    }
    const file = `seasons-${key}.json`;
    const local = await readLocal(file);
    if (sameData(local, payload)) continue;
    await writeFile(path.join(SOURCE, file), `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    changes.push(file);
  }

  console.log(`Upstream archive built_at: ${index.built_at || 'unknown'}; seasons: ${seasons.length}`);
  if (changes.length) {
    console.log(`Updated ${changes.length} source file(s):`);
    for (const file of changes) console.log(`  ${file}`);
  } else {
    console.log('Source snapshot is already up to date.');
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
