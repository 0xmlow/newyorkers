import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat,realpath} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {onRequestGet} from '../../functions/api/nyse/quotes.js';

const site=fileURLToPath(new URL('../../',import.meta.url));
const scene=resolve(site,'nyse');
const types={'.glb':'model/gltf-binary','.woff2':'font/woff2','.ttf':'font/ttf','.json':'application/json','.png':'image/png','.webp':'image/webp','.html':'text/html','.js':'text/javascript','.txt':'text/plain','.jpg':'image/jpeg','.svg':'image/svg+xml','.hdr':'application/octet-stream'};
let refresh,validUntil=0;
const server=http.createServer(async(req,res)=>{
  try {
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return}
    const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(path==='/'){res.writeHead(302,{Location:'/nyse/'}).end();return}
    if(path==='/api/nyse/quotes'){
      if(!refresh||Date.now()>=validUntil){
        validUntil=Date.now()+60000;
        refresh=onRequestGet({env:process.env}).then(async r=>({status:r.status,body:await r.text()}));
      }
      const {status,body}=await refresh;
      res.writeHead(status,{'Content-Type':'application/json'}).end(req.method==='HEAD'?undefined:body);return;
    }
    const dependency=path==='/assets/three.min.js';
    if(!dependency&&!path.startsWith('/nyse/')){res.writeHead(404).end();return}
    const file=await realpath(resolve(site,'.'+path+(path.endsWith('/')?'index.html':'')));
    if(!dependency&&!file.startsWith(scene+sep)){res.writeHead(404).end();return}
    const info=await stat(file);
    if(!info.isFile()){res.writeHead(404).end();return}
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Content-Length':info.size});
    if(req.method==='HEAD')res.end();else createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }catch{res.writeHead(404).end()}
});
server.listen(8916,'127.0.0.1',()=>console.log('NYSE preview at http://127.0.0.1:8916/nyse/'));
