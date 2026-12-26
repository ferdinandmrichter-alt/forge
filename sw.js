/* Forge offline: Seite, Skripte und config.js zuerst aus dem Netz (höchstens 3 s), sonst aus dem Speicher. */
const CACHE="forge-8";
const DATEIEN=["./","index.html","style.css","app.js","uebungen.js","config.js","vendor/supabase.js","manifest.webmanifest","icon.svg","icon-192.png","icon-512.png","apple-touch-icon.png","fonts/barlow-latin-500-normal.woff2","fonts/barlow-latin-600-normal.woff2","fonts/barlow-condensed-latin-600-normal.woff2","fonts/barlow-condensed-latin-700-normal.woff2"];
/* GitHub Pages hält Dateien bis zu 10 Minuten im Zwischenspeicher. Der Zeitstempel umgeht das, Änderungen kommen sofort an. */
const frisch=u=>{const x=new URL(u);x.search="?t="+Date.now();return x.href};
/* no-cache, damit auch der Browser selbst nichts Altes behält */
const hol=async(u,o)=>{const r=await fetch(u,o);if(!r.ok)return r;const h=new Headers(r.headers);h.set("Cache-Control","no-cache");return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h})};
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>Promise.all(DATEIEN.map(async u=>{const r=await hol(frisch(new URL(u,self.registration.scope).href),{cache:"no-store"});if(!r.ok)throw new Error(u);await c.put(u,r)}))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("forge-")&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
  const fest=/\/(fonts|vendor)\/|\.png$/.test(u.pathname),key=e.request.mode==="navigate"?"index.html":e.request;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE),alt=await c.match(key,{ignoreSearch:true});
    if(fest&&alt)return alt;
    const netz=hol(frisch(e.request.mode==="navigate"?self.registration.scope:e.request.url),{cache:"no-store"}).then(r=>{if(r.ok)c.put(key,r.clone());return r});
    netz.catch(()=>{});
    if(!alt)return netz;
    return Promise.race([netz.then(r=>r.ok?r:alt),new Promise(r=>setTimeout(()=>r(alt),3000))]).catch(()=>alt);
  })());
});
