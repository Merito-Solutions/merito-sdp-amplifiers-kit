// Static server for the browser test harness (us#20024). Serves the simulated SDP host page and
// each plugin's built files at the path SDP would use as {bundle_url}:
//   /host.html                    the simulated SDP host
//   /plugins/<kind>/<name>/...    extensions/<kind>/<name>/dist/...
// Requests to /sdp/ are SDP's REST API; Playwright answers them in each test, so the server
// returns 404 for any it didn't. No tenant is involved.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../../..');
const HOST = join(import.meta.dirname, 'host.html');
const PORT = Number(process.env.HARNESS_PORT ?? 4321);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

function fileFor(pathname) {
  if (pathname === '/host.html') return HOST;
  const match = /^\/plugins\/([a-z0-9-]+)\/([a-z0-9-]+)\/(.+)$/.exec(pathname);
  if (!match) return undefined;
  const dist = join(ROOT, 'extensions', match[1], match[2], 'dist');
  const file = normalize(join(dist, match[3]));
  return file.startsWith(dist) ? file : undefined;
}

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost');
  const file = fileFor(decodeURIComponent(pathname));
  if (!file || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error_code: 'harness.not_found', description: pathname }));
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Harness on http://127.0.0.1:${PORT}/host.html`);
});
