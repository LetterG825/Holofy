#!/usr/bin/env node
/**
 * Zero-dependency local HTTP server for Holofy pre-built Release packages (Windows & macOS).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(process.argv[2] || path.resolve(__dirname, '..', 'dist'));
const host = '127.0.0.1';
const startPort = Number(process.env.PORT) || 5173;
const maxPort = startPort + 50;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

if (!fs.existsSync(path.join(rootDir, 'index.html'))) {
  console.error(`[错误] 未找到构建产物：${path.join(rootDir, 'index.html')}`);
  process.exit(1);
}

function openBrowser(url) {
  if (process.env.HOLOFY_NO_OPEN === '1') return;
  try {
    if (process.platform === 'darwin') {
      execFile('open', [url], () => {});
    } else if (process.platform === 'win32') {
      execFile('cmd', ['/c', 'start', '', url], () => {});
    } else {
      execFile('xdg-open', [url], () => {});
    }
  } catch {
    // Ignore auto-open failure; user can open printed URL manually.
  }
}

function createServer() {
  return http.createServer((req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', `http://${host}`);
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath === '/' || relPath === '') relPath = '/index.html';

      const targetPath = path.resolve(rootDir, '.' + relPath);
      if (targetPath !== rootDir && !targetPath.startsWith(rootDir + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }

      let filePath = targetPath;
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': mime,
        'Cache-Control': 'no-cache'
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      const stream = fs.createReadStream(filePath);
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(500);
        res.end();
      });
      stream.pipe(res);
    } catch {
      if (!res.headersSent) res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
    }
  });
}

function listenOnPort(port) {
  const server = createServer();
  server.once('error', (err) => {
    if (err?.code === 'EADDRINUSE' && port < maxPort) {
      listenOnPort(port + 1);
      return;
    }
    console.error(`[错误] 无法启动本地服务：${err?.message || err}`);
    process.exit(1);
  });
  server.listen(port, host, () => {
    const url = `http://${host}:${port}/`;
    console.log(`  服务已就绪: ${url}`);
    console.log('  正在自动打开默认浏览器（关闭本窗口即可停止服务）...');
    console.log('');
    openBrowser(url);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 500).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

listenOnPort(startPort);
