/* Forge offline: Seite, Skripte und config.js zuerst aus dem Netz (höchstens 3 s), sonst aus dem Speicher. */
const CACHE="forge-1";
const DATEIEN=["./","index.html","style.css","app.js","uebungen.js","config.js","vendor/supabase.js","manifest.webmanifest","icon.svg","icon-192.png","icon-512.png","apple-touch-icon.png","fonts/barlow-latin-500-normal.woff2","fonts/barlow-latin-600-normal.woff2","fonts/barlow-condensed-latin-600-normal.woff2","fonts/barlow-condensed-latin-700-normal.woff2"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(DATEIEN.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("forge-")&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
  const fest=/\/(fonts|vendor)\/|\.png$/.test(u.pathname),key=e.request.mode==="navigate"?"index.html":e.request;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE),alt=await c.match(key,{ignoreSearch:true});
    if(fest&&alt)return alt;
    const netz=fetch(e.request.mode==="navigate"?e.request.url:e.request,{cache:"no-cache"}).then(r=>{if(r.ok)c.put(key,r.clone());return r});
    netz.catch(()=>{});
    if(!alt)return netz;
    return Promise.race([netz.then(r=>r.ok?r:alt),new Promise(r=>setTimeout(()=>r(alt),3000))]).catch(()=>alt);
  })());
});
