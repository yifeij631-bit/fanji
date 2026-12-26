#!/usr/bin/env node
/**
 * Zero-dependency launcher for the built prototype.
 * Serves ./dist locally and opens the demo in the default browser.
 */
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const HOST = '127.0.0.1';
const PORT = Number(process.env.FANJI_PORT || 4173);
const DEMO_URL = `http://${HOST}:${PORT}/`;
const NO_OPEN = process.argv.includes('--no-open');

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    console.log(`请在浏览器打开：${url}`);
  }
}

async function isExistingDemo() {
  try {
    const response = await fetch(DEMO_URL, { signal: AbortSignal.timeout(1200) });
    const html = await response.text();
    return response.ok && html.includes('番迹 FANJI');
  } catch {
    return false;
  }
}

if (await isExistingDemo()) {
  console.log(`番迹试用品已经在运行：${DEMO_URL}`);
  if (!NO_OPEN) openBrowser(DEMO_URL);
  process.exit(0);
}

const indexPath = path.join(DIST, 'index.html');
if (!existsSync(indexPath)) {
  console.error('还没有构建产物。请先在项目目录运行：npm install && npm run build');
  process.exit(1);
}

const server = createServer((request, response) => {
  try {
    const requestUrl = new URL(request.url || '/', DEMO_URL);
    let relativePath = decodeURIComponent(requestUrl.pathname);
    if (relativePath === '/') relativePath = '/index.html';
    const filePath = path.resolve(DIST, `.${relativePath}`);
    if (filePath !== DIST && !filePath.startsWith(`${DIST}${path.sep}`)) {
      response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Forbidden');
      return;
    }
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Not found');
      return;
    }
    const extension = path.extname(filePath).toLowerCase();
    const isHtml = extension === '.html';
    response.writeHead(200, {
      'Content-Type': MIME[extension] || 'application/octet-stream',
      'Cache-Control': isHtml ? 'no-store' : 'public, max-age=3600',
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    createReadStream(filePath).pipe(response);
  } catch {
    response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Bad request');
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 已被其他程序占用。可以设置 FANJI_PORT 换一个端口。`);
  } else {
    console.error(error);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`番迹试用品已启动：${DEMO_URL}`);
  console.log('请保持这个终端窗口开启；按 Ctrl+C 可以停止本地服务。');
  if (!NO_OPEN) openBrowser(DEMO_URL);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
