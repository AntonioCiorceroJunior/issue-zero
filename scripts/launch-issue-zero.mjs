import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const INDEX_FILE = path.join(DIST_DIR, 'index.html');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

const BROWSER_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

function ensureBuild() {
  if (fs.existsSync(INDEX_FILE)) return;
  console.log('dist/index.html not found. Running "npm run build"...');
  const result = spawnSync('npm', ['run', 'build'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) {
    throw new Error(`Build failed with exit code ${result.status ?? 'unknown'}`);
  }
}

function resolveStaticPath(urlPath) {
  let pathname;
  try {
    pathname = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  } catch {
    return null;
  }
  if (pathname === '/') pathname = '/index.html';
  const relativePath = pathname.replace(/^[/\\]+/, '');
  const resolved = path.resolve(DIST_DIR, relativePath);
  const distPrefix = DIST_DIR.endsWith(path.sep) ? DIST_DIR : DIST_DIR + path.sep;
  if (resolved !== DIST_DIR && !resolved.startsWith(distPrefix)) {
    return 'FORBIDDEN';
  }
  return resolved;
}

function createStaticServer() {
  return http.createServer((req, res) => {
    const method = req.method ?? 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const filePath = resolveStaticPath(req.url ?? '/');
    if (filePath === null) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }
    if (filePath === 'FORBIDDEN') {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    fs.stat(filePath, (statErr, stats) => {
      if (statErr || !stats.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stats.size,
        'Cache-Control': 'no-store',
      });

      if (method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream(filePath);
      stream.on('error', () => {
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        }
        res.end('Internal Server Error');
      });
      stream.pipe(res);
    });
  });
}

function closeServer(server) {
  return new Promise((resolve) => {
    server.close(() => resolve());
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
  });
}

async function runSelfTest(baseUrl) {
  const targets = ['/', '/assets/sfx/weapon_m4a4.ogg'];
  for (const target of targets) {
    const res = await fetch(`${baseUrl}${target}`);
    console.log(`SELF-TEST ${target} -> HTTP ${res.status} (${res.headers.get('content-type') ?? 'unknown'})`);
    if (res.status !== 200) {
      throw new Error(`Expected HTTP 200 for ${target}, got ${res.status}`);
    }
    await res.arrayBuffer();
  }
}

function findBrowserExecutable() {
  return BROWSER_CANDIDATES.find((candidate) => fs.existsSync(candidate)) ?? null;
}

async function main() {
  const selfTest = process.argv.includes('--self-test');
  ensureBuild();

  const server = createStaticServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve();
    });
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    await closeServer(server);
    throw new Error('Failed to bind local HTTP server.');
  }

  const baseUrl = `http://127.0.0.1:${address.port}`;
  console.log(`Issue Zero serving at ${baseUrl}`);

  const shutdown = async (exitCode = 0) => {
    await closeServer(server);
    process.exit(exitCode);
  };

  process.once('SIGINT', () => void shutdown(0));
  process.once('SIGTERM', () => void shutdown(0));

  if (selfTest) {
    try {
      await runSelfTest(baseUrl);
      console.log('SELF-TEST PASSED');
      await shutdown(0);
    } catch (err) {
      console.error('SELF-TEST FAILED:', err instanceof Error ? err.message : err);
      await shutdown(1);
    }
    return;
  }

  const browserPath = findBrowserExecutable();
  if (browserPath) {
    const userDataDir = path.join(os.tmpdir(), 'issue-zero-app-profile');
    console.log(`Launching desktop window with ${browserPath}`);
    const child = spawn(
      browserPath,
      [
        `--app=${baseUrl}`,
        '--window-size=1440,860',
        `--user-data-dir=${userDataDir}`,
      ],
      { stdio: 'ignore' }
    );

    child.once('error', (err) => {
      console.error('Failed to launch browser:', err.message);
      void shutdown(1);
    });
    child.once('close', () => {
      void shutdown(0);
    });
    return;
  }

  console.log('Chrome/Edge not found. Opening default browser...');
  console.log('Press Ctrl+C to stop the server.');
  spawn('cmd', ['/c', 'start', '', baseUrl], {
    stdio: 'ignore',
    detached: true,
  }).unref();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
