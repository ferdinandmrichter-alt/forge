/* Forge: Trainings-App. Eine Seite, keine Build-Schritte. */
(() => {
"use strict";
const {KOERPER,UEBUNGEN,NACH_ID,VORLAGEN,STUFEN,zeichne}=window.FORGE_DATEN;
const CFG=window.FORGE_CONFIG||{};
const $=(s,w=document)=>w.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const zahl=v=>{const x=parseFloat(String(v??"").replace(",","."));return Number.isFinite(x)?x:null};
const grenze=(v,a,b)=>Math.min(b,Math.max(a,v));
const fmt=v=>v==null?"–":String(+(+v).toFixed(2)).replace(".",",");
const uhr=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")};
const TAGE=["So","Mo","Di","Mi","Do","Fr","Sa"];
const tagNull=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d};
const tageHer=t=>Math.round((tagNull(Date.now())-tagNull(t))/864e5);
const datum=t=>{const d=new Date(t);return TAGE[d.getDay()]+", "+d.getDate()+"."+(d.getMonth()+1)+"."};
const herText=t=>{const n=tageHer(t);return n===0?"heute":n===1?"gestern":"vor "+n+" Tagen"};
const wochenstart=t=>{const d=tagNull(t);d.setDate(d.getDate()-((d.getDay()+6)%7));return d};
const ruhig=matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Speicher: alles zuerst auf dem Gerät, dann ins Konto ---------- */
const LS={items:"forge.items",aus:"forge.ausstehend",aktiv:"forge.aktiv",wem:"forge.konto"};
const lies=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch(e){return f}};
let items=lies(LS.items,{}),ausstehend=new Set(lies(LS.aus,[])),aktiv=lies(LS.aktiv,null);
function sichern(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v));return true}catch(e){toast("Der Speicher auf diesem Gerät ist voll");return false}}
function setze(art,id,daten,weg=false){
  const key=art+":"+id,alt=items[key];
  items[key]={id:key,art,daten:weg?null:daten,weg,stand:Math.max(Date.now(),(alt?.stand||0)+1)};
  ausstehend.add(key);sichern(LS.items,items);sichern(LS.aus,[...ausstehend]);senden();
}
const hole=(art,id)=>{const x=items[art+":"+id];return x&&!x.weg?x.daten:null};
const alle=art=>Object.values(items).filter(x=>x.art===art&&!x.weg&&x.daten).map(x=>x.daten);
function mitVorlagen(art,vorlagen){
  const l=vorlagen.filter(v=>!items[art+":"+v.id]).concat(alle(art));
  const pos=Object.fromEntries(vorlagen.map((v,i)=>[v.id,i]));
  return l.sort((a,b)=>(pos[a.id]??99)-(pos[b.id]??99)||String(a.name).localeCompare(b.name,"de"));
}
const uebungen=()=>mitVorlagen("uebung",UEBUNGEN.filter(u=>u.typ!=="lauf"));
const uebung=id=>hole("uebung",id)||NACH_ID[id]||null;
const trainings=()=>mitVorlagen("training",VORLAGEN);
const training=id=>trainings().find(t=>t.id===id);
const einheiten=()=>alle("einheit").sort((a,b)=>b.start-a.start);
const EINST={pause:90,ton:true,ziel:3};
const einst=()=>({...EINST,...(hole("einst","app")||{})});
const setzeEinst=o=>setze("einst","app",{...einst(),...o});
const animId=u=>u?(NACH_ID[u.id]?u.id:NACH_ID[u.anim]?u.anim:null):null;

/* ---------- Konto und Abgleich ---------- */
let sb=null,nutzer=null,status="lokal",sendet=false,sendTimer=0,sendPause=4000;
if(CFG.supabaseUrl&&CFG.supabaseKey&&window.supabase)sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey,{auth:{storageKey:"forge.auth",flowType:"pkce"}});
function setStatus(s){status=s;const e=$("#stand");if(!e)return;
  const T={lokal:["Nur auf diesem Gerät","lokal"],ok:["Gespeichert","ok"],sendet:["Speichert …","sendet"],offline:[ausstehend.size?`Offline, ${ausstehend.size} warten`:"Offline",'offline']};
  e.textContent=T[s][0];e.dataset.s=T[s][1]}
async function senden(){
  if(!nutzer){setStatus("lokal");return}
  if(sendet)return;clearTimeout(sendTimer);
  if(!ausstehend.size){setStatus(navigator.onLine?"ok":"offline");return}
  if(!navigator.onLine){setStatus("offline");return}
  sendet=true;setStatus("sendet");let ok=true;
  try{
    while(ausstehend.size&&nutzer){
      const keys=[...ausstehend].slice(0,100),paket=keys.map(k=>items[k]).filter(Boolean);
      const {error}=await sb.from("eintraege").upsert(paket.map(x=>({user_id:nutzer.id,id:x.id,art:x.art,daten:x.daten,weg:x.weg,stand:x.stand})),{onConflict:"user_id,id"});
      if(error)throw error;
      paket.forEach(x=>{if(items[x.id]?.stand===x.stand)ausstehend.delete(x.id)});keys.forEach(k=>{if(!items[k])ausstehend.delete(k)});
      sichern(LS.aus,[...ausstehend]);
    }
    sendPause=4000;
  }catch(e){ok=false}
  sendet=false;setStatus(ok?"ok":"offline");
  if(!ok){sendTimer=setTimeout(senden,sendPause);sendPause=Math.min(sendPause*2,120000)}
}
async function laden(){
  if(!nutzer||!navigator.onLine){setStatus(nutzer?"offline":"lokal");return}
  const wer=nutzer.id;let neu=false;
  try{
    for(let von=0;;von+=1000){
      const {data,error}=await sb.from("eintraege").select("id,art,daten,weg,stand").order("id").range(von,von+999);
      if(error)throw error;if(nutzer?.id!==wer)return;
      data.forEach(r=>{const l=items[r.id];if(!l||r.stand>l.stand){items[r.id]={id:r.id,art:r.art,daten:r.daten,weg:r.weg,stand:r.stand};ausstehend.delete(r.id);neu=true}});
      if(data.length<1000)break;
    }
    if(neu){sichern(LS.items,items);sichern(LS.aus,[...ausstehend]);if(!blattOffen()&&!["training","lauf"].includes(seite().v))zeige(true)}
  }catch(e){setStatus("offline")}
  senden();
}
function geraetLeeren(){items={};ausstehend=new Set();aktiv=null;[LS.items,LS.aus,LS.aktiv,LS.wem].forEach(k=>localStorage.removeItem(k))}
function angemeldet(u){
  const vorher=localStorage.getItem(LS.wem);
  if(vorher&&vorher!==u.id)geraetLeeren();           /* anderes Konto: nie fremde Daten vermischen */
  if(!vorher){Object.keys(items).forEach(k=>ausstehend.add(k));sichern(LS.aus,[...ausstehend])}
  localStorage.setItem(LS.wem,u.id);nutzer=u;laden();
}
if(sb)sb.auth.onAuthStateChange((ev,s)=>{setTimeout(()=>{
  if(s?.user){const neu=nutzer?.id!==s.user.id;if(neu){angemeldet(s.user);zeige(true)}}
  else if(nutzer||ev==="SIGNED_OUT"){nutzer=null;setStatus("lokal");zeige(true)}
},0)});
addEventListener("online",()=>laden());addEventListener("offline",()=>setStatus(nutzer?"offline":"lokal"));
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){if(nutzer)laden();tick();wachbleiben()}});

/* ---------- Trainingslogik ---------- */
const satzOk=s=>s.ok&&s.wdh!=null&&!s.warm;   /* Aufwärmsätze zählen nicht für Kurven und Steigerung */
const GRUPPEN=["Brust","Rücken","Schultern","Arme","Bauch","Beine"],GERAETE=[["maschine","Maschinen"],["hantel","Hanteln"],["stange","Klimmzugstange"],["koerper","Ohne Geräte"]];
const geraetVon=u=>NACH_ID[u.id]?.geraet||NACH_ID[u.anim]?.geraet||(u.typ==="gewicht"?"hantel":"koerper");
const notiz=id=>hole("einst","n-"+id)?.text||"";
function muskeln(tage=7){const m=Object.fromEntries(GRUPPEN.map(g=>[g,0]));einheiten().forEach(e=>{if(tageHer(e.start)>=tage)return;if(e.art==="lauf"){m.Beine+=2;return}e.uebungen.forEach(q=>{const u=uebung(q.id),n=q.saetze.filter(satzOk).length;if(!u||!n)return;if(u.muskel in m)m[u.muskel]+=n;(NACH_ID[u.id]?.neben||[]).forEach(g=>m[g]+=n/2)})});return m}
function letzteSaetze(uid_,ausser){
  for(const e of einheiten()){if(e.id===ausser||e.art!=="gym")continue;const u=e.uebungen.find(x=>x.id===uid_);const s=u?.saetze.filter(satzOk);if(s?.length)return {saetze:s,start:e.start,ziel:u.ziel}}
  return null}
/* Steigerung: alle Sätze mit der oberen Zahl geschafft → kleinste Stufe mehr */
function vorschlag(u,ziel){
  const l=letzteSaetze(u.id),n=ziel.saetze;
  if(!l)return {saetze:Array.from({length:n},()=>({kg:u.typ==="gewicht"?u.start??10:u.typ==="koerper"?0:null,wdh:ziel.von,ok:false})),letzte:null,mehr:false};
  const voll=l.saetze.length>=n&&l.saetze.every(s=>s.wdh>=ziel.bis),kgs=l.saetze.map(s=>s.kg||0);
  const gleich=kgs.every(k=>k===kgs[0]),mehr=voll&&gleich&&u.typ!=="zeit",schritt=u.schritt||2.5;
  return {letzte:l,mehr:mehr||(voll&&u.typ==="zeit"),saetze:Array.from({length:n},(_,i)=>{const s=l.saetze[Math.min(i,l.saetze.length-1)];
    if(u.typ==="zeit")return {kg:null,wdh:voll?s.wdh+schritt:s.wdh,ok:false};
    return mehr?{kg:(s.kg||0)+schritt,wdh:ziel.von,ok:false}:{kg:s.kg??0,wdh:s.wdh,ok:false}})};
}
function laufStufe(){
  let gut=0;einheiten().filter(e=>e.art==="lauf"&&!e.kurz&&e.lauf&&e.lauf.plan!==false&&!e.lauf.schwer).forEach(()=>gut++);
  return {i:Math.min(STUFEN.length-1,Math.floor(gut/2)),gut}}
function naechstes(){
  const plan=trainings().filter(t=>t.plan);if(!plan.length)return null;
  const e=einheiten(),zuletzt=id=>e.find(x=>x.trainingId===id)?.start||0;
  const sortiert=[...plan].sort((a,b)=>zuletzt(a.id)-zuletzt(b.id));
  const gymVor=e.find(x=>x.art==="gym"),frisch=gymVor&&tageHer(gymVor.start)<=1;
  let t=sortiert[0],hinweis="";
  if(frisch&&t.art==="gym"){
    const lauf=sortiert.find(x=>x.art==="lauf"&&(!zuletzt(x.id)||tageHer(zuletzt(x.id))>=1));
    if(lauf)t=lauf;hinweis=`${tageHer(gymVor.start)===0?"Heute":"Gestern"} war schon Gym. ${lauf?"Deshalb heute lieber laufen.":"Gönn den Muskeln lieber einen Tag Pause."}`}
  return {t,hinweis}}
const name=u=>u?.name||"Gelöschte Übung";
const zielText=(z,typ)=>`${z.saetze} × ${z.von===z.bis?z.von:z.von+"–"+z.bis}${typ==="zeit"?" Sek.":""}`;
const kurzName=t=>t.art==="lauf"?`${STUFEN[laufStufe().i].runden} × ${STUFEN[laufStufe().i].joggen} Min. joggen`:`${t.uebungen.length} Übungen`;
const kraft=s=>(s.kg||0)*(1+Math.min(s.wdh,20)/30);

function trainingStart(id,kurz){
  const t=training(id);if(!t)return;
  if(aktiv){const alt=aktiv.art==="lauf"?"lauf":"training";blatt("Ein Training ist noch offen",`<p class="tipp">${esc(aktiv.name)} von ${herText(aktiv.start)} ist noch nicht abgeschlossen.</p><button class="gross" data-act="offen" data-z="${alt}">Weitermachen</button><button class="gefahr" data-act="neustart" data-id="${esc(id)}" data-kurz="${kurz?1:""}">Verwerfen und neu starten</button>`);return}
  tonFrei();
  if(t.art==="lauf"){
    const st=STUFEN[laufStufe().i],ph=[{n:"Aufwärmen",s:300,j:0}];
    if(kurz){ph[0].s=180;for(let i=0;i<4;i++)ph.push({n:"Joggen",s:120,j:1},{n:"Gehen",s:60,j:0})}
    else{for(let i=0;i<st.runden;i++)ph.push({n:"Joggen",s:st.joggen*60,j:1},{n:"Gehen",s:60,j:0});ph.push({n:"Auslaufen",s:300,j:0})}
    aktiv={id:uid(),trainingId:t.id,name:t.name,art:"lauf",kurz:!!kurz,start:Date.now(),stufe:laufStufe().i,phasen:ph,seit:Date.now(),vorher:0,laeuft:true};
  }else{
    const l=(kurz?t.uebungen.slice(0,3):t.uebungen).filter(x=>uebung(x.id));
    if(!l.length){toast("Dieses Training hat noch keine Übungen");return}
    aktiv={id:uid(),trainingId:t.id,name:t.name,art:"gym",kurz:!!kurz,start:Date.now(),i:0,pause:null,uebungen:l.map(z=>neueUebung(z))};
  }
  aktivSichern();geh(aktiv.art==="lauf"?"lauf":"training");wachbleiben()}
function neueUebung(z){const u=uebung(z.id),v=vorschlag(u,z);return {id:u.id,name:u.name,typ:u.typ,ziel:{saetze:z.saetze,von:z.von,bis:z.bis},saetze:v.saetze,mehr:v.mehr}}
const aktivSichern=()=>sichern(LS.aktiv,aktiv);

/* ---------- Pausen-Timer: rechnet mit Uhrzeiten, stimmt also auch nach dem Entsperren ---------- */
function pauseStart(){const s=einst().pause;aktiv.pause={ende:Date.now()+s*1000,rest:null,dauer:s,fertig:false};aktivSichern()}
const pauseRest=()=>{const p=aktiv?.pause;return p?(p.rest!=null?p.rest:(p.ende-Date.now())/1000):0};
let ctx=null;
function tonFrei(){try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume()}catch(e){}}
function ton(mal=2,hz=880){if(navigator.vibrate)navigator.vibrate(mal>1?[180,90,180]:120);if(!einst().ton||!ctx)return;
  try{for(let i=0;i<mal;i++){const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.28;o.frequency.value=hz;o.connect(g).connect(ctx.destination);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.35,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.22);o.start(t);o.stop(t+.24)}}catch(e){}}
let wake=null;
async function wachbleiben(){try{if(aktiv&&document.visibilityState==="visible"&&navigator.wakeLock&&!wake){wake=await navigator.wakeLock.request("screen");wake.addEventListener("release",()=>wake=null)}else if(!aktiv&&wake)wake.release()}catch(e){wake=null}}
const laufZeit=()=>aktiv.vorher+(aktiv.laeuft?(Date.now()-aktiv.seit)/1000:0);
function laufPhase(z){let s=0;for(let i=0;i<aktiv.phasen.length;i++){const p=aktiv.phasen[i];if(z<s+p.s)return {i,p,rest:s+p.s-z,anteil:(z-s)/p.s};s+=p.s}return null}
let letztePhase=null;
function tick(){
  if(!aktiv)return;const v=seite().v;
  if(aktiv.pause){
    const r=pauseRest(),p=aktiv.pause;
    if(r<=0&&!p.fertig){p.fertig=true;aktivSichern();if(r>-3)ton(2)}
    const e=$("#pzeit");if(e){e.textContent=r>0?uhr(Math.ceil(r)):r>-600?"+"+uhr(-r):"fertig";$("#pause").classList.toggle("fertig",r<=0);$("#pbalken").style.transform=`scaleX(${grenze(r/p.dauer,0,1)})`;const l=$("#plabel");l.textContent=r>0?(p.rest!=null?"Angehalten":"Pause"):"Weiter geht's"}
    const m=$("#minipause");if(m)m.textContent=r>0?"Pause "+uhr(Math.ceil(r)):"Pause vorbei";
  }
  if(aktiv.art==="lauf"){
    const z=laufZeit(),ph=laufPhase(z);
    if(ph){if(letztePhase!==null&&ph.i!==letztePhase){ton(ph.p.j?2:1,ph.p.j?988:660);if(v==="lauf"){letztePhase=ph.i;zeige(true);return}}letztePhase=ph.i;
      const e=$("#lzeit");if(e){e.textContent=uhr(Math.ceil(ph.rest));$("#lbalken").style.transform=`scaleX(${1-ph.anteil})`}}
    else if(aktiv.laeuft){aktiv.vorher=aktiv.phasen.reduce((s,p)=>s+p.s,0);aktiv.laeuft=false;aktivSichern();ton(3);letztePhase=null;if(v==="lauf")laufEnde()}
  }
}
setInterval(tick,250);

/* ---------- Seiten ---------- */
const seite=()=>{const [v,id]=(location.hash||"#heute").slice(1).split("/");return {v:SEITEN[v]?v:"heute",id:id?decodeURIComponent(id):null}};
const geh=h=>{if(location.hash!=="#"+h){try{history.pushState(null,"","#"+h)}catch(e){location.hash=h}}blattZu();zeige()};
const I={
 heute:'<path d="M13 2 5 13.5h6L10 22l9-12h-6.500z"/>',plaene:'<path d="M4 6h16M4 12h16M4 18h10"/>',uebungen:'<path d="M3 9v6M6.500 6.500v11M17.500 6.500v11M21 9v6M6.500 12h11"/>',kurven:'<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>',
 zahn:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',zu:'<path d="M6 6l12 12M18 6 6 18"/>',hoch:'<path d="M6 15l6-6 6 6"/>',runter:'<path d="M6 9l6 6 6-6"/>',zurueck:'<path d="M15 5l-7 7 7 7"/>',weiter:'<path d="M9 5l7 7-7 7"/>',plus:'<path d="M12 5v14M5 12h14"/>',haken:'<path d="M5 13l4.500 4.500L19 7"/>'};
const ico=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const anim=(id,k="",ruhe=false)=>id&&NACH_ID[id]?`<svg class="anim ${k}" viewBox="0 0 200 150" data-anim="${id}"${ruhe?" data-ruhe":""} role="img" aria-label="Bewegung: ${esc(NACH_ID[id].name)}">${zeichne(id,id==="laufen"?.2:ruhe?.75:0)}</svg>`:`<div class="anim leer ${k}">${ico("uebungen")}</div>`;
const kopf=(t,extra="")=>`<header class="kopf"><h1>${t}</h1>${extra}</header>`;

const SEITEN={
heute(){
  const n=naechstes(),e=einheiten(),ws=wochenstart(Date.now()),woche=e.filter(x=>x.start>=ws).length,ziel=einst().ziel,t=n?.t;
  const andere=trainings().filter(x=>x!==t);
  return `<header class="kopf"><div><p class="marke">Forge</p><span id="stand" class="stand"></span></div><a class="rund" href="#konto" aria-label="Konto und Einstellungen">${ico("zahn")}</a></header>
  ${aktiv?`<a class="offen" href="#${aktiv.art==="lauf"?"lauf":"training"}"><span><b>${esc(aktiv.name)} läuft noch</b><span id="minipause">Tippen zum Weitermachen</span></span>${ico("weiter")}</a>`:""}
  ${t?`<section class="start"><div class="startbild">${anim(t.art==="lauf"?"laufen":animId(uebung(t.uebungen[0]?.id)))}</div>
   <p class="klein">Als Nächstes${t.ort?" · "+esc(t.ort):""}</p><h1>${esc(t.name)}</h1><p class="was">${kurzName(t)}</p>
   ${n.hinweis?`<p class="hin">${esc(n.hinweis)}</p>`:""}
   <button class="gross" data-act="start" data-id="${esc(t.id)}">Training starten</button>
   <button class="leise" data-act="kurz" data-id="${esc(t.id)}">Kein Bock? ${t.art==="lauf"?"Nur 15 Minuten":"Nur 3 Übungen"}. Zählt voll.</button></section>`
   :`<section class="start"><h1>Leg dein erstes Training an.</h1><a class="gross" href="#plaene">Zu den Plänen</a></section>`}
  <section class="woche" aria-label="Diese Woche"><div><span class="zahl">${woche}</span><span class="von">von ${ziel}</span></div><div class="wtext"><b>${woche>=ziel?"Woche geschafft":"Diese Woche"}</b><span>${woche>=ziel?"Alles Weitere ist Bonus.":woche===0?"Eine Einheit reicht für den Anfang.":`Noch ${ziel-woche} bis zum Ziel.`}</span></div>
   <div class="striche">${Array.from({length:Math.max(ziel,woche)},(_,i)=>`<i class="${i<woche?"an":""}"></i>`).join("")}</div></section>
  ${andere.length?`<h2>Lieber was anderes?</h2><ul class="liste">${andere.map(x=>`<li><button class="zeile" data-act="wahl" data-id="${esc(x.id)}"><span><b>${esc(x.name)}</b><small>${kurzName(x)}</small></span>${ico("weiter")}</button></li>`).join("")}</ul>`:""}
  ${e.length?`<h2>Zuletzt</h2><ul class="liste">${e.slice(0,4).map(zeileEinheit).join("")}</ul>`:""}`},

training(){
  if(!aktiv||aktiv.art!=="gym")return SEITEN.heute();
  const x=aktiv.uebungen[aktiv.i],u=uebung(x.id)||x,k=x.saetze.findIndex(s=>!s.ok),fertig=k<0,zeit=x.typ==="zeit",l=letzteSaetze(x.id,aktiv.id);
  const step=(feld,v,label,einheit)=>`<div class="step"><button data-act="minus" data-feld="${feld}" aria-label="${label} weniger">−</button><label><input id="in-${feld}" data-feld="${feld}" inputmode="decimal" autocomplete="off" value="${fmt(v)}" aria-label="${label}"><span>${einheit}</span></label><button data-act="plus" data-feld="${feld}" aria-label="${label} mehr">+</button></div>`;
  const alles=aktiv.uebungen.every(q=>q.saetze.every(s=>s.ok)),s=x.saetze[k];
  return `<header class="tkopf"><button class="rund" data-act="abbruch" aria-label="Training beenden">${ico("zu")}</button><b>${esc(aktiv.name)}${aktiv.kurz?" · kurz":""}</b><button class="rund" data-act="tliste" aria-label="Alle Übungen">${ico("plaene")}</button></header>
  <nav class="fort" aria-label="Übungen">${aktiv.uebungen.map((q,i)=>`<button data-act="spring" data-i="${i}" class="${i===aktiv.i?"da ":""}${q.saetze.every(z=>z.ok)?"ok":""}" aria-label="${esc(q.name)}"${i===aktiv.i?' aria-current="step"':""}><i></i></button>`).join("")}</nav>
  <section class="ueb"><button class="uanim" data-act="info" data-id="${esc(x.id)}" aria-label="So geht ${esc(x.name)}">${anim(animId(u))}</button>
   <h1>${esc(x.name)}</h1>${notiz(x.id)?`<p class="notiz">${esc(notiz(x.id))}</p>`:""}<p class="ziel">${zielText(x.ziel,x.typ)}${l?` · letztes Mal ${l.saetze.map(z=>satzText(z,x.typ)).join(", ")}`:""}</p>
   ${x.mehr?`<p class="mehr">Letztes Mal alles geschafft. Heute eine Stufe mehr.</p>`:!l&&x.typ==="gewicht"?`<p class="mehr">Erstes Mal: Nimm so viel, dass am Ende noch etwa zwei saubere Wiederholungen gehen würden.</p>`:""}</section>
  <ol class="saetze">${x.saetze.map((z,i)=>i===k?`<li class="jetzt"><p>${z.warm?"Aufwärmsatz":`Satz ${x.saetze.slice(0,i+1).filter(q=>!q.warm).length} von ${x.saetze.filter(q=>!q.warm).length}`}</p>${zeit?"":step("kg",z.kg,x.typ==="koerper"?"Zusatzgewicht":"Gewicht",x.typ==="koerper"?"kg extra":"kg")}${step("wdh",z.wdh,zeit?"Sekunden":"Wiederholungen",zeit?"Sek.":"Wdh.")}</li>`
    :`<li class="${z.ok?"ok":""}"><button data-act="satz" data-i="${i}"${z.ok?"":" disabled"}><span>${z.warm?"W":x.saetze.slice(0,i+1).filter(q=>!q.warm).length}</span><b>${satzText(z,x.typ)}</b>${z.ok?ico("haken"):""}</button></li>`).join("")}</ol>
  <div class="satzakt"><button class="link" data-act="satzplus">+ Satz</button>${x.saetze.length>1&&!fertig?`<button class="link" data-act="satzminus">− Satz</button>`:""}${x.typ==="gewicht"&&!x.saetze.some(q=>q.ok||q.warm)?`<button class="link" data-act="warm">+ Aufwärmsatz</button>`:""}<button class="link" data-act="tausch">Gerät besetzt?</button></div>
  <div class="unten">${aktiv.pause?`<div id="pause" class="pause"><i id="pbalken"></i><div><span id="plabel">Pause</span><b id="pzeit">0:00</b></div><button data-act="p30">+30</button><button data-act="phalt">${aktiv.pause.rest!=null?"Weiter":"Stopp"}</button><button data-act="pweg" aria-label="Pause beenden">${ico("zu")}</button></div>`:""}
   ${alles?`<button class="gross" data-act="fertig">Training abschließen</button>`:fertig?`<button class="gross" data-act="next">Nächste Übung</button>`:`<button class="gross" data-act="ok">Satz fertig</button>`}</div>`},

lauf(){
  if(!aktiv||aktiv.art!=="lauf")return SEITEN.heute();
  const z=laufZeit(),ph=laufPhase(z)||{i:aktiv.phasen.length-1,p:aktiv.phasen.at(-1),rest:0,anteil:1},nx=aktiv.phasen[ph.i+1],runden=aktiv.phasen.filter(p=>p.j).length,r=aktiv.phasen.slice(0,ph.i+1).filter(p=>p.j).length;
  return `<header class="tkopf"><button class="rund" data-act="abbruch" aria-label="Lauf beenden">${ico("zu")}</button><b>${esc(aktiv.name)}${aktiv.kurz?" · kurz":""}</b><span class="rund still"></span></header>
  <section class="lauf ${ph.p.j?"schnell":""}">${anim("laufen")}<p>${r?`Runde ${r} von ${runden}`:"Zügig gehen"}</p><h1>${ph.p.n}</h1><div id="lzeit" class="riesig">${uhr(Math.ceil(ph.rest))}</div><div class="lbahn"><i id="lbalken"></i></div><p class="dann">${nx?`Danach: ${nx.n}, ${Math.round(nx.s/60)} Min.`:"Letzter Abschnitt"}</p></section>
  <p class="warn">Druck oder Schmerzen in der Brust, Schwindel, Herzstolpern oder ungewöhnliche Atemnot? Sofort aufhören und erst zum Arzt.</p>
  <div class="unten"><div class="drei"><button data-act="lzur" aria-label="Abschnitt zurück">${ico("zurueck")}</button><button class="gross" data-act="lhalt">${aktiv.laeuft?"Anhalten":"Weiter"}</button><button data-act="lvor" aria-label="Abschnitt überspringen">${ico("weiter")}</button></div><button class="leise" data-act="lende">Lauf beenden und eintragen</button></div>`},

plaene(){
  return kopf("Pläne",`<button class="rund hell" data-act="tneu" aria-label="Neues Training">${ico("plus")}</button>`)+`<p class="lead">Deine Trainings. Alles lässt sich ändern, und du kannst eigene bauen.</p><button class="bauknopf" data-act="baukasten">Workout zusammenstellen lassen</button>
  <ul class="karten">${trainings().map(t=>`<li><button data-act="tedit" data-id="${esc(t.id)}"><h2>${esc(t.name)}</h2><p>${t.art==="lauf"?`Woche ${STUFEN[laufStufe().i].wochen}: ${kurzName(t)}, je 1 Min. gehen`:t.uebungen.map(z=>esc(name(uebung(z.id)))).join(", ")||"Noch leer"}</p><small>${t.plan?"Im Wochenplan":"Nicht im Wochenplan"}</small></button><button class="mini" data-act="start" data-id="${esc(t.id)}">Starten</button></li>`).join("")}</ul>`},

uebungen(){
  const f=filter,m=[...new Set(uebungen().map(u=>u.muskel))],l=uebungen().filter(u=>!f||u.muskel===f);
  return kopf("Übungen",`<button class="rund hell" data-act="uneu" aria-label="Eigene Übung anlegen">${ico("plus")}</button>`)+`<div class="chips" role="group" aria-label="Muskelgruppe"><button data-act="filter" data-f="" aria-pressed="${!f}">Alle</button>${m.map(x=>`<button data-act="filter" data-f="${esc(x)}" aria-pressed="${f===x}">${esc(x)}</button>`).join("")}</div>
  <ul class="raster">${l.map(u=>`<li><button data-act="info" data-id="${esc(u.id)}">${anim(animId(u),"",true)}<b>${esc(u.name)}</b><small>${esc(u.muskel)}${NACH_ID[u.id]?"":" · eigene"}</small></button></li>`).join("")}</ul>`},

kurven(){
  const e=einheiten(),ids=[...new Set(e.filter(x=>x.art==="gym").flatMap(x=>x.uebungen.filter(u=>u.saetze.some(satzOk)).map(u=>u.id)))],hatLauf=e.some(x=>x.art==="lauf");
  if(!e.length)return kopf("Kurven")+`<section class="nix">${anim("beinpresse")}<h2>Noch keine Kurve.</h2><p>Nach deinem ersten Training siehst du hier, wie du stärker wirst.</p><a class="gross" href="#heute">Zum Training</a></section>`;
  if(!kurve||(kurve!=="lauf"&&!ids.includes(kurve))||(kurve==="lauf"&&!hatLauf))kurve=ids[0]||"lauf";
  return kopf("Kurven")+`<label class="wahl"><span>Übung</span><select data-act="kurve">${hatLauf?`<option value="lauf"${kurve==="lauf"?" selected":""}>Laufband</option>`:""}${ids.map(i=>`<option value="${esc(i)}"${kurve===i?" selected":""}>${esc(nameVon(i))}</option>`).join("")}</select></label>
  ${diagramm()}${koerperkarte()}${kalender()}${bestwerte()}<h2>Alle Trainings</h2><ul class="liste">${e.slice(0,mehr).map(zeileEinheit).join("")}</ul>${e.length>mehr?`<button class="leise" data-act="mehr">Mehr anzeigen</button>`:""}`},

konto(){
  const s=einst();
  return kopf("Konto",`<a class="rund" href="#heute" aria-label="Schließen">${ico("zu")}</a>`)+
  (!sb?`<section class="kasten"><h2>Nur auf diesem Gerät</h2><p>Deine Trainings liegen im Browser dieses Geräts.</p></section>`:nutzer?`<section class="kasten"><h2>${esc(nutzer.email)}</h2><p>Deine Trainings sind auf allen Geräten gleich. <span id="stand" class="stand"></span></p><button data-act="abmelden">Abmelden</button></section><div id="einl"></div>`:anmeldung())+
  `<section class="kasten"><h2>Training</h2><label class="feld"><span>Pause zwischen den Sätzen</span><select data-act="epause">${[45,60,75,90,120,150,180].map(p=>`<option value="${p}"${p===s.pause?" selected":""}>${p} Sekunden</option>`).join("")}</select></label>
  <label class="feld"><span>Ziel pro Woche</span><select data-act="eziel">${[1,2,3,4,5,6].map(p=>`<option value="${p}"${p===s.ziel?" selected":""}>${p} ${p===1?"Einheit":"Einheiten"}</option>`).join("")}</select></label>
  <label class="schalter"><input type="checkbox" data-act="eton"${s.ton?" checked":""}><span>Ton, wenn die Pause vorbei ist</span></label></section>
  <section class="kasten"><h2>Deine Daten</h2><div class="reihe"><button data-act="export">Sicherung speichern</button><button data-act="import">Sicherung laden</button><button data-act="vorlagen">Gelöschte Vorlagen zurückholen</button></div><button class="link" data-act="daten">Was wird gespeichert?</button>${nutzer?`<button class="link rot" data-act="kontoweg">Konto und alle Daten löschen</button>`:""}</section>`}
};
let filter="",kurve=null,mehr=12,kModus="kg",punkt=null,kTab="login",code="";
const nameVon=id=>uebung(id)?.name||einheiten().flatMap(e=>e.uebungen||[]).find(u=>u.id===id)?.name||"Übung";
const satzText=(s,typ)=>typ==="zeit"?`${fmt(s.wdh)} Sek.`:typ==="koerper"&&!s.kg?`${fmt(s.wdh)} Wdh.`:`${typ==="koerper"?"+":""}${fmt(s.kg)} kg × ${fmt(s.wdh)}`;
function zeileEinheit(e){const n=e.art==="lauf"?`${fmt(e.lauf.minuten)} Min. gejoggt`:`${e.uebungen.reduce((s,u)=>s+u.saetze.filter(satzOk).length,0)} Sätze`;
  return `<li><button class="zeile" data-act="einheit" data-id="${esc(e.id)}"><span><b>${esc(e.name)}</b><small>${datum(e.start)} · ${n}</small></span><small>${herText(e.start)}</small></button></li>`}

/* ---------- Kurve ---------- */
function reihe(){
  const e=einheiten().slice().reverse();
  if(kurve==="lauf")return {einheit:"Min.",titel:"Minuten gejoggt",p:e.filter(x=>x.art==="lauf").map(x=>({t:x.start,v:x.lauf.minuten,txt:`${fmt(x.lauf.minuten)} Min.`}))};
  const p=[];let typ=uebung(kurve)?.typ;
  e.forEach(x=>{if(x.art!=="gym")return;const u=x.uebungen.find(q=>q.id===kurve),s=u?.saetze.filter(satzOk);if(!s?.length)return;typ=typ||u.typ;
    const best=s.reduce((a,b)=>(typ==="gewicht"?kraft(b)>kraft(a):b.wdh>a.wdh)?b:a),schwer=Math.max(...s.map(z=>z.kg||0));
    p.push({t:x.start,v:typ!=="gewicht"?best.wdh:kModus==="kg"?schwer:+kraft(best).toFixed(1),txt:s.map(z=>satzText(z,typ)).join(", ")})});
  return {typ,einheit:typ==="gewicht"?"kg":typ==="zeit"?"Sek.":"Wdh.",titel:typ==="gewicht"?(kModus==="kg"?"Schwerster Satz":"Kraftwert"):typ==="zeit"?"Längster Satz":"Meiste Wiederholungen",p}}
function diagramm(){
  const r=reihe(),p=r.p,B=360,H=210,l=38,re=16,o=20,u=26;if(!p.length)return "";
  const i=punkt!=null&&p[punkt]?punkt:p.length-1,vs=p.map(q=>q.v);let a=Math.min(...vs),b=Math.max(...vs);const luft=Math.max((b-a)*.2,b*.06,1);a=Math.max(0,a-luft);b+=luft;
  const t0=p[0].t,t1=p.at(-1).t,X=q=>p.length===1?(l+B-re)/2:l+(q.t-t0)/(t1-t0||1)*(B-l-re),Y=v=>H-u-(v-a)/(b-a)*(H-o-u);
  const diff=p.at(-1).v-p[0].v,st=[.5,1,2,2.5,5,10,20,25,50,100,200].find(x=>(b-a)/x<=4)||500,tk=[];for(let v=Math.ceil(a/st)*st;v<=b;v+=st)tk.push(v);
  return `<section class="kurve"><div class="kzahl"><span class="riesig">${fmt(p[i].v)}</span><span>${r.einheit}<small>${r.titel}<br>${datum(p[i].t)}</small></span>${p.length>1?`<b class="${diff>0?"plus":""}">${diff>0?"+":diff<0?"−":"±"}${fmt(Math.abs(diff))} ${r.einheit}<small>seit dem ersten Mal</small></b>`:""}</div>
  <svg viewBox="0 0 ${B} ${H}" role="img" aria-label="${esc(r.titel)} von ${esc(kurve==="lauf"?"Laufband":nameVon(kurve))}: zuerst ${fmt(p[0].v)}, zuletzt ${fmt(p.at(-1).v)} ${r.einheit}">
  ${[...new Set(tk)].map(v=>`<path class="gitter" d="M${l} ${Y(v)}H${B-re}"/><text x="${l-8}" y="${Y(v)+4}" text-anchor="end">${fmt(v)}</text>`).join("")}
  ${p.length>1?`<path class="flaeche" d="M${X(p[0])} ${H-u}${p.map(q=>`L${X(q)} ${Y(q.v)}`).join("")}L${X(p.at(-1))} ${H-u}Z"/><path class="linie" d="M${p.map(q=>`${X(q)} ${Y(q.v)}`).join("L")}"/>`:""}
  ${p.map((q,k)=>`<g data-act="punkt" data-i="${k}"><circle class="ziel" cx="${X(q)}" cy="${Y(q.v)}" r="16"/><circle class="pkt${k===i?" an":""}" cx="${X(q)}" cy="${Y(q.v)}" r="${k===i?6:3.5}"/></g>`).join("")}
  <text x="${l}" y="${H-6}">${p.length>1?datum(t0).slice(4):""}</text><text x="${B-re}" y="${H-6}" text-anchor="end">${datum(t1).slice(4)}</text></svg>
  <p class="ktxt">${esc(p[i].txt)}</p>${p.length===1?`<p class="ktxt">Ab dem zweiten Mal wird daraus eine Kurve.</p>`:""}
  ${r.typ==="gewicht"?`<div class="chips"><button data-act="kmodus" data-m="kg" aria-pressed="${kModus==="kg"}">Gewicht</button><button data-act="kmodus" data-m="kraft" aria-pressed="${kModus==="kraft"}">Kraftwert</button></div>${kModus==="kraft"?`<p class="ktxt">Der Kraftwert schätzt aus Gewicht und Wiederholungen, wie viel du einmal schaffen würdest. So steigt die Kurve auch, wenn du mehr Wiederholungen machst.</p>`:""}`:""}</section>`}

/* Körperkarte, Kalender, Bestwerte */
function koerperkarte(){const m=muskeln(),leer=GRUPPEN.filter(g=>!m[g]),st=v=>v<=0?0:v<4?1:v<8?2:3;
  return `<section><h2>Deine Muskeln</h2><p class="ktxt">Letzte 7 Tage. Je heller, desto mehr Sätze.</p><div class="karte"><div class="leute">${KOERPER.map(([n,t])=>`<figure><svg viewBox="0 0 100 200" role="img" aria-label="${n}">${t.map(([g,d])=>`<path class="m${g?st(m[g]):"k"}" d="${d}"/>`).join("")}</svg><figcaption>${n}</figcaption></figure>`).join("")}</div>
  <ul>${GRUPPEN.map(g=>`<li><i class="m${st(m[g])}"></i>${g}<b>${fmt(m[g])}</b></li>`).join("")}</ul></div>${leer.length?`<p class="ktxt">Noch nicht dran: ${leer.join(", ")}.</p>`:`<p class="ktxt">Alles war dran.</p>`}</section>`}
function kalender(){const e=einheiten(),W=16,s=wochenstart(Date.now());s.setDate(s.getDate()-(W-1)*7);const zaehl={};e.forEach(x=>{const k=tagNull(x.start).getTime();zaehl[k]=(zaehl[k]||0)+1});
  let serie=0;for(let w=0;;w++){const a=wochenstart(Date.now());a.setDate(a.getDate()-7*w);const b=new Date(a);b.setDate(b.getDate()+7);const n=e.filter(x=>x.start>=a&&x.start<b).length;if(n)serie++;else if(w)break;if(w>520)break}
  let z="";for(let i=0;i<W*7;i++){const d=new Date(s);d.setDate(d.getDate()+i);const n=zaehl[d.getTime()]||0;z+=`<i class="${d>Date.now()?"zu":n?"an":""}"></i>`}
  return `<section><h2>Dranbleiben</h2><p class="ktxt">${serie>1?`${serie} Wochen in Folge trainiert.`:"Die letzten 16 Wochen."}</p><div class="kal" role="img" aria-label="Trainingstage der letzten 16 Wochen">${z}</div></section>`}
function bestwerte(){const b={};einheiten().forEach(e=>(e.uebungen||[]).forEach(u=>u.saetze.filter(satzOk).forEach(s=>{const w=u.typ==="gewicht"?kraft(s):s.wdh+(s.kg||0)/100;if(!b[u.id]||w>b[u.id].w)b[u.id]={w,s,typ:u.typ,t:e.start}})));const l=Object.entries(b).sort((x,y)=>y[1].t-x[1].t);
  return l.length?`<details><summary><h2>Bestwerte</h2></summary><ul class="liste">${l.map(([id,x])=>`<li><button class="zeile" data-act="zurkurve" data-id="${esc(id)}"><span><b>${esc(nameVon(id))}</b><small>${datum(x.t)}</small></span><b>${satzText(x.s,x.typ)}</b></button></li>`).join("")}</ul></details>`:""}

/* ---------- Konto ---------- */
const anmeldung=()=>`<section class="kasten"><h2>${kTab==="neu"?"Konto erstellen":"Anmelden"}</h2><p>${kTab==="neu"?"Forge ist privat. Du brauchst einen Einladungscode.":"Dann sind deine Trainings auf allen Geräten gleich. Was du schon eingetragen hast, kommt mit."}</p>
  <form id="kform" novalidate>${kTab==="neu"?`<label class="feld"><span>Einladungscode</span><input id="kcode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" value="${esc(code)}"></label>`:""}
  <label class="feld"><span>E-Mail</span><input id="kmail" type="email" autocomplete="email" autocapitalize="off"></label><label class="feld"><span>Passwort${kTab==="neu"?" (mindestens 8 Zeichen)":""}</span><input id="kpw" type="password" autocomplete="${kTab==="neu"?"new-password":"current-password"}"></label>
  <p class="fehler" id="kerr" role="alert" hidden></p><button class="gross" type="submit">${kTab==="neu"?"Konto erstellen":"Anmelden"}</button></form>
  <button class="link" data-act="ktab">${kTab==="neu"?"Ich habe schon ein Konto":"Ich habe einen Einladungscode"}</button></section>`;
const kfehler=e=>{const m=String(e?.message||e).toLowerCase();return m.includes("invalid login")?"E-Mail oder Passwort stimmt nicht.":m.includes("database error")||m.includes("forge_einladung")?"Der Einladungscode stimmt nicht, ist abgelaufen oder schon benutzt.":m.includes("already registered")?"Diese E-Mail hat schon ein Konto.":m.includes("rate limit")||m.includes("too many")?"Zu viele Versuche. Warte ein paar Minuten.":m.includes("password")?"Das Passwort ist zu kurz oder zu einfach.":m.includes("fetch")||m.includes("network")?"Keine Verbindung. Versuch es mit Internet noch mal.":"Das hat nicht geklappt. Versuch es noch mal."};
document.addEventListener("submit",async ev=>{
  ev.preventDefault();if(ev.target.id!=="kform")return;
  const mail=$("#kmail").value.trim(),pw=$("#kpw").value,err=t=>{const e=$("#kerr");if(e){e.hidden=false;e.textContent=t}},b=$("#kform .gross");
  if(!/.+@.+\..+/.test(mail))return err("Bitte gib deine E-Mail ein.");if(pw.length<8&&kTab==="neu")return err("Das Passwort braucht mindestens 8 Zeichen.");
  b.disabled=true;
  try{
    if(kTab==="neu"){const c=$("#kcode").value.toUpperCase().replace(/[^A-Z0-9]/g,"");if(c.length!==8){b.disabled=false;return err("Der Einladungscode hat 8 Zeichen.")}
      const {data,error}=await sb.auth.signUp({email:mail,password:pw,options:{data:{einladung:c}}});if(error)throw error;if(!data.session)toast("Schau in deine Mails und bestätige das Konto")}
    else{const {error}=await sb.auth.signInWithPassword({email:mail,password:pw});if(error)throw error}
    toast("Angemeldet")
  }catch(e){err(kfehler(e))}
  if(b.isConnected)b.disabled=false});
async function einladungenZeigen(){
  const box=$("#einl");if(!box||!nutzer)return;
  try{const {data:darf}=await sb.rpc("ist_betreiber");if(!darf||!box.isConnected)return;
    const {data}=await sb.from("einladungen").select("code,notiz,gueltig_bis,benutzt_am").is("widerrufen_am",null).order("erstellt_am",{ascending:false}).limit(20);
    if(!box.isConnected)return;
    box.innerHTML=`<section class="kasten"><h2>Familie und Freunde einladen</h2><p>Jeder Code gilt einmal und 7 Tage lang. Jeder sieht nur seine eigenen Trainings.</p><label class="feld"><span>Für wen?</span><input id="enotiz" maxlength="40" autocomplete="off"></label><button class="gross" data-act="enew">Code erstellen</button>
    ${data?.length?`<ul class="liste">${data.map(x=>{const alt=new Date(x.gueltig_bis)<new Date();return `<li><div class="zeile"><span><b>${esc(x.code.slice(0,4)+"-"+x.code.slice(4))}</b><small>${esc(x.notiz||"ohne Namen")} · ${x.benutzt_am?"benutzt":alt?"abgelaufen":"offen"}</small></span>${!x.benutzt_am&&!alt?`<span class="reihe"><button data-act="eteil" data-c="${esc(x.code)}">Teilen</button><button data-act="eweg" data-c="${esc(x.code)}">Zurückziehen</button></span>`:""}</div></li>`}).join("")}</ul>`:""}</section>`;
  }catch(e){}}
async function codeTeilen(c){const text=`Ich lade dich zu Forge ein, meiner Trainings-App. Dein Code: ${c.slice(0,4)}-${c.slice(4)}. Hier registrieren: ${location.origin+location.pathname}?code=${c}#konto`;
  if(navigator.share&&matchMedia("(pointer:coarse)").matches){navigator.share({text}).catch(()=>{});return}
  try{await navigator.clipboard.writeText(text);toast("Einladung kopiert")}catch(e){blatt("Einladung",`<textarea rows="5" readonly>${esc(text)}</textarea>`)}}

/* ---------- Blätter (Dialoge) ---------- */
let vorher=null,entwurf=null;
const blattOffen=()=>$("#blatt").open;
function blatt(titel,html){const d=$("#blatt");if(!d.open)vorher=document.activeElement;d.innerHTML=`<div class="bkopf"><h2>${esc(titel)}</h2><button class="rund" data-act="bzu" aria-label="Schließen">${ico("zu")}</button></div><div class="binh">${html}</div>`;if(!d.open)d.showModal();d.scrollTop=0}
function blattZu(){const d=$("#blatt");if(d.open)d.close()}
$("#blatt").addEventListener("close",()=>{entwurf=null;$("#blatt").innerHTML="";if(vorher?.isConnected)vorher.focus({preventScroll:true})});
$("#blatt").addEventListener("click",e=>{if(e.target===$("#blatt"))blattZu()});
let tt=0;function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("an");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("an"),2600)}

function uebungInfo(id){const u=uebung(id);if(!u)return;const l=letzteSaetze(id);
  blatt(u.name,`${anim(animId(u),"breit")}<p class="tipp">${esc(u.tipp||"Kein Hinweis hinterlegt.")}</p><p class="ktxt">${esc(u.muskel)}${l?` · zuletzt ${herText(l.start)}: ${l.saetze.map(s=>satzText(s,u.typ)).join(", ")}`:""}</p><label class="feld"><span>Deine Notiz, zum Beispiel die Sitzhöhe</span><input id="unotiz" maxlength="120" autocomplete="off" value="${esc(notiz(id))}"></label><button data-act="notiz" data-id="${esc(id)}">Notiz speichern</button>${seite().v==="training"?"":`<div class="reihe">${l?`<button data-act="zurkurve" data-id="${esc(id)}">Kurve ansehen</button>`:""}<button data-act="uedit" data-id="${esc(id)}">Bearbeiten</button></div>`}`)}
function uebungForm(id){
  const u=id?uebung(id):{name:"",muskel:"Beine",typ:"gewicht",schritt:2.5,start:10,tipp:"",anim:""};
  const M=["Beine","Brust","Rücken","Schultern","Arme","Bauch","Ausdauer"];
  blatt(id?"Übung bearbeiten":"Eigene Übung",`<label class="feld"><span>Name</span><input id="uname" maxlength="60" value="${esc(u.name)}" autocomplete="off"></label>
  <div class="zwei"><label class="feld"><span>Muskeln</span><select id="umuskel">${M.map(m=>`<option${m===u.muskel?" selected":""}>${m}</option>`).join("")}</select></label>
  <label class="feld"><span>Was zählt?</span><select id="utyp">${[["gewicht","Gewicht"],["koerper","Körpergewicht"],["zeit","Sekunden"]].map(([v,t])=>`<option value="${v}"${v===u.typ?" selected":""}>${t}</option>`).join("")}</select></label></div>
  <div class="zwei"><label class="feld"><span>Startwert (kg)</span><input id="ustart" inputmode="decimal" value="${fmt(u.start??0)}"></label><label class="feld"><span>Kleinste Stufe</span><input id="uschritt" inputmode="decimal" value="${fmt(u.schritt??2.5)}"></label></div>
  ${NACH_ID[u.id]?"":`<label class="feld"><span>Bewegung wie bei</span><select id="uanim" data-act="uanim"><option value="">Keine Animation</option>${UEBUNGEN.map(x=>`<option value="${x.id}"${x.id===u.anim?" selected":""}>${esc(x.name)}</option>`).join("")}</select></label><div id="uvor">${u.anim?anim(u.anim):""}</div>`}
  <label class="feld"><span>Hinweis zur Ausführung</span><textarea id="utipp" rows="3" maxlength="400">${esc(u.tipp||"")}</textarea></label>
  <button class="gross" data-act="usave" data-id="${esc(id||"")}">Speichern</button>${id?`<button class="link rot" data-act="uweg" data-id="${esc(id)}">Übung löschen</button>`:""}`)}
function trainingForm(){
  const t=entwurf,l=t.art==="lauf";
  blatt(t.neu?"Neues Training":"Training bearbeiten",`<label class="feld"><span>Name</span><input id="tname" maxlength="40" value="${esc(t.name)}" autocomplete="off"></label>
  <label class="schalter"><input type="checkbox" id="tplan"${t.plan?" checked":""}><span>Im Wochenplan vorschlagen</span></label>
  ${l?`<p class="tipp">Forge steigert die Läufe selbst: Nach zwei geschafften Läufen kommt die nächste Stufe. War es zu schwer, bleibt die Stufe.</p><ul class="stufen">${STUFEN.map((s,i)=>`<li class="${i===laufStufe().i?"da":""}"><b>Woche ${s.wochen}</b><span>${s.runden} × ${s.joggen} Min. joggen, 1 Min. gehen</span></li>`).join("")}</ul>`
  :`<ul class="bauen">${t.uebungen.map((z,i)=>{const u=uebung(z.id);return `<li><div class="bzeile"><b>${esc(name(u))}</b><span><button data-act="bhoch" data-i="${i}" aria-label="Nach oben"${i?"":" disabled"}>${ico("hoch")}</button><button data-act="brunter" data-i="${i}" aria-label="Nach unten"${i<t.uebungen.length-1?"":" disabled"}>${ico("runter")}</button><button data-act="bweg" data-i="${i}" aria-label="Entfernen">${ico("zu")}</button></span></div>
   <div class="bziel">${[["saetze","Sätze"],["von","von"],["bis",u?.typ==="zeit"?"bis Sek.":"bis Wdh."]].map(([f,n])=>`<label><input inputmode="numeric" data-ziel="${f}" data-i="${i}" value="${z[f]}" aria-label="${n}"><span>${n}</span></label>`).join("")}</div></li>`}).join("")}</ul><button data-act="bplus">+ Übung hinzufügen</button>`}
  <button class="gross" data-act="tsave">Speichern</button>${t.neu?"":`<button class="link rot" data-act="tweg">Training löschen</button>`}`)}
function entwurfLesen(){if(!entwurf||!$("#tname"))return;entwurf.name=$("#tname").value;entwurf.plan=$("#tplan").checked;
  document.querySelectorAll("#blatt [data-ziel]").forEach(e=>{const v=Math.round(zahl(e.value)??0);entwurf.uebungen[+e.dataset.i][e.dataset.ziel]=grenze(v,1,e.dataset.ziel==="saetze"?10:600)})}
function auswahl(ziel){blatt("Übung wählen",`<ul class="liste">${uebungen().map(u=>`<li><button class="zeile" data-act="${ziel}" data-id="${esc(u.id)}">${anim(animId(u),"thumb",true)}<span><b>${esc(u.name)}</b><small>${esc(u.muskel)}</small></span></button></li>`).join("")}</ul>`)}
function einheitInfo(id){const e=hole("einheit",id);if(!e)return;
  blatt(e.name,`<p class="ktxt">${datum(e.start)}${e.ende?` · ${Math.max(1,Math.round((e.ende-e.start)/60000))} Minuten`:""}${e.kurz?" · Kurzversion":""}</p>${e.art==="lauf"?`<label class="feld"><span>Minuten gejoggt</span><input id="eminuten" inputmode="decimal" value="${fmt(e.lauf.minuten)}"></label>`:
  e.uebungen.filter(u=>u.saetze.some(satzOk)).map(u=>`<div class="ekorr"><b>${esc(u.name)}</b>${u.saetze.map((s,j)=>satzOk(s)?`<div>${u.typ==="zeit"?"":`<label><input inputmode="decimal" data-ek="${esc(u.id)}|${j}|kg" value="${fmt(s.kg??0)}" aria-label="Gewicht"><span>kg</span></label>`}<label><input inputmode="decimal" data-ek="${esc(u.id)}|${j}|wdh" value="${fmt(s.wdh)}" aria-label="${u.typ==="zeit"?"Sekunden":"Wiederholungen"}"><span>${u.typ==="zeit"?"Sek.":"Wdh."}</span></label></div>`:"").join("")}</div>`).join("")}
  <button class="gross" data-act="esave" data-id="${esc(id)}">Speichern</button><button class="link rot" data-act="eloesch" data-id="${esc(id)}">Training löschen</button>`)}
function laufEnde(){
  const z=laufZeit();let s=0,j=0;aktiv.phasen.forEach(p=>{const d=grenze(z-s,0,p.s);if(p.j)j+=d;s+=p.s});if(aktiv.laeuft){aktiv.vorher=z;aktiv.laeuft=false;aktivSichern()}
  blatt("Lauf eintragen",`<label class="feld"><span>Minuten gejoggt (ohne Gehpausen)</span><input id="lmin" inputmode="decimal" value="${fmt(Math.round(j/30)/2)}"></label><p>Wie war's?</p><div class="reihe zweier"><button class="gross" data-act="lsave" data-schwer="">Hat gepasst</button><button data-act="lsave" data-schwer="1">Zu schwer</button></div><p class="ktxt">Bei „Zu schwer“ bleibst du auf dieser Stufe.</p>`)}
function abschluss(){
  const e={id:aktiv.id,trainingId:aktiv.trainingId,name:aktiv.name,art:"gym",kurz:aktiv.kurz,start:aktiv.start,ende:Date.now(),uebungen:aktiv.uebungen.map(({mehr,...u})=>({...u,saetze:u.saetze.filter(s=>s.ok&&s.wdh!=null)})).filter(u=>u.saetze.some(satzOk))};
  if(!e.uebungen.length){aktiv=null;aktivSichern();geh("heute");return}
  const rek=e.uebungen.filter(u=>{const alt=einheiten().flatMap(x=>(x.uebungen||[]).filter(q=>q.id===u.id).flatMap(q=>q.saetze.filter(satzOk)));if(!alt.length)return false;const w=s=>u.typ==="gewicht"?kraft(s):s.wdh+(s.kg||0);return Math.max(...u.saetze.map(w))>Math.max(...alt.map(w))});
  setze("einheit",e.id,e);aktiv=null;aktivSichern();wachbleiben();geh("heute");
  const n=einheiten().filter(x=>x.start>=wochenstart(Date.now())).length;
  blatt("Geschafft.",`<p class="riesig">${e.uebungen.reduce((s,u)=>s+u.saetze.filter(satzOk).length,0)} <small>Sätze in ${Math.max(1,Math.round((e.ende-e.start)/60000))} Minuten</small></p><p class="tipp">Das war Einheit ${n} diese Woche.</p>${rek.length?`<p class="mehr">Neuer Bestwert: ${rek.map(u=>esc(u.name)).join(", ")}</p>`:""}<button class="gross" data-act="bzu">Fertig</button>`)}

/* ---------- Aktionen ---------- */
const akt=()=>{const x=aktiv.uebungen[aktiv.i];return {x,k:x.saetze.findIndex(s=>!s.ok)}};
function feldSetzen(f,v){const {x,k}=akt();if(k<0)return;x.saetze[k][f]=grenze(v,0,f==="kg"?999:x.typ==="zeit"?3600:200);aktivSichern();const e=$("#in-"+f);if(e&&document.activeElement!==e)e.value=fmt(x.saetze[k][f])}
const schrittVon=(x,f)=>f==="kg"?uebung(x.id)?.schritt||2.5:x.typ==="zeit"?5:1;
const A={
 start:d=>trainingStart(d.id),kurz:d=>trainingStart(d.id,true),
 wahl(d){const t=training(d.id);blatt(t.name,`<p class="tipp">${t.art==="lauf"?"5 Minuten zügig gehen, "+kurzName(t)+" mit je 1 Min. gehen, 5 Minuten auslaufen.":t.uebungen.map(z=>esc(name(uebung(z.id)))).join(", ")}</p><button class="gross" data-act="start" data-id="${esc(t.id)}">Training starten</button><button class="leise" data-act="kurz" data-id="${esc(t.id)}">${t.art==="lauf"?"Nur 15 Minuten":"Nur 3 Übungen"}</button>`)},
 offen:d=>geh(d.z),neustart(d){aktiv=null;letztePhase=null;aktivSichern();blattZu();trainingStart(d.id,!!d.kurz)},
 minus(d){const {x,k}=akt();feldSetzen(d.feld,(x.saetze[k][d.feld]||0)-schrittVon(x,d.feld))},plus(d){const {x,k}=akt();feldSetzen(d.feld,(x.saetze[k][d.feld]||0)+schrittVon(x,d.feld))},
 ok(){tonFrei();const {x,k}=akt();if(k<0)return;const s=x.saetze[k];if(!s.wdh){toast(x.typ==="zeit"?"Trag die Sekunden ein":"Trag die Wiederholungen ein");return}
  s.ok=true;const nx=x.saetze[k+1];if(s.kg!=null&&!s.warm)x.saetze.slice(k+1).forEach(z=>{if(!z.ok)z.kg=s.kg});
  if(aktiv.uebungen.every(q=>q.saetze.every(z=>z.ok)))aktiv.pause=null;else pauseStart();
  if(!nx&&x.saetze.every(z=>z.ok)){const n=aktiv.uebungen.findIndex(q=>q.saetze.some(z=>!z.ok));if(n>=0)aktiv.i=n}
  aktivSichern();zeige(true)},
 satz(d){const {x}=akt();x.saetze[+d.i].ok=false;const s=x.saetze.splice(+d.i,1)[0],k=x.saetze.findIndex(z=>!z.ok);x.saetze.splice(k<0?x.saetze.length:k,0,s);aktivSichern();zeige(true)},
warm(){const {x}=akt(),s=x.saetze[0],sch=uebung(x.id)?.schritt||2.5;x.saetze.unshift({kg:Math.max(0,Math.round(s.kg/2/sch)*sch),wdh:10,ok:false,warm:true});aktivSichern();zeige(true)},
 tausch(){const {x}=akt(),m=uebung(x.id)?.muskel,da=aktiv.uebungen.map(q=>q.id),l=uebungen().filter(u=>u.muskel===m&&!da.includes(u.id));
  blatt("Gerät besetzt?",`${aktiv.uebungen.some((q,i)=>i!==aktiv.i&&q.saetze.some(s=>!s.ok))?`<button data-act="spaeterdran">Später machen, erst die nächste Übung</button>`:""}${l.length?`<p class="tipp">Oder nimm dafür eine andere Übung für ${esc(m)}:</p><ul class="liste">${l.map(u=>`<li><button class="zeile" data-act="tauschok" data-id="${esc(u.id)}">${anim(animId(u),"thumb",true)}<span><b>${esc(u.name)}</b><small>${Object.fromEntries(GERAETE)[geraetVon(u)]}</small></span></button></li>`).join("")}</ul>`:""}`)},
 spaeterdran(){const q=aktiv.uebungen.splice(aktiv.i,1)[0];aktiv.uebungen.push(q);const n=aktiv.uebungen.findIndex(z=>z.saetze.some(s=>!s.ok));aktiv.i=Math.max(0,n);aktivSichern();blattZu();zeige()},
 tauschok(d){const {x}=akt(),u=uebung(d.id),zeit=u.typ==="zeit",z=zeit===(x.typ==="zeit")?x.ziel:zeit?{saetze:x.ziel.saetze,von:30,bis:45}:{saetze:x.ziel.saetze,von:8,bis:12},neu=neueUebung({id:d.id,...z}),fertig=x.saetze.filter(s=>s.ok);
  if(fertig.some(satzOk)){const rest=x.saetze.filter(s=>!s.ok&&!s.warm).length;x.saetze=fertig;neu.saetze=neu.saetze.slice(0,Math.max(1,rest));aktiv.uebungen.splice(++aktiv.i,0,neu)}else aktiv.uebungen[aktiv.i]=neu;aktivSichern();blattZu();zeige()},
 notiz(d){const t=$("#unotiz").value.trim();setze("einst","n-"+d.id,{text:t},!t);blattZu();zeige(true);toast("Notiz gespeichert")},
 baukasten(){bk=bk||{g:["maschine"],m:[]};baukasten()},bk(d){const l=bk[d.k],i=l.indexOf(d.v);i<0?l.push(d.v):l.splice(i,1);baukasten()},
 bkbauen(){const pool=uebungen().filter(u=>bk.g.includes(geraetVon(u))),m=bk.m.length?bk.m:GRUPPEN,je=Object.fromEntries(m.map(g=>[g,misch(pool.filter(u=>u.muskel===g))])),l=[];
  for(let k=0;k<4&&l.length<6;k++)for(const g of m)if(l.length<6&&je[g][k])l.push(je[g][k]);
  if(!l.length){toast("Dafür gibt es keine passende Übung. Wähl mehr Geräte aus.");return}
  entwurf={id:"t-"+uid(),neu:true,name:bk.m.length&&bk.m.length<4?bk.m.join(" und "):"Ganzkörper",art:"gym",plan:false,ort:"",uebungen:l.map(u=>u.typ==="zeit"?{id:u.id,saetze:3,von:30,bis:45}:{id:u.id,saetze:3,von:8,bis:12})};trainingForm()},
 satzplus(){const {x}=akt(),l=x.saetze.at(-1);x.saetze.push({kg:l.kg,wdh:l.wdh,ok:false});aktivSichern();zeige(true)},
 satzminus(){const {x}=akt();const i=x.saetze.findLastIndex(s=>!s.ok);if(i>=0&&x.saetze.length>1)x.saetze.splice(i,1);aktivSichern();zeige(true)},
 spring(d){aktiv.i=+d.i;aktivSichern();blattZu();zeige(true)},next(){const n=aktiv.uebungen.findIndex(q=>q.saetze.some(z=>!z.ok));aktiv.i=n<0?aktiv.i:n;aktivSichern();zeige(true)},
 tliste(){blatt("Übungen",`<ul class="liste">${aktiv.uebungen.map((q,i)=>`<li><button class="zeile" data-act="spring" data-i="${i}">${anim(animId(uebung(q.id)),"thumb",true)}<span><b>${esc(q.name)}</b><small>${q.saetze.filter(s=>s.ok).length} von ${q.saetze.length} Sätzen</small></span></button></li>`).join("")}</ul><button data-act="dazu">+ Übung dazunehmen</button>`)},
 dazu:()=>auswahl("dazuok"),dazuok(d){aktiv.uebungen.push(neueUebung({id:d.id,saetze:3,...(uebung(d.id).typ==="zeit"?{von:30,bis:45}:{von:8,bis:12})}));aktiv.i=aktiv.uebungen.length-1;aktivSichern();blattZu();zeige(true)},
 p30(){const p=aktiv.pause;if(p.rest!=null)p.rest+=30;else p.ende=Math.max(p.ende,Date.now())+30000;p.dauer=Math.max(p.dauer,pauseRest());p.fertig=false;aktivSichern();tick()},
 phalt(){const p=aktiv.pause;if(p.rest!=null){p.ende=Date.now()+p.rest*1000;p.rest=null}else{const r=pauseRest();if(r<=0){aktiv.pause=null}else p.rest=r}aktivSichern();zeige(true)},
 pweg(){aktiv.pause=null;aktivSichern();zeige(true)},fertig:abschluss,
 abbruch(){const n=aktiv.art==="gym"?aktiv.uebungen.reduce((s,u)=>s+u.saetze.filter(satzOk).length,0):0;blatt("Training beenden?",`${aktiv.art==="lauf"?`<button class="gross" data-act="lende">Eintragen und beenden</button>`:n?`<button class="gross" data-act="fertig">${n} ${n===1?"Satz":"Sätze"} speichern</button>`:""}<button data-act="spaeter">Später weitermachen</button><button class="link rot" data-act="verwerfen">Verwerfen</button>`)},
 spaeter(){blattZu();geh("heute")},verwerfen(){aktiv=null;letztePhase=null;aktivSichern();wachbleiben();blattZu();geh("heute")},
 lhalt(){tonFrei();if(aktiv.laeuft){aktiv.vorher=laufZeit();aktiv.laeuft=false}else{aktiv.seit=Date.now();aktiv.laeuft=true}aktivSichern();zeige(true)},
 lvor(){lspring(1)},lzur(){lspring(-1)},lende:()=>laufEnde(),
 lsave(d){const m=zahl($("#lmin").value);if(m==null||m<0||m>600){toast("Trag die Minuten als Zahl ein");return}
  setze("einheit",aktiv.id,{id:aktiv.id,trainingId:aktiv.trainingId,name:aktiv.name,art:"lauf",kurz:aktiv.kurz,start:aktiv.start,ende:Date.now(),lauf:{minuten:m,stufe:aktiv.stufe,schwer:!!d.schwer}});
  aktiv=null;letztePhase=null;aktivSichern();wachbleiben();blattZu();geh("heute");toast("Lauf eingetragen")},
 info:d=>uebungInfo(d.id),filter(d){filter=d.f;zeige(true)},uneu:()=>uebungForm(),uedit:d=>uebungForm(d.id),
 usave(d){const n=$("#uname").value.trim();if(!n){toast("Gib der Übung einen Namen");$("#uname").focus();return}
  const id=d.id||"e-"+uid(),alt=uebung(id)||{};setze("uebung",id,{id,name:n,muskel:$("#umuskel").value,typ:$("#utyp").value,start:grenze(zahl($("#ustart").value)??0,0,500),schritt:grenze(zahl($("#uschritt").value)??2.5,.25,50),tipp:$("#utipp").value.trim(),anim:$("#uanim")?$("#uanim").value:alt.anim||""});
  if(entwurf&&entwurf.wartet){const e=entwurf;blattZu();entwurf=e}else blattZu();zeige(true);toast("Gespeichert")},
 uweg(d){sicher("Übung löschen?","Deine bisherigen Einträge und die Kurve bleiben erhalten.",()=>{setze("uebung",d.id,null,true);trainings().forEach(t=>{if(t.uebungen.some(z=>z.id===d.id))setze("training",t.id,{...t,uebungen:t.uebungen.filter(z=>z.id!==d.id)})});blattZu();zeige(true)})},
 tneu(){entwurf={id:"t-"+uid(),neu:true,name:"",art:"gym",plan:true,ort:"",uebungen:[]};trainingForm()},tedit(d){entwurf=structuredClone(training(d.id));trainingForm()},
 bhoch(d){entwurfLesen();const l=entwurf.uebungen,i=+d.i;[l[i-1],l[i]]=[l[i],l[i-1]];trainingForm()},brunter(d){entwurfLesen();const l=entwurf.uebungen,i=+d.i;[l[i+1],l[i]]=[l[i],l[i+1]];trainingForm()},bweg(d){entwurfLesen();entwurf.uebungen.splice(+d.i,1);trainingForm()},
 bplus(){entwurfLesen();auswahl("bok")},bok(d){const z=uebung(d.id).typ==="zeit";if(entwurf.uebungen.some(x=>x.id===d.id))toast("Die Übung ist schon drin");else entwurf.uebungen.push({id:d.id,saetze:3,von:z?30:8,bis:z?45:12});trainingForm()},
 tsave(){entwurfLesen();const t=entwurf;t.name=t.name.trim();if(!t.name){toast("Gib dem Training einen Namen");$("#tname").focus();return}if(t.art==="gym"&&!t.uebungen.length){toast("Füge mindestens eine Übung hinzu");return}
  t.uebungen.forEach(z=>{if(z.bis<z.von)[z.von,z.bis]=[z.bis,z.von]});delete t.neu;setze("training",t.id,t);blattZu();zeige(true);toast("Gespeichert")},
 tweg(){const id=entwurf.id;sicher("Training löschen?","Deine bisherigen Einträge bleiben erhalten.",()=>{setze("training",id,null,true);blattZu();zeige(true)})},
 punkt(d){punkt=+d.i;zeige(true)},kmodus(d){kModus=d.m;zeige(true)},mehr(){mehr+=20;zeige(true)},zurkurve(d){kurve=d.id;punkt=null;blattZu();geh("kurven")},
 einheit:d=>einheitInfo(d.id),esave(d){const e=structuredClone(hole("einheit",d.id));let gut=true;if(e.art==="lauf"){const m=zahl($("#eminuten").value);if(m==null)gut=false;else e.lauf.minuten=grenze(m,0,600)}
  document.querySelectorAll("#blatt [data-ek]").forEach(i=>{const [u,j,f]=i.dataset.ek.split("|"),v=zahl(i.value);if(v==null)gut=false;else e.uebungen.find(q=>q.id===u).saetze[+j][f]=grenze(v,0,3600)});if(!gut){toast("Bitte nur Zahlen eintragen");return}setze("einheit",e.id,e);blattZu();zeige(true);toast("Gespeichert")},
 eloesch(d){sicher("Dieses Training löschen?","Es verschwindet auch aus den Kurven.",()=>{setze("einheit",d.id,null,true);blattZu();zeige(true)})},
 ktab(){kTab=kTab==="neu"?"login":"neu";zeige(true)},
 async abmelden(){if(ausstehend.size){await senden();if(ausstehend.size){sicher("Trotzdem abmelden?",`${ausstehend.size} Änderungen sind noch nicht gespeichert und gehen verloren.`,abmelden);return}}abmelden()},
 async enew(){const {data,error}=await sb.rpc("einladung_erzeugen",{p_notiz:$("#enotiz").value.trim()||null});if(error){toast("Der Code konnte nicht erstellt werden");return}await einladungenZeigen();codeTeilen((Array.isArray(data)?data[0]:data).code)},
 eteil:d=>codeTeilen(d.c),async eweg(d){const {error}=await sb.rpc("einladung_widerrufen",{p_code:d.c});toast(error?"Das hat nicht geklappt":"Code zurückgezogen");einladungenZeigen()},
 export(){const b=new Blob([JSON.stringify({app:"forge",v:1,items:Object.values(items).filter(x=>!x.weg)},null,1)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="forge-sicherung.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)},
 import(){$("#datei").click()},
 vorlagen(){let n=0;Object.values(items).forEach(x=>{if(!x.weg)return;const v=x.art==="uebung"?NACH_ID[x.id.slice(7)]:x.art==="training"?VORLAGEN.find(t=>t.id===x.id.slice(9)):null;if(!v)return;const {a,b,fest,bew,akt,front,tempo,geraet,neben,...rein}=v;setze(x.art,v.id,structuredClone(rein));n++});toast(n?`${n} zurückgeholt`:"Es fehlt keine Vorlage");zeige(true)},
 daten(){blatt("Was wird gespeichert?",`<p class="tipp">Nur, was du einträgst: Trainings, Gewichte, Wiederholungen, Minuten und deine Einstellungen. Mit Konto kommen E-Mail und verschlüsseltes Passwort dazu.</p><p class="tipp">Die Daten liegen bei Supabase in Stockholm, also in der EU. Andere Nutzer sehen sie nicht. Der Betreiber der App könnte sie als Verwalter der Datenbank technisch einsehen.</p><p class="tipp">Die Seite selbst kommt von GitHub Pages. Es gibt kein Tracking und keine Werbung. Konto und Daten kannst du jederzeit löschen.</p>`)},
 kontoweg(){sicher("Konto löschen?","Alle Trainings werden endgültig gelöscht, auf allen Geräten. Das lässt sich nicht rückgängig machen.",async()=>{const {error}=await sb.rpc("konto_loeschen");if(error){toast("Das hat nicht geklappt. Bist du online?");return}await sb.auth.signOut({scope:"local"}).catch(()=>{});geraetLeeren();nutzer=null;blattZu();geh("heute");toast("Konto gelöscht")})},
 bzu:blattZu,ja(){const f=jaFn;jaFn=null;f&&f()}
};
async function abmelden(){await sb.auth.signOut({scope:"local"}).catch(()=>{});nutzer=null;geraetLeeren();blattZu();geh("heute");toast("Abgemeldet")}
let bk=null;const misch=l=>l.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
function baukasten(){const e=entwurf,c=(k,v,t)=>`<button data-act="bk" data-k="${k}" data-v="${v}" aria-pressed="${bk[k].includes(v)}">${t}</button>`;blatt("Workout zusammenstellen",`<p>Was hast du da?</p><div class="chips um">${GERAETE.map(([v,t])=>c("g",v,t)).join("")}</div><p>Was willst du trainieren?</p><div class="chips um">${GRUPPEN.map(g=>c("m",g,g)).join("")}</div><p class="ktxt">Nichts gewählt heißt Ganzkörper. Du kannst danach noch alles ändern.</p><button class="gross" data-act="bkbauen">Workout bauen</button>`);entwurf=e}
let jaFn=null;function sicher(t,txt,fn){jaFn=fn;const e=entwurf;blatt(t,`<p class="tipp">${esc(txt)}</p><div class="reihe zweier"><button class="gefahr" data-act="ja">Ja, löschen</button><button data-act="bzu">Abbrechen</button></div>`);entwurf=e}
function lspring(r){const z=laufZeit(),ph=laufPhase(z);if(!ph)return;const st=aktiv.phasen.slice(0,ph.i).reduce((s,p)=>s+p.s,0);let ziel=r>0?st+ph.p.s:(z-st>4||!ph.i)?st:st-aktiv.phasen[ph.i-1].s;aktiv.vorher=ziel;aktiv.seit=Date.now();letztePhase=null;aktivSichern();if(laufPhase(ziel))zeige(true);else laufEnde()}
document.addEventListener("click",e=>{const b=e.target.closest("[data-act]");if(!b||b.disabled||["SELECT","INPUT"].includes(b.tagName))return;const f=A[b.dataset.act];if(f)f(b.dataset)});
document.addEventListener("change",e=>{const t=e.target,a=t.dataset.act;
  if(a==="kurve"){kurve=t.value;punkt=null;zeige(true)}else if(a==="epause")setzeEinst({pause:+t.value});else if(a==="eziel")setzeEinst({ziel:+t.value});else if(a==="eton"){setzeEinst({ton:t.checked});tonFrei();if(t.checked)ton(1)}
  else if(a==="uanim")$("#uvor").innerHTML=t.value?anim(t.value):"";
  else if(t.id==="datei")importieren(t)});
document.addEventListener("input",e=>{const f=e.target.dataset.feld;if(f&&aktiv?.art==="gym"){const v=zahl(e.target.value);if(v!=null)feldSetzen(f,f==="wdh"?Math.round(v):v)}});
document.addEventListener("focusin",e=>{if(e.target.dataset.feld&&e.target.tagName==="INPUT")setTimeout(()=>e.target.select(),0)});
document.addEventListener("focusout",e=>{const f=e.target.dataset.feld;if(f&&e.target.tagName==="INPUT"&&aktiv?.art==="gym"){const {x,k}=akt();if(k>=0)e.target.value=fmt(x.saetze[k][f])}});

/* Sicherung laden: nur bekannte Felder und Typen übernehmen */
async function importieren(inp){const f=inp.files[0];inp.value="";if(!f)return;
  try{
    if(f.size>5e6)throw 0;const o=JSON.parse(await f.text());if(o.app!=="forge"||!Array.isArray(o.items))throw 0;
    const T=(v,n)=>String(v??"").slice(0,n),Z=(v,a,b,d)=>typeof v==="number"&&Number.isFinite(v)?grenze(v,a,b):d,ID=/^[a-z0-9-]{1,60}$/,TYP=["gewicht","koerper","zeit"];
    const ueb=l=>(Array.isArray(l)?l:[]).slice(0,60).filter(u=>ID.test(u?.id));
    const rein={
      uebung:d=>({id:d.id,name:T(d.name,60),muskel:T(d.muskel,20),typ:TYP.includes(d.typ)?d.typ:"gewicht",start:Z(d.start,0,500,0),schritt:Z(d.schritt,.25,50,2.5),tipp:T(d.tipp,400),anim:NACH_ID[d.anim]?d.anim:""}),
      training:d=>({id:d.id,name:T(d.name,40),art:d.art==="lauf"?"lauf":"gym",plan:!!d.plan,ort:T(d.ort,20),uebungen:ueb(d.uebungen).map(u=>({id:u.id,saetze:Z(u.saetze,1,10,3),von:Z(u.von,1,600,8),bis:Z(u.bis,1,600,12)}))}),
      einheit:d=>({id:d.id,trainingId:T(d.trainingId,60),name:T(d.name,40),art:d.art==="lauf"?"lauf":"gym",kurz:!!d.kurz,start:Z(d.start,0,4e12,Date.now()),ende:Z(d.ende,0,4e12,null),...(d.art==="lauf"?{lauf:{minuten:Z(d.lauf?.minuten,0,600,0),stufe:Z(d.lauf?.stufe,0,3,0),schwer:!!d.lauf?.schwer}}:{uebungen:ueb(d.uebungen).map(u=>({id:u.id,name:T(u.name,60),typ:TYP.includes(u.typ)?u.typ:"gewicht",ziel:{saetze:Z(u.ziel?.saetze,1,10,3),von:Z(u.ziel?.von,1,600,8),bis:Z(u.ziel?.bis,1,600,12)},saetze:(Array.isArray(u.saetze)?u.saetze:[]).slice(0,20).map(s=>({kg:Z(s?.kg,0,999,null),wdh:Z(s?.wdh,0,3600,0),ok:!!s?.ok,...(s?.warm?{warm:true}:{})}))}))})}),
      einst:(d,k)=>k.startsWith("n-")?{text:T(d.text,120)}:({pause:Z(d.pause,15,600,90),ton:d.ton!==false,ziel:Z(d.ziel,1,7,3)})};
    let n=0;o.items.slice(0,20000).forEach(x=>{if(!rein[x?.art]||!x.daten)return;const id=x.art==="einst"?String(x.id).slice(6):x.daten.id;if(x.art==="einst"&&id!=="app"&&!id.startsWith("n-"))return;if(!ID.test(id))return;const key=x.art+":"+id,st=Z(x.stand,0,Date.now(),0);if(items[key]&&items[key].stand>=st)return;items[key]={id:key,art:x.art,daten:rein[x.art](x.daten,id),weg:false,stand:st};ausstehend.add(key);n++});
    sichern(LS.items,items);sichern(LS.aus,[...ausstehend]);senden();zeige(true);toast(n?`${n} Einträge geladen`:"Alles war schon da")
  }catch(e){toast("Das ist keine Forge-Sicherung")}}

/* ---------- Anzeige ---------- */
let letzteSeite="";
function zeige(bleib){
  const {v}=seite(),m=$("#view"),y=scrollY,imTraining=(v==="training"&&aktiv?.art==="gym")||(v==="lauf"&&aktiv?.art==="lauf");
  m.innerHTML=SEITEN[v]();m.className="v-"+(imTraining?v:["training","lauf"].includes(v)?"heute":v);
  $("#tabs").hidden=imTraining;document.body.classList.toggle("fokus",imTraining);
  document.querySelectorAll("#tabs a").forEach(a=>{const an=a.hash==="#"+v||(a.hash==="#heute"&&["training","lauf"].includes(v));an?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")});
  document.title=({plaene:"Pläne",uebungen:"Übungen",kurven:"Kurven",konto:"Konto"}[v]||"")+(["plaene","uebungen","kurven","konto"].includes(v)?" · ":"")+"Forge";
  setStatus(status);if(v==="konto")einladungenZeigen();tick();
  scrollTo(0,bleib&&letzteSeite===v?y:0);letzteSeite=v}
addEventListener("hashchange",()=>{blattZu();zeige()});
$("#tabs").innerHTML=[["heute","Heute"],["plaene","Pläne"],["uebungen","Übungen"],["kurven","Kurven"]].map(([h,t])=>`<a href="#${h}">${ico(h)}<span>${t}</span></a>`).join("");

/* Animationen: eine Schleife, nur Sichtbares, ruhig wenn das Gerät es wünscht */
let bild=0;
function schleife(t){requestAnimationFrame(schleife);if(t-bild<33||ruhig.matches||document.hidden)return;bild=t;
  document.querySelectorAll("svg[data-anim]:not([data-ruhe])").forEach(s=>{const r=s.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;
    const id=s.dataset.anim,d=2800*(NACH_ID[id].tempo||1),x=(t%d)/d,p=id==="laufen"?x:x<.4?weich(x/.4):x<.5?1:x<.92?1-weich((x-.5)/.42):0;s.innerHTML=zeichne(id,p)})}
const weich=x=>x*x*(3-2*x);
requestAnimationFrame(schleife);

const q=new URLSearchParams(location.search).get("code");
if(q&&/^[A-Za-z0-9]{8}$/.test(q)){code=q.toUpperCase();kTab="neu";history.replaceState(null,"",location.pathname+"#konto")}
zeige();
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).catch(()=>{});
})();
