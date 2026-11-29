import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { getServerEnv } from './config/env.js';
import { handleApiRequest } from './app.js';

// Load local .env automatically if present (without extra dependencies)
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

const serveDist = process.argv.includes('--serve-dist');
const distDir = path.resolve(process.cwd(), 'dist');
const env = getServerEnv();
const port = serveDist ? Number(process.env.PREVIEW_PORT || 4173) : env.port;

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function readBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size <= 256 * 1024) chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve(undefined);
      const raw = Buffer.concat(chunks).toString('utf8');
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve(raw);
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${port}`);
  if (url.pathname.startsWith('/api/')) {
    const body = await readBody(req);
    const result = await handleApiRequest({
      method: req.method || 'GET',
      pathname: url.pathname,
      headers: {
        authorization: typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined,
        origin: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
      },
      body,
    });
    res.writeHead(result.status, result.headers);
    res.end(result.body === null ? '' : JSON.stringify(result.body));
    return;
  }

  if (serveDist && fs.existsSync(distDir)) {
    const safeRel = path.normalize(url.pathname).replace(/^(\.\.[/\\])+/, '');
    let targetFile = path.join(distDir, safeRel === '/' ? 'index.html' : safeRel);
    if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
      targetFile = path.join(distDir, 'index.html');
    }
    const ext = path.extname(targetFile);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    });
    fs.createReadStream(targetFile).pipe(res);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(port, '127.0.0.1', () => {
  console.log(`PATHFINDER API server listening on http://127.0.0.1:${port}${serveDist ? ' (serving dist/)' : ''}`);
});
