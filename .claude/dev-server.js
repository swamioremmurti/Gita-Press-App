// Tiny static file server for local preview (no dependencies).
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 5173;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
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

http.createServer((req, res) => {
  // WHATWG URL (url.parse is deprecated); leading slashes collapsed so "//x" stays a path.
  let p = decodeURIComponent(new URL(req.url.replace(/^\/+/, '/'), 'http://localhost').pathname);
  if (p === '/admin') { res.writeHead(302, { Location: '/admin/' }); res.end(); return; }
  // Short test links (e.g. to type on a TV): /test1 -> flip-book viewer with Sadhak Sanjivani
  const SHORT = {
    '/test1': '/pageflip-lab/book.html?book=' + encodeURIComponent('श्रीमद्भगवद्गीता_साधक_संजीवनी')
  };
  if (SHORT[p]) { res.writeHead(302, { Location: SHORT[p] }); res.end(); return; }
  if (p.endsWith('/')) p += 'index.html';   // /, /admin/
  const filePath = path.join(ROOT, p);
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      // SPA fallback: an extensionless path (e.g. /library, /book/<slug>) is a client-side
      // route, not a missing file -- serve the app shell so the router can take over.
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
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(PORT, '0.0.0.0', () => {
  console.log('Swadhyay dev server running at http://localhost:' + PORT);
  const nets = require('os').networkInterfaces();
  Object.values(nets).flat().filter(n => n.family === 'IPv4' && !n.internal)
    .forEach(n => console.log('  on your network: http://' + n.address + ':' + PORT + '/test1'));
});
