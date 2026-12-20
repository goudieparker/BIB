// Local preview of web/dist that answers the way GitHub Pages does: /x serves x.html, /x/ serves x/index.html, anything else is 404.html.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const ROOT = new URL('./dist/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.ttf': 'font/ttf', '.xml': 'application/xml', '.txt': 'text/plain' };
const isFile = async (p) => { try { return (await stat(p)).isFile(); } catch { return false; } };
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  for (const c of [path.endsWith('/') ? path + 'index.html' : path, path + '.html', path + '/index.html']) {
    const f = join(ROOT, c);
    if (f.startsWith(ROOT) && await isFile(f)) { res.writeHead(200, { 'Content-Type': TYPES[extname(f)] ?? 'application/octet-stream' }); return res.end(await readFile(f)); }
  }
  res.writeHead(404, { 'Content-Type': TYPES['.html'] }); res.end(await readFile(join(ROOT, '404.html')).catch(() => 'not found'));
}).listen(4321, '127.0.0.1', () => console.log('http://localhost:4321'));
