/* leandrojimenez.com/contenido/diciembre/sw.js — 16-dic-2026.
   La CSP de nginx no deja reproducir videos blob: (media-src = 'self'). Este service worker responde las peticiones
   vid/<nombre>.mp4 del MISMO sitio: baja vid/<nombre>.bin (cifrado), lo descifra con la clave que le pasa la página
   y lo entrega con soporte de rangos (206), como un archivo normal. La clave solo vive en memoria. */
let K=null;const C=new Map();
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{const m=e.data||{};if(m.k)K=m.k;if(m.pre)baja(new URL(m.pre,self.registration.scope).href).catch(()=>{});});
const nombre=u=>u.split('/').pop().replace(/\.(mp4|bin).*$/,'');
async function avisa(n,p){for(const c of await self.clients.matchAll({includeUncontrolled:true}))c.postMessage({prog:n,p});}
async function bytes(url){const n0=nombre(url);for(let i=0;i<3;i++){const ac=new AbortController();let t=setTimeout(()=>ac.abort(),15000);
  try{const r=await fetch(i?url+'?r='+Date.now():url,{signal:ac.signal,cache:'no-store'});if(!r.ok)throw new Error(r.status);
    const n=+r.headers.get('content-length')||0,rd=r.body.getReader(),ps=[];let got=0,last=-1;
    for(;;){clearTimeout(t);t=setTimeout(()=>ac.abort(),8000);const {done,value}=await rd.read();if(done)break;ps.push(value);got+=value.length;
      const p=n?Math.min(99,Math.round(got*100/n)):0;if(p!==last){last=p;avisa(n0,p);}}
    const all=new Uint8Array(got);let o=0;for(const v of ps){all.set(v,o);o+=v.length;}return all;}
  catch(x){if(i===2)throw x;avisa(n0,0);}finally{clearTimeout(t);}}}
function baja(u){const key0=u.split('?')[0];if(C.has(key0))return C.get(key0);
  const pr=(async()=>{if(!K)throw new Error('sin clave');const all=await bytes(key0.replace(/\.mp4$/,'.bin'));
    const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(K),'PBKDF2',false,['deriveKey']);
    const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:all.slice(0,16),iterations:200000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
    const mp4=await crypto.subtle.decrypt({name:'AES-GCM',iv:all.slice(16,28)},key,all.subarray(28));avisa(nombre(key0),100);return mp4;})();
  C.set(key0,pr);pr.catch(()=>C.delete(key0));return pr;}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==self.location.origin||!/\/vid\/[^/]+\.mp4$/.test(u.pathname))return;
  e.respondWith((async()=>{try{const buf=await baja(u.origin+u.pathname),tot=buf.byteLength,rg=e.request.headers.get('range');
    const h={'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'no-store'};
    if(rg){const m=/bytes=(\d*)-(\d*)/.exec(rg);let a=0,b=tot-1;if(m){if(m[1]!==''){a=+m[1];if(m[2]!=='')b=Math.min(+m[2],tot-1);}else if(m[2]!==''){a=Math.max(0,tot-(+m[2]));}}
      if(a>=tot||a>b)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+tot}});
      return new Response(buf.slice(a,b+1),{status:206,headers:Object.assign(h,{'Content-Range':`bytes ${a}-${b}/${tot}`,'Content-Length':String(b-a+1)})});}
    return new Response(buf,{status:200,headers:Object.assign(h,{'Content-Length':String(tot)})});}
  catch(x){return new Response('',{status:503});}})());});
