// Swadhyay app server: static file serving (same behavior as .claude/dev-server.js)
// plus a retrieval-augmented /api/chat endpoint backed by the local vector index.
require('./lib/env').loadEnv();
const http = require('http');
const fs = require('fs');
const path = require('path');
const chat = require('./lib/chat');
const db = require('./lib/db');
const api = require('./lib/api');
const seo = require('./lib/seo');
const quotes = require('./lib/quotes');
const gate = require('./lib/gate');

const ROOT = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 5174;
const TOP_K = 8;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.csv': 'text/csv; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

// WHATWG URL (url.parse is deprecated). Collapse leading slashes first so a request
// like "//x" is read as a path, not as a protocol-relative host.
function requestPathname(req) {
  return new URL(req.url.replace(/^\/+/, '/'), 'http://localhost').pathname;
}

function serveStatic(req, res) {
  let p = decodeURIComponent(requestPathname(req));
  if (p === '/admin') { res.writeHead(302, { Location: '/admin/' }); res.end(); return; }
  if (p.endsWith('/')) p += 'index.html';   // /, /admin/
  const filePath = path.join(ROOT, p);
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      // SPA fallback: a path with no file extension (e.g. /library, /book/<slug>) is a
      // client-side route, not a missing file -- serve the app shell so the router can
      // take over. A path that looks like a real file (has an extension) stays a 404.
      if (req.method === 'GET' && !path.extname(p)) {
        fs.readFile(path.join(ROOT, 'index.html'), (err2, indexData) => {
          if (err2) { res.writeHead(404); res.end('Not found: ' + p); return; }
          res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
          res.end(indexData);
        });
        return;
      }
      res.writeHead(404); res.end('Not found: ' + p); return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' };
    // same as vercel.json: a book file opened directly may run no script
    if (path.relative(ROOT, filePath).split(path.sep)[0].startsWith('Gita')) {
      headers['Content-Security-Policy'] = "script-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'self'";
      headers['X-Content-Type-Options'] = 'nosniff';
    }
    const part = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (/^(audio|video)\//.test(headers['Content-Type'])) {
      headers['Accept-Ranges'] = 'bytes';
      if (part && (part[1] || part[2])) {
        const from = part[1] ? Number(part[1]) : Math.max(0, data.length - Number(part[2]));
        const to = part[1] && part[2] ? Math.min(Number(part[2]), data.length - 1) : data.length - 1;
        if (from > to) { res.writeHead(416, { 'Content-Range': 'bytes */' + data.length }); res.end(); return; }
        headers['Content-Range'] = `bytes ${from}-${to}/${data.length}`;
        headers['Content-Length'] = to - from + 1;
        res.writeHead(206, headers);
        res.end(data.subarray(from, to + 1));
        return;
      }
      headers['Content-Length'] = data.length;
    }
    res.writeHead(200, headers);
    res.end(data);
  });
}

// Pre-launch password gate (same code as the Vercel middleware); only active while SITE_PASSWORD is set.
async function runGate(req, res) {
  const origin = 'http://' + (req.headers.host || 'localhost');
  let body;
  if (req.method === 'POST' && requestPathname(req) === '/__gate') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    body = Buffer.concat(chunks);
  }
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const out = await gate.handle(new Request(origin + req.url, { method: req.method, headers, body }), process.env);
  if (!out) return false;
  res.writeHead(out.status, Object.fromEntries(out.headers));
  res.end(Buffer.from(await out.arrayBuffer()));
  return true;
}

const server = http.createServer(async (req, res) => {
  if (process.env.SITE_PASSWORD) {
    try { if (await runGate(req, res)) return; } catch (err) { res.writeHead(500); res.end('Gate error'); return; }
  }
  const pathname = requestPathname(req);
  if (req.method === 'POST' && pathname === '/api/chat') { chat.handleChat(req, res); return; }
  if (req.method === 'GET' && pathname === '/api/chat/books') { chat.handleBooks(req, res); return; }
  if (req.method === 'GET' && pathname === '/api/health') { chat.handleHealth(req, res); return; }
  if (req.method === 'GET' && pathname === '/api/quote-of-the-day') { quotes.handle(req, res); return; }
  if (pathname.startsWith('/api/')) {
    api.handle(req, res, pathname).then((handled) => {
      if (!handled) { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Unknown API route' })); }
    }).catch((err) => {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    });
    return;
  }
  // Same crawlable pages Vercel serves through api/seo.js (see vercel.json rewrites).
  if ((req.method === 'GET' || req.method === 'HEAD') && seo.isSeoPath(pathname)) { seo.handle(req, res, { noCache: true }); return; }
  serveStatic(req, res);
});

db.init()
  .then(() => server.listen(PORT, () => console.log('Swadhyay (with AI chat + admin API) running at http://localhost:' + PORT)))
  .catch((err) => { console.error('Failed to initialize database:', err); process.exit(1); });
