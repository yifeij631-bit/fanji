#!/usr/bin/env node
/** Export the current catalog's GiriGiri link decisions to docs/girigiri-mapping.csv. */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(await readFile(path.join(ROOT, 'src', 'data', 'catalog.json'), 'utf8'));
const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const lines = ['id,title,season,kind,query,matchedTitle'];
const counts = { exact: 0, broad: 0, none: 0 };
for (const item of catalog.items) {
  const giri = item.girigiri;
  const kind = giri?.kind || 'none';
  counts[kind] = (counts[kind] || 0) + 1;
  lines.push([item.id, item.title, item.season, kind, giri?.query || '', giri?.matchedTitle || ''].map(escape).join(','));
}
await writeFile(path.join(ROOT, 'docs', 'girigiri-mapping.csv'), `\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');
console.log(`Wrote docs/girigiri-mapping.csv — ${catalog.items.length} rows; ${JSON.stringify(counts)}`);
