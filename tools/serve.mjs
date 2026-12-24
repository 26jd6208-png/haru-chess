// 개발용 정적 서버: node tools/serve.mjs [포트]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../site', import.meta.url)), port = +process.argv[2] || 5180;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
createServer(async (q, r) => {
  try {
    const path = normalize(join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
    if (path !== root && !path.startsWith(root + sep)) throw 0;
    const file = path.endsWith(sep) || path === root ? join(path, 'index.html') : path, body = await readFile(file);
    r.writeHead(200, { 'content-type': (TYPE[extname(file)] ?? 'application/octet-stream') + (/wasm|svg/.test(extname(file)) ? '' : '; charset=utf-8'), 'cache-control': 'no-store' }).end(body);
  } catch { r.writeHead(404).end('404'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
