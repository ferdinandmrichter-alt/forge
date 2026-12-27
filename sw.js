/* Forge offline: Seite, Skripte und config.js zuerst aus dem Netz (höchstens 1,5 s), sonst aus dem Speicher. */
const CACHE="forge-15";
const DATEIEN=["./","index.html","style.css","app.js","uebungen.js","config.js","vendor/supabase.js","manifest.webmanifest","icon.svg","icon-192.png","icon-512.png","apple-touch-icon.png","fonts/inter.woff2","stimme/start5.mp3","stimme/start3.mp3","stimme/j2.mp3","stimme/j3.mp3","stimme/j5.mp3","stimme/j10.mp3","stimme/j15.mp3","stimme/j20.mp3","stimme/j30.mp3","stimme/gehen.mp3","stimme/aus5.mp3","stimme/minute.mp3","stimme/halb.mp3","stimme/letzte.mp3","stimme/ende.mp3","stimme/an.mp3"];
/* GitHub Pages hält Dateien bis zu 10 Minuten im Zwischenspeicher. Der Zeitstempel umgeht das, Änderungen kommen sofort an. */
const frisch=u=>{const x=new URL(u);x.search="?t="+Date.now();return x.href};
/* no-cache, damit auch der Browser selbst nichts Altes behält */
let lahm=0;   /* hängt das Netz einmal, kommt der Rest sofort aus dem Speicher */
const hol=async(u,o)=>{const r=await fetch(u,o);if(!r.ok)return r;const h=new Headers(r.headers);h.set("Cache-Control","no-cache");return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h})};
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>Promise.all(DATEIEN.map(u=>(async()=>{const r=await hol(frisch(new URL(u,self.registration.scope).href),{cache:"no-store"});if(!r.ok)throw new Error(u);await c.put(u,r)})().catch(e=>{if(!u.startsWith("stimme/"))throw e})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("forge-")&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
  const fest=/\/(fonts|vendor|stimme)\/|\.png$/.test(u.pathname),key=e.request.mode==="navigate"?"index.html":e.request;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE),alt=await c.match(key,{ignoreSearch:true});
    if(fest&&alt)return alt;
    const netz=hol(frisch(e.request.mode==="navigate"?self.registration.scope:e.request.url),{cache:"no-store"}).then(r=>{if(r.ok)c.put(key,r.clone());return r});
    netz.catch(()=>{});
    if(!alt)return netz;
    if(Date.now()-lahm<30000)return alt;
    return Promise.race([netz.then(r=>r.ok?r:alt),new Promise(r=>setTimeout(()=>{lahm=Date.now();r(alt)},1500))]).catch(()=>alt);
  })());
});
