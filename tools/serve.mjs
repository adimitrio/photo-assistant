
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.webmanifest':'application/manifest+json; charset=utf-8',
  '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg' };

export function serve({ port = 8080, prefix = '/' } = {}) {
  if (!/^\/(?:[\w-]+\/)*$/.test(prefix)) throw new Error('La ruta debe comenzar y terminar con /.');
  return createServer(async (request,response)=>{
    try {
      const path = decodeURIComponent(new URL(request.url,'http://localhost').pathname);
      if (prefix !== '/' && path === prefix.slice(0,-1)) {
        response.writeHead(302,{ Location:prefix }); response.end(); return;
      }
      if (!path.startsWith(prefix)) throw new Error('Ruta fuera del sitio');
      const relative = path.slice(prefix.length) || 'index.html';
      const file = resolve(root,relative);
      const type = mime[extname(file)];
      const publicPath = /^(?:index\.html|manifest\.webmanifest|sw\.js|(?:assets|css|data|js)\/[\w./-]+)$/.test(relative);
      if (!publicPath || !file.startsWith(root+sep) || !type) throw new Error('Recurso no disponible');
      const content = await readFile(file);
      response.writeHead(200,{ 'Content-Type':type,'Cache-Control':'no-cache' });
      response.end(request.method === 'HEAD' ? undefined : content);
    } catch {
      response.writeHead(404,{ 'Content-Type':'text/plain; charset=utf-8' });
      response.end('Archivo no encontrado');
    }
  }).listen(port,'127.0.0.1');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const prefix = process.argv[3] || '/';
  const server = serve({port:Number(process.argv[2] || 8080),prefix});
  server.on('listening',()=>console.log('Photo Assistant → http://127.0.0.1:' + server.address().port + prefix));
}
