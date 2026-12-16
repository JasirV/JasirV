import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
const root = resolve(new URL('..', import.meta.url).pathname);
const types = { '.html':'text/html; charset=utf-8', '.svg':'image/svg+xml', '.css':'text/css; charset=utf-8', '.json':'application/json' };
const server = createServer(async (req,res) => {
  try {
    let pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if (pathname === '/') pathname = '/preview.html';
    const file = resolve(root, `.${pathname}`);
    if (!file.startsWith(root)) throw new Error('Invalid path');
    const body = await readFile(file);
    res.writeHead(200, {'Content-Type':types[extname(file)] || 'application/octet-stream'});res.end(body);
  } catch { res.writeHead(404);res.end('Not found'); }
});
server.listen(4173,'0.0.0.0',()=>console.log('Preview running at http://localhost:4173'));
