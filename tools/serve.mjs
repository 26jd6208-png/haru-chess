// 개발용 정적 서버: node tools/serve.mjs [포트] [계정 파일]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from '../server/api.mjs';
import { openDb } from '../server/dev-db.mjs';
const root = fileURLToPath(new URL('../site', import.meta.url)), port = +process.argv[2] || 5180;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
const db = openDb(fileURLToPath(new URL(process.argv[3] ?? '../dev.db', import.meta.url)));
createServer(async (q, r) => {
  if (q.url.startsWith('/api/')) {   // 진짜 계정 서버와 같은 코드를 이 PC 안에서 돌린다
    const parts = []; for await (const p of q) parts.push(p);
    const res = await handle(new Request(`http://localhost:${port}${q.url}`, { method: q.method, headers: q.headers, body: q.method === 'POST' ? Buffer.concat(parts) : undefined }), db, { origins: [`http://localhost:${port}`], ip: q.socket.remoteAddress });
    r.writeHead(res.status, Object.fromEntries(res.headers)).end(await res.text()); return;
  }
  try {
    const path = normalize(join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
    if (path !== root && !path.startsWith(root + sep)) throw 0;
    const file = path.endsWith(sep) || path === root ? join(path, 'index.html') : path, body = await readFile(file);
    r.writeHead(200, { 'content-type': (TYPE[extname(file)] ?? 'application/octet-stream') + (/wasm|svg/.test(extname(file)) ? '' : '; charset=utf-8'), 'cache-control': 'no-store' }).end(body);
  } catch { r.writeHead(404).end('404'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
