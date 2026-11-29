import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleApiRequest } from '../server/app.js';

export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  const url = new URL(req.url || '/api/health', 'https://pathfinder.local');
  let body = req.body;
  if (body === undefined && req.method !== 'GET' && req.method !== 'HEAD') {
    body = await new Promise((resolve) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        if (!chunks.length) return resolve(undefined);
        const txt = Buffer.concat(chunks).toString('utf8');
        try {
          resolve(JSON.parse(txt));
        } catch {
          resolve(txt);
        }
      });
    });
  }

  const response = await handleApiRequest({
    method: req.method || 'GET',
    pathname: url.pathname,
    headers: {
      authorization: typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined,
      origin: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
    },
    body,
  });

  res.statusCode = response.status;
  for (const [k, v] of Object.entries(response.headers)) {
    res.setHeader(k, v);
  }
  res.end(response.body === null ? '' : JSON.stringify(response.body));
}
