// Local preview server for the Unda app (supports Range for audio). Usage: node tools/serve.mjs [port]
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const PORT=+process.argv[2]||8742;
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg','.json':'application/json'};
http.createServer((q,s)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
 if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);s.end('not found');return}
 const st=fs.statSync(f),type=T[path.extname(f)]||'application/octet-stream',r=q.headers.range;
 if(r){const m=/bytes=(\d*)-(\d*)/.exec(r);const a=m[1]?+m[1]:0,b=m[2]?+m[2]:st.size-1;s.writeHead(206,{'Content-Type':type,'Content-Range':`bytes ${a}-${b}/${st.size}`,'Accept-Ranges':'bytes','Content-Length':b-a+1,'Cache-Control':'no-cache'});fs.createReadStream(f,{start:a,end:b}).pipe(s);return}
 s.writeHead(200,{'Content-Type':type,'Content-Length':st.size,'Accept-Ranges':'bytes','Cache-Control':'no-cache'});fs.createReadStream(f).pipe(s)}).listen(PORT,'127.0.0.1',()=>console.log('Unda on http://127.0.0.1:'+PORT));
