/* Forge: Trainings-App. Eine Seite, keine Build-Schritte. */
(() => {
"use strict";
const {KOERPER,UEBUNGEN,VORLAGEN,STUFEN,zeichne}=window.FORGE_DATEN,NACH_ID=Object.assign(Object.create(null),window.FORGE_DATEN.NACH_ID);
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
const datum=t=>{const d=new Date(t);return TAGE[d.getDay()]+", "+d.getDate()+"."+(d.getMonth()+1)+"."+(d.getFullYear()===new Date().getFullYear()?"":String(d.getFullYear()).slice(2))};
const herText=t=>{const n=tageHer(t);return n===0?"heute":n===1?"gestern":"vor "+n+" Tagen"};
const wochenstart=t=>{const d=tagNull(t);d.setDate(d.getDate()-((d.getDay()+6)%7));return d};
const ruhig=matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Speicher: alles zuerst auf dem Gerät, dann ins Konto ---------- */
const LS={items:"forge.items",aus:"forge.ausstehend",aktiv:"forge.aktiv",wem:"forge.konto"};
const lies=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch(e){return f}};
let items=lies(LS.items,{}),ausstehend=new Set(lies(LS.aus,[])),aktiv=lies(LS.aktiv,null);
let vollUm=0;   /* kurz nach „Speicher voll“ schließt kein Dialog und keine Erfolgsmeldung überdeckt den Hinweis */
function sichern(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v));return true}catch(e){toast("Der Speicher auf diesem Gerät ist voll");vollUm=Date.now();return false}}
/* halbe Emojis (vom Kürzen) und Nullzeichen lehnt die Datenbank ab */
const sauber=o=>JSON.parse(JSON.stringify(o??null).replace(/\\(\\|ud[89a-f][0-9a-f]{2}|u0000)/g,(m,x)=>x==="\\"?m:""));
function setze(art,id,daten,weg=false){
  const key=art+":"+id,alt=items[key];
  items[key]={id:key,art,daten:weg?null:sauber(daten),weg,stand:Math.max(Date.now(),(alt?.stand||0)+1)};
  eCache=null;if(!sichern(LS.items,items)){if(alt)items[key]=alt;else delete items[key];return false}
  ausstehend.add(key);sichern(LS.aus,[...ausstehend]);senden();return true;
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
let eCache=null;
const einheiten=()=>eCache||(eCache=alle("einheit").filter(e=>e.art==="lauf"?e.lauf:Array.isArray(e.uebungen)).sort((a,b)=>b.start-a.start));
const HEX=/^#[0-9a-f]{6}$/i,FARBE="#4da3ff",EINST={farbe:FARBE,grund:"stahl",pause:90,ton:true,stimme:true,ziel:3};
const einst=()=>({...EINST,...(hole("einst","app")||{})});
const setzeEinst=o=>setze("einst","app",{...einst(),...o});
/* Aussehen: jeder wählt selbst, Forge hält nur die Lesbarkeit */
const FARBEN=[["Blau",FARBE],["Türkis","#2dd4cf"],["Grün","#5fe08a"],["Limette","#c6f04d"],["Gelb","#ffe14d"],["Orange","#ff9f45"],["Rot","#ff6257"],["Pink","#ff7ab8"],["Lila","#a98bff"],["Weiß","#f3f4f2"]];
const GRUENDE=[["stahl","Stahl","#101214","#1b1e21"],["schwarz","Schwarz","#000000","#121416"],["nacht","Nachtblau","#0b1220","#141d2e"],["hell","Hell","#f3f4f6","#e3e6ea"]];
const FIGUR={haut:["Haut",["#f3cdb0","#dca27c","#b87a52","#7d4e33"]],haar:["Haare",["#4a3427","#1d1a19","#c89a55","#a5502f","#8b9095"]],hemd:["T-Shirt",["#e9edee","#30383f","#3f7fd0","#c8463c","#3d9a62","farbe"]]};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),hex=l=>"#"+l.map(v=>Math.round(v).toString(16).padStart(2,"0")).join("");
const licht=h=>{const [a,b,c]=rgb(h).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*a+.7152*b+.0722*c};
const abstand=(a,b)=>{const x=licht(a),y=licht(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
function lesbar(f,auf,min,dunkler){let x=f;for(let i=0;i<20&&abstand(x,auf)<min;i++)x=hex(rgb(x).map(v=>dunkler?v*.92:v+(255-v)*.1));return x}
const ton360=h=>{const [r,g,b]=rgb(h),a=Math.max(r,g,b),d=a-Math.min(r,g,b);if(d<25)return -1;return ((a===r?(g-b)/d:a===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360};
function farben(vor={}){
  const e={...einst(),...vor},g=GRUENDE.find(x=>x[0]===e.grund)||GRUENDE[0],hell=g[0]==="hell",f=HEX.test(e.farbe)?e.farbe:FARBE,R=document.documentElement,S=(k,v)=>v?R.style.setProperty(k,v):R.style.removeProperty(k);
  const flaeche=lesbar(f,g[2],hell?1.22:5.8,hell),h=ton360(flaeche);
  R.dataset.grund=g[0];S("--glut",flaeche);S("--glutt",lesbar(flaeche,g[3],4.6,hell));S("--auf",abstand(flaeche,"#101214")>=abstand(flaeche,"#ffffff")?"#101214":"#ffffff");
  S("--lauf",h>85&&h<185?"#8cc4ff":"#3ddc84");   /* Laufen bleibt immer vom Gym zu unterscheiden */
  Object.keys(FIGUR).forEach(k=>S("--f"+k,e[k]==="farbe"?flaeche:HEX.test(e[k])?e[k]:""));
  $("meta[name=theme-color]").content=g[2]}
const animId=u=>u?(NACH_ID[u.id]?u.id:NACH_ID[u.anim]?u.anim:null):null;

/* ---------- Konto und Abgleich ---------- */
let frisch=lies("forge.frisch",false),ladeTimer=0,geladen=false,sb=null,nutzer=null,status="lokal",sendet=false,sendTimer=0,sendPause=4000;
if(CFG.supabaseUrl&&CFG.supabaseKey&&window.supabase)sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey,{auth:{storageKey:"forge.auth",flowType:"pkce"}});
function setStatus(s){status=s;const e=$("#stand");if(!e)return;
  const T={lokal:["Nur auf diesem Gerät","lokal"],ok:["Gespeichert","ok"],sendet:["Speichert …","sendet"],offline:[ausstehend.size?`Offline, ${ausstehend.size} warten`:"Offline",'offline']};
  e.textContent=T[s][0];e.dataset.s=T[s][1]}
async function senden(){
  if(!nutzer){setStatus("lokal");return}
  if(sendet||frisch)return;clearTimeout(sendTimer);
  if(!ausstehend.size){setStatus(navigator.onLine?"ok":"offline");return}
  if(!navigator.onLine){setStatus("offline");return}
  sendet=true;setStatus("sendet");let ok=true;
  try{
    while(ausstehend.size&&nutzer){
      const keys=[...ausstehend].slice(0,100),paket=keys.map(k=>items[k]).filter(Boolean);
      const hoch=l=>sb.from("eintraege").upsert(l.map(x=>({user_id:nutzer.id,id:x.id,art:x.art,daten:sauber(x.daten),weg:x.weg,stand:x.stand})),{onConflict:"user_id,id"});
      const {error}=await hoch(paket);
      if(error){if(!error.code||paket.length<2)throw error;   /* ein kaputter Eintrag darf die anderen nicht aufhalten */
        for(const x of paket){const q=await hoch([x]);if(!q.error&&items[x.id]?.stand===x.stand)ausstehend.delete(x.id)}
        sichern(LS.aus,[...ausstehend]);throw error}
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
  const wer=nutzer.id;let neu=false;const zeilen=[];
  try{
    for(let von=0;;von+=1000){
      const {data,error}=await sb.from("eintraege").select("id,art,daten,weg,stand").order("id").range(von,von+999);
      if(error)throw error;if(nutzer?.id!==wer)return;
      zeilen.push(...data);if(data.length<1000)break;
    }
    if(frisch&&zeilen.length)Object.values(items).forEach(x=>{if((x.art==="training"||x.art==="einst")&&(/^(training:(gym-a|gym-b|laufband)|einst:app)$/.test(x.id)||zeilen.some(z=>z.id===x.id))){delete items[x.id];ausstehend.delete(x.id);neu=true}});
    zeilen.forEach(r=>{const l=items[r.id];if(!l||r.stand>l.stand){items[r.id]={id:r.id,art:r.art,daten:r.daten,weg:r.weg,stand:r.stand};ausstehend.delete(r.id);neu=true}});
    if(!geladen)neu=true;frisch=false;localStorage.removeItem("forge.frisch");geladen=true;eCache=null;
    if(neu){sichern(LS.items,items);sichern(LS.aus,[...ausstehend]);if(!blattOffen()&&!["training","lauf"].includes(seite().v)&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName))zeige(true)}
  }catch(e){setStatus("offline");clearTimeout(ladeTimer);ladeTimer=setTimeout(laden,15000)}
  senden();
}
function geraetLeeren(){items={};eCache=null;ausstehend=new Set();aktiv=null;frisch=false;[LS.items,LS.aus,LS.aktiv,LS.wem,"forge.willkommen","forge.frisch"].forEach(k=>localStorage.removeItem(k))}
function angemeldet(u){
  const vorher=localStorage.getItem(LS.wem);
  if(vorher&&vorher!==u.id){
    if(ausstehend.size)sichern("forge.rest."+vorher,[...ausstehend].map(k=>items[k]).filter(Boolean));   /* wartet, bis dieses Konto wiederkommt */
    geraetLeeren()}           /* anderes Konto: nie fremde Daten vermischen */
  if(!vorher){frisch=true;sichern("forge.frisch",true);Object.keys(items).forEach(k=>ausstehend.add(k));sichern(LS.aus,[...ausstehend])}
  const rest=lies("forge.rest."+u.id,null);if(rest){rest.forEach(x=>{if(!items[x.id]||items[x.id].stand<x.stand){items[x.id]=x;ausstehend.add(x.id)}});eCache=null;if(sichern(LS.items,items)){sichern(LS.aus,[...ausstehend]);localStorage.removeItem("forge.rest."+u.id)}}
  localStorage.setItem(LS.wem,u.id);nutzer=u;geladen=false;laden();
}
if(sb)sb.auth.onAuthStateChange((ev,s)=>{setTimeout(()=>{
  if(s?.user){const neu=nutzer?.id!==s.user.id;if(neu){angemeldet(s.user);zeige(true)}}
  else if(nutzer||ev==="SIGNED_OUT"){nutzer=null;setStatus("lokal");zeige(true)}
},0)});
/* zweiter Tab: Änderungen übernehmen statt überschreiben */
addEventListener("storage",e=>{
  if(e.key===null||(e.key===LS.wem&&(e.newValue||null)!==(nutzer?.id||null))){location.reload();return}
  if(e.key===LS.items){items=lies(LS.items,{});eCache=null;if(!blattOffen()&&!["training","lauf"].includes(seite().v))zeige(true)}
  else if(e.key===LS.aus)ausstehend=new Set(lies(LS.aus,[]));
  else if(e.key===LS.aktiv){aktiv=lies(LS.aktiv,null);letztePhase=null;if(!aktiv&&["training","lauf"].includes(seite().v))blattZu();if(!blattOffen())zeige(true)}});
let heuteKey="";
function neuerTag(){const k=tagKey(Date.now());if(k===heuteKey)return;if(heuteKey){essenTag=Date.now();if(blattOffen()||["training","lauf"].includes(seite().v))return;heuteKey=k;zeige(true)}heuteKey=k}
setInterval(neuerTag,30000);
document.addEventListener("pointerdown",()=>{if(aktiv)tonFrei()});
document.addEventListener("click",()=>{if(aktiv){tonFrei();wachbleiben()}});   /* das iPhone gibt Ton und Bildschirmsperre nur nach einem Tippen frei */
addEventListener("online",()=>laden());addEventListener("offline",()=>setStatus(nutzer?"offline":"lokal"));
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){if(nutzer)laden();neuerTag();tick();wachbleiben()}});

/* ---------- Trainingslogik ---------- */
const satzOk=s=>s.ok&&s.wdh!=null&&!s.warm;   /* Aufwärmsätze zählen nicht für Kurven und Steigerung */
const GRUPPEN=["Brust","Rücken","Schultern","Arme","Bauch","Beine"],GERAETE=[["maschine","Maschinen"],["hantel","Hanteln"],["langhantel","Langhantel"],["stange","Klimmzugstange"],["koerper","Ohne Geräte"]];
const geraetVon=u=>NACH_ID[u.id]?.geraet||NACH_ID[u.anim]?.geraet||(u.typ==="gewicht"?"hantel":"koerper");
const notiz=id=>hole("einst","n-"+id)?.text||"";
function muskeln(l=einheiten().filter(e=>tageHer(e.start)<7)){const m=Object.fromEntries(GRUPPEN.map(g=>[g,0]));l.forEach(e=>{if(e.art==="lauf"){m.Beine+=2;return}e.uebungen.forEach(q=>{const u=uebung(q.id),n=q.saetze.filter(satzOk).length;if(!u||!n)return;if(u.muskel in m)m[u.muskel]+=n;(NACH_ID[u.id]?.neben||[]).forEach(g=>m[g]+=n/2)})});return m}
function letzteSaetze(uid_,ausser){
  for(const e of einheiten()){if(e.id===ausser||e.art!=="gym")continue;const u=e.uebungen.find(x=>x.id===uid_);const s=u?.saetze.filter(satzOk);if(s?.length)return {saetze:s,start:e.start,ziel:u.ziel}}
  return null}
const wert=(s,typ)=>typ==="gewicht"?kraft(s):s.wdh+(s.kg||0);
const bestVon=(id,typ,l=einheiten())=>Math.max(-1,...l.flatMap(e=>(e.uebungen||[]).filter(q=>q.id===id).flatMap(q=>q.saetze.filter(satzOk).map(s=>wert(s,typ)))));
function stillstand(id){const l=einheiten().filter(e=>e.uebungen?.some(q=>q.id===id&&q.saetze.some(satzOk))).slice(0,4);if(l.length<4)return "";const t=uebung(id)?.typ,w=l.map(e=>bestVon(id,t,[e])),kg=l.map(e=>Math.max(...e.uebungen.filter(q=>q.id===id).flatMap(q=>q.saetze.filter(satzOk).map(z=>z.kg||0))));
  return Math.max(w[0],w[1],w[2])<=w[3]&&Math.max(kg[0],kg[1],kg[2])<=kg[3]?`Seit drei Trainings gleich. Schaff heute im ersten Satz ${t==="zeit"?"ein paar Sekunden":"eine Wiederholung"} mehr, der Rest bleibt.`:""}
/* Steigerung: alle Sätze mit der oberen Zahl geschafft → kleinste Stufe mehr */
function vorschlag(u,ziel){
  const l=letzteSaetze(u.id),n=ziel.saetze;
  if(!l)return {saetze:Array.from({length:n},()=>({kg:u.typ==="gewicht"?u.start??10:u.typ==="koerper"?0:null,wdh:ziel.von,ok:false})),letzte:null,mehr:false};
  const weg=tageHer(l.start),hilfe=NACH_ID[u.id]?.hilfe,zusatz=u.typ==="koerper"&&(l.saetze.some(s=>s.kg)||["stange","maschine"].includes(geraetVon(u)));
  if(weg>=14&&u.typ==="gewicht"&&l.saetze.some(s=>s.kg)){const st=u.schritt||2.5;return {letzte:l,mehr:false,tipp:`${weg} Tage Pause. Starte etwas leichter, das kommt schnell zurück.`,saetze:Array.from({length:n},(_,i)=>{const s=l.saetze[Math.min(i,l.saetze.length-1)],kg=s.kg||0;return {kg:Math.min(kg,Math.max(st,+(Math.floor(kg*.9/st)*st).toFixed(2))),wdh:s.wdh,ok:false}})}}
  const voll=!hilfe&&l.saetze.length>=n&&l.saetze.every(s=>s.wdh>=ziel.bis),kgs=l.saetze.map(s=>s.kg||0);
  const gleich=kgs.every(k=>k===kgs[0]),mehr=voll&&gleich&&u.typ!=="zeit",schritt=u.schritt||2.5;
  const wdhMehr=voll&&u.typ==="koerper"&&!zusatz;   /* ohne Zusatzgewicht: mehr Wiederholungen statt Kilos */
  if(wdhMehr)return {letzte:l,mehr:true,saetze:Array.from({length:n},(_,i)=>({kg:0,wdh:l.saetze[Math.min(i,l.saetze.length-1)].wdh+1,ok:false}))};
  return {letzte:l,tipp:voll?"":stillstand(u.id),mehr:mehr||(voll&&u.typ==="zeit"),saetze:Array.from({length:n},(_,i)=>{const s=l.saetze[Math.min(i,l.saetze.length-1)];
    if(u.typ==="zeit")return {kg:null,wdh:voll?Math.round(s.wdh+schritt):s.wdh,ok:false};
    return mehr?{kg:(s.kg||0)+schritt,wdh:ziel.von,ok:false}:{kg:s.kg??0,wdh:s.wdh,ok:false}})};
}
function laufStufe(){
  let gut=0;einheiten().filter(e=>e.art==="lauf"&&!e.kurz&&e.lauf&&e.lauf.plan!==false&&!e.lauf.schwer).forEach(e=>{const st=STUFEN[e.lauf.stufe];if(!st||e.lauf.minuten>=st.runden*st.joggen*.7)gut++});
  return {i:Math.min(STUFEN.length-1,Math.floor(gut/2)),gut}}
function naechstes(){
  const plan=trainings().filter(t=>t.plan&&(t.art==="lauf"||t.uebungen.some(z=>uebung(z.id))));if(!plan.length)return null;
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
const kurzName=t=>t.art==="lauf"?`${STUFEN[laufStufe().i].runden} × ${STUFEN[laufStufe().i].joggen} Min. joggen`:`${t.uebungen.length} ${t.uebungen.length===1?"Übung":"Übungen"}`;
const dauer=t=>{const s=t.art==="lauf"?(x=>600+x.runden*(x.joggen*60+60))(STUFEN[laufStufe().i]):t.uebungen.reduce((a,z)=>a+90+z.saetze*(40+pauseVon(z.id)),0);return s?` · ca. ${Math.max(5,Math.round(s/300)*5)} Min.`:""};
const kraft=s=>(s.kg||0)*(1+Math.min(s.wdh,20)/30);

function trainingStart(id,kurz){
  const t=training(id);if(!t)return;
  if(aktiv){const alt=aktiv.art==="lauf"?"lauf":"training";blatt("Ein Training ist noch offen",`<p class="tipp">${esc(aktiv.name)} von ${herText(aktiv.start)} ist noch nicht abgeschlossen.</p><button class="gross" data-act="offen" data-z="${alt}">Weitermachen</button><button class="gefahr" data-act="neustart" data-id="${esc(id)}" data-kurz="${kurz?1:""}">Verwerfen und neu starten</button>`);return}
  tonFrei();
  if(t.art==="lauf"){
    const st=STUFEN[laufStufe().i],ph=[{n:"Aufwärmen",s:300,j:0}];
    if(kurz){ph[0].s=180;for(let i=0;i<4;i++)ph.push({n:"Joggen",s:120,j:1},{n:"Gehen",s:60,j:0})}
    else{for(let i=0;i<st.runden;i++)ph.push({n:"Joggen",s:st.joggen*60,j:1},{n:"Gehen",s:60,j:0});ph.push({n:"Auslaufen",s:300,j:0})}
    aktiv={id:uid(),trainingId:t.id,name:t.name,art:"lauf",kurz:!!kurz,start:Date.now(),stufe:laufStufe().i,phasen:ph,seit:Date.now(),vorher:0,laeuft:true};ansage(ph[0]);
  }else{
    const l=(kurz?t.uebungen.slice(0,3):t.uebungen).filter(x=>uebung(x.id));
    if(!l.length){toast("Dieses Training hat noch keine Übungen");return}
    aktiv={id:uid(),trainingId:t.id,name:t.name,art:"gym",kurz:!!kurz,start:Date.now(),i:0,pause:null,uebungen:l.map(z=>neueUebung(z))};
  }
  zwischen="";aktivSichern();geh(aktiv.art==="lauf"?"lauf":"training");wachbleiben();if(aktiv.art==="lauf")vorladen()}
function neueUebung(z){const u=uebung(z.id),v=vorschlag(u,z);return {id:u.id,name:u.name,typ:u.typ,ziel:{saetze:z.saetze,von:z.von,bis:z.bis},saetze:v.saetze,mehr:v.mehr,...(v.tipp?{tipp:v.tipp}:{})}}
const aktivSichern=()=>sichern(LS.aktiv,aktiv);

/* ---------- Pausen-Timer: rechnet mit Uhrzeiten, stimmt also auch nach dem Entsperren ---------- */
const pauseVon=id=>hole("einst","n-"+id)?.pause||einst().pause;
function pauseStart(id){const s=pauseVon(id);aktiv.pause={ende:Date.now()+s*1000,rest:null,dauer:s,fertig:false};aktivSichern()}
const pauseRest=()=>{const p=aktiv?.pause;return p?(p.rest!=null?p.rest:(p.ende-Date.now())/1000):0};
let ctx=null;
function tonFrei(){try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume()}catch(e){}}
function ton(mal=2,hz=880){if(navigator.vibrate)navigator.vibrate(mal>1?[180,90,180]:120);if(!einst().ton||!ctx)return;if(ctx.state!=="running"){ctx.resume().catch(()=>{});return}
  try{for(let i=0;i<mal;i++){const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.28;o.frequency.value=hz;o.connect(g).connect(ctx.destination);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.35,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.22);o.start(t);o.stop(t+.24)}}catch(e){}}
/* Ansagen: aufgenommene Stimme aus stimme/, sonst die Stimme des Geräts */
const SATZ={start5:"Hey, schön, dass du da bist! Wir wärmen uns fünf Minuten auf, einfach zügig gehen.",start3:"Hey, schön, dass du da bist! Wir wärmen uns drei Minuten auf, einfach zügig gehen.",gehen:"Super gemacht! Jetzt eine Minute gehen und durchatmen.",aus5:"Klasse! Jetzt noch fünf Minuten gemütlich auslaufen.",minute:"Nur noch eine Minute, du schaffst das!",halb:"Die Hälfte hast du schon! Das läuft richtig gut.",letzte:"Das ist die letzte Runde! Ich glaub an dich.",ende:"Geschafft! Du kannst richtig stolz auf dich sein.",an:"Hey! Ab jetzt laufe ich mit dir."};
STUFEN.forEach(x=>SATZ["j"+x.joggen]=`Und jetzt locker joggen, ${x.joggen} Minuten!`);
const clips={};let laufend=[],sagNr=0;
const clip=n=>clips[n]??=fetch(`stimme/${n}.mp3`).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>new Promise((ja,nein)=>ctx.decodeAudioData(b,ja,nein))).catch(()=>{delete clips[n];return null});
const vorladen=()=>{if(einst().stimme&&ctx)Object.keys(SATZ).forEach(clip)};
function still(){sagNr++;laufend.forEach(q=>{try{q.stop()}catch(e){}});laufend=[];try{speechSynthesis.cancel()}catch(e){}}
async function sag(...namen){if(!einst().stimme)return;still();const nr=sagNr;
  if(ctx&&ctx.state!=="running")await Promise.race([ctx.resume().catch(()=>{}),new Promise(f=>setTimeout(f,600))]);
  const b=ctx?await Promise.race([Promise.all(namen.map(clip)),new Promise(f=>setTimeout(()=>f([null]),1200))]):[null];if(nr!==sagNr)return;
  if(b.every(Boolean)&&ctx.state==="running"){let t=ctx.currentTime+.45;b.forEach(x=>{const q=ctx.createBufferSource();q.buffer=x;q.connect(ctx.destination);q.start(t);t+=x.duration+.15;laufend.push(q)});return}
  if(!("speechSynthesis" in window))return;try{const u=new SpeechSynthesisUtterance(namen.map(n=>SATZ[n]).join(" "));u.lang="de-DE";speechSynthesis.speak(u)}catch(e){}}
function ansage(p,i=0){const j=aktiv.phasen.filter(q=>q.j).length,r=aktiv.phasen.slice(0,i+1).filter(q=>q.j).length;
  if(!p.j)return sag(p.n==="Gehen"?"gehen":p.n==="Auslaufen"?"aus5":p.s<200?"start3":"start5");
  sag("j"+p.s/60,...(j>1&&r===j?["letzte"]:j>2&&j%2===0&&r===j/2+1?["halb"]:[]))}
/* in langen Abschnitten: Halbzeit und die letzte Minute */
let zwischen="";
function zwischenruf(ph){if(!ph.p.j)return;const j=aktiv.phasen.filter(q=>q.j).length,r=aktiv.phasen.slice(0,ph.i+1).filter(q=>q.j).length,vorbei=ph.p.s-ph.rest,lang=ph.p.s>=300;
  const k=lang&&ph.rest<=60&&ph.rest>55?"minute":j%2&&r===(j+1)/2&&vorbei>=ph.p.s/2&&vorbei<ph.p.s/2+5?"halb":"";
  if(k&&zwischen!==ph.i+k){zwischen=ph.i+k;sag(k)}}
/* zählt wirklich gejoggte Sekunden, auch über Zurück und Überspringen hinweg */
function zaehle(z=laufZeit()){let a=0;const von=aktiv.zz||0;aktiv.phasen.forEach(p=>{if(p.j)aktiv.jogg=(aktiv.jogg||0)+Math.max(0,Math.min(z,a+p.s)-Math.max(von,a));a+=p.s});aktiv.zz=z}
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
    if(ph){if(letztePhase!==null&&ph.i!==letztePhase){ton(ph.p.j?2:1,ph.p.j?988:660);if(ph.p.s-ph.rest<10)ansage(ph.p,ph.i);if(v==="lauf"){letztePhase=ph.i;zeige(true);return}}letztePhase=ph.i;if(aktiv.laeuft)zwischenruf(ph);
      const e=$("#lzeit");if(e){e.textContent=uhr(Math.ceil(ph.rest));$("#lbalken").style.transform=`scaleX(${1-ph.anteil})`}}
    else if(aktiv.laeuft){const ganz=aktiv.phasen.reduce((s,p)=>s+p.s,0);aktiv.fertigUm=aktiv.seit+(ganz-aktiv.vorher)*1000;const spaet=Date.now()-aktiv.fertigUm>60000;aktiv.vorher=ganz;aktiv.laeuft=false;zaehle(ganz);aktivSichern();if(!spaet){ton(2);sag("ende")}letztePhase=null;if(v==="lauf")laufEnde();else if(v==="heute"&&!blattOffen())zeige(true)}
  }
}
setInterval(tick,250);

/* ---------- Seiten ---------- */
const seite=()=>{const [v,id]=(location.hash||"#heute").slice(1).split("/");return {v:Object.hasOwn(SEITEN,v)?v:"heute",id:id||null}};
const geh=h=>{if(location.hash!=="#"+h){try{history.pushState(null,"","#"+h)}catch(e){location.hash=h}}blattZu();zeige()};
const I={
 blitz:'<path d="M13 2 5 13.500h6L10 22l9-12h-6.500z"/>',
 play:'<path d="M7 4.500v15l12-7.500z" fill="currentColor"/>',flamme:'<path d="M12 3c1 3.500 5.500 5.500 5.500 10.500a5.500 5.500 0 0 1-11 0c0-2 1-3.500 2-4.500.500 1.500 1.500 2 2 2C10.500 8 10.500 5.500 12 3z"/>',pokal:'<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4.500 3.500 5M17 6h3c0 3-1 4.500-3.500 5M12 14v4M8 20h8"/>',kalender:'<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
 schuh:'<path d="M3 8c2 1 3.500 1 5-1l3 4 6 2.500c2.500 1 4 1.500 4 4V18H3zM11 11l-1.500 1.500M14 12.500 12.500 14"/>',koerper:'<circle cx="12" cy="4.500" r="2"/><path d="M12 8v7M6 9.500 12 8l6 1.500M9 21l3-6 3 6"/>',balken:'<path d="M5 20v-6M10 20V9M15 20v-9M20 20V5"/>',sonne:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.500 5.500 7 7M17 17l1.500 1.500M18.500 5.500 17 7M7 17l-1.500 1.500"/>',teller:'<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/>',mond:'<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',korb:'<path d="M4 9h16l-1.500 10h-13zM8 9l3-5M16 9l-3-5"/>',topf:'<path d="M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM3 10h18M9 6.500V4M15 6.500V4"/>',uhr:'<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',zauber:'<path d="M4 20 15 9M14 4v3M12.500 5.500h3M19 10v3M17.500 11.500h3M8 5v2M7 6h2"/>',farbe:'<path d="M12 3.500a8.500 8.500 0 1 0 0 17c2 0 2-1.500 1.500-2.500-.800-1.500 0-3 2-3H18c1.500 0 2.500-1 2.500-3 0-5-4-8.500-8.500-8.500z"/><circle cx="8" cy="11" r=".6"/><circle cx="12" cy="8" r=".6"/><circle cx="16" cy="10.500" r=".6"/>',ton:'<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>',laden:'<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14"/>',sichern:'<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M5 20h14"/>',info:'<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.100"/>',
 laut:'<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',stumm:'<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',suche:'<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
 heute:'<path d="M13 2 5 13.5h6L10 22l9-12h-6.500z"/>',plaene:'<path d="M4 6h16M4 12h16M4 18h10"/>',uebungen:'<path d="M3 9v6M6.500 6.500v11M17.500 6.500v11M21 9v6M6.500 12h11"/>',kurven:'<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>',
 essen:'<path d="M7 3v7a2.500 2.500 0 0 0 5 0V3M9.500 12.500V21M17 21v-8M17 3c-2.500 1-3.500 4-3.500 7 0 2 1.500 3 3.500 3z"/>',zahn:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',zu:'<path d="M6 6l12 12M18 6 6 18"/>',hoch:'<path d="M6 15l6-6 6 6"/>',runter:'<path d="M6 9l6 6 6-6"/>',zurueck:'<path d="M15 5l-7 7 7 7"/>',weiter:'<path d="M9 5l7 7-7 7"/>',plus:'<path d="M12 5v14M5 12h14"/>',haken:'<path d="M5 13l4.500 4.500L19 7"/>'};
const ico=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const anim=(id,k="",ruhe=false)=>id&&NACH_ID[id]?`<svg class="anim ${k}" viewBox="0 0 200 150" data-anim="${id}"${ruhe?" data-ruhe":""} role="img" aria-label="Bewegung: ${esc(NACH_ID[id].name)}">${zeichne(id,id==="laufen"?.2:ruhe?.75:0)}</svg>`:`<div class="anim leer ${k}">${ico("uebungen")}</div>`;
const auf=new Set();   /* welche Klappen gerade offen sind, übersteht das Neuzeichnen */
document.addEventListener("toggle",e=>{const k=e.target.dataset?.klappe;if(k)e.target.open?auf.add(k):auf.delete(k)},true);
const klappe=(k,titel,html,rechts="")=>`<details data-klappe="${k}"${auf.has(k)?" open":""}><summary>${titel}<span class="wert">${rechts}</span></summary>${html}</details>`;
const kopf=(t,extra="")=>`<header class="kopf"><h1>${t}</h1>${extra}</header>`;

/* Karten: jede Sache hat ihre feste Farbe */
const GK={Brust:"rot",Rücken:"blau",Schultern:"orange",Arme:"lila",Bauch:"gelb",Beine:"gruen",Ausdauer:"tuerkis"},gk=m=>`var(--k-${GK[m]||"blau"})`;
const kart=(cls,k,icon,titel,inhalt,rechts="")=>`<section class="kart ${cls}" style="--k:var(--k-${k})"><div class="kh">${ico(icon)}<h2>${titel}</h2>${rechts}</div>${inhalt}</section>`;
const pfeil=(h,t)=>`<a class="kpf" href="#${h}" aria-label="${t}">${ico("weiter")}</a>`;
const minVon=e=>e.lauf?e.lauf.minuten:e.ende?grenze((e.ende-e.start)/6e4,5,180):45;
/* sieben Balken, Montag bis Sonntag */
function wochenBalken(){const ws=wochenstart(Date.now()),t=Array.from({length:7},(_,i)=>{const d=new Date(ws);d.setDate(d.getDate()+i);const l=einheiten().filter(e=>tagKey(e.start)===tagKey(d));return {d,g:l.filter(e=>!e.lauf).reduce((a,e)=>a+minVon(e),0),r:l.filter(e=>e.lauf).reduce((a,e)=>a+minVon(e),0)}}),max=Math.max(60,...t.map(x=>x.g+x.r));
  return `<div class="wb" role="img" aria-label="Minuten pro Tag: ${t.map(x=>TAGE[x.d.getDay()]+" "+Math.round(x.g+x.r)).join(", ")}">${t.map(x=>`<div class="${tagKey(x.d)===tagKey(Date.now())?"heute":""}"><span>${x.r?`<i class="r" style="height:${x.r/max*100}%"></i>`:""}${x.g?`<i style="height:${x.g/max*100}%"></i>`:""}</span><small>${TAGE[x.d.getDay()]}</small></div>`).join("")}</div>`}
/* zwölf Wochen, gestapelt, mit Ziellinie */
function wochen12(){const z=einst().ziel,w=Array.from({length:12},(_,i)=>{const a=wochenstart(Date.now());a.setDate(a.getDate()-7*(11-i));const b=new Date(a);b.setDate(b.getDate()+7);const l=einheiten().filter(e=>e.start>=a&&e.start<b);return {a,g:l.filter(e=>!e.lauf).length,r:l.filter(e=>e.lauf).length}}),max=Math.max(z+1,...w.map(x=>x.g+x.r)),n=w.reduce((a,x)=>a+x.g+x.r,0);
  return kart("breit","blau","balken","Trainings pro Woche",`<p class="gz"><b>${n}</b> in 12 Wochen</p><div class="w12" style="--z:${z/max}" role="img" aria-label="Trainings pro Woche: ${w.map(x=>x.g+x.r).join(", ")}"><em><b>Ziel ${z}</b></em>${w.map(x=>`<span>${x.r?`<i class="r" style="height:${x.r/max*100}%"></i>`:""}${x.g?`<i style="height:${x.g/max*100}%"></i>`:""}</span>`).join("")}</div><p class="w12u"><span>${datum(w[0].a).slice(4)}</span><span>diese Woche</span></p><p class="leg"><i></i>Gym<i class="r"></i>Laufen</p>`)}
function spark(v,h=54){if(v.length<2)v=[v[0]||0,v[0]||0];const a=Math.min(...v),b=Math.max(...v),X=i=>4+i/(v.length-1)*152,Y=w=>h-7-(b===a?.5:(w-a)/(b-a))*(h-16),d=v.map((w,i)=>`${X(i).toFixed(1)} ${Y(w).toFixed(1)}`).join("L");
  return `<svg class="spark" viewBox="0 0 160 ${h}" aria-hidden="true"><path class="sf" d="M4 ${h}L${d}L156 ${h}Z"/><path class="sl" d="M${d}"/><circle cx="156" cy="${Y(v.at(-1)).toFixed(1)}" r="4"/></svg>`}
/* Lauf als Bild: flach gehen, hoch joggen */
const phasenBild=st=>`<div class="phasen" role="img" aria-label="5 Minuten gehen, ${st.runden} mal ${st.joggen} Minuten joggen, 5 Minuten gehen"><i style="flex:5"></i>${`<i class="j" style="flex:${st.joggen}"></i><i style="flex:1"></i>`.repeat(st.runden)}<i style="flex:4"></i></div>`;
const stufenBild=()=>{const da=laufStufe().i;return `<div class="stb" role="img" aria-label="Laufplan, Stufe ${da+1} von ${STUFEN.length}">${STUFEN.map((x,i)=>`<span class="${i<da?"ok":i===da?"da":""}"><i style="height:${22+x.joggen/30*78}%"></i><small>${x.joggen}</small></span>`).join("")}</div>`};
const koerperBild=(m,akt="")=>`<div class="leute">${KOERPER.map(([n,t])=>`<figure><svg viewBox="0 0 100 200" role="group" aria-label="${n}">${t.map(([g,d])=>{const v=g?m[g]:0;return `<path class="${g?"":"mk"}"${g&&akt?` data-act="${akt}" data-m="${g}" tabindex="0" role="button" aria-label="Workout für ${g}"`:""}${g?` style="fill:${v>0?`color-mix(in srgb,${gk(g)} ${v<4?55:v<8?78:100}%,var(--stahl2))`:"var(--stahl2)"}"`:""} d="${d}"/>`}).join("")}</svg></figure>`).join("")}</div>`;
const muskelListe=m=>{const max=Math.max(8,...Object.values(m));return `<ul class="mbal">${GRUPPEN.map(g=>`<li style="--k:${gk(g)}"><span>${g}</span><b>${fmt(m[g])}</b><i><i style="width:${m[g]/max*100}%"></i></i></li>`).join("")}</ul>`};
function planMuskeln(t){const m=Object.fromEntries(GRUPPEN.map(g=>[g,0]));if(!t)return m;if(t.art==="lauf")m.Beine=8;else t.uebungen.forEach(z=>{const u=uebung(z.id);if(!u)return;if(u.muskel in m)m[u.muskel]+=z.saetze;(NACH_ID[u.id]?.neben||[]).forEach(g=>m[g]+=z.saetze/2)});return m}
const streifen=t=>`<ul class="hstrip">${t.uebungen.map(z=>uebung(z.id)).filter(Boolean).map(u=>`<li><button data-act="info" data-id="${esc(u.id)}">${anim(animId(u),"",true)}<span>${esc(u.name)}</span></button></li>`).join("")}</ul>`;
function staerkste(){const ids=[...new Set(einheiten().flatMap(e=>(e.uebungen||[]).map(u=>u.id)))].map(id=>({id,p:reihe(id,"kg")})).filter(x=>x.p.p.length>1&&x.p.typ==="gewicht"&&x.p.p.at(-1).v>x.p.p[0].v);return ids.sort((a,b)=>b.p.p.at(-1).v/(b.p.p[0].v||1)-a.p.p.at(-1).v/(a.p.p[0].v||1))[0]}
function tagesUebung(){const l=UEBUNGEN.filter(u=>u.id!=="laufen"),t=tagNull(Date.now()),u=l[Math.round((t-new Date(2026,0,1))/864e5)*7%l.length]||l[0];
  return `<section class="kart breit tagu" style="--k:${gk(u.muskel)}"><button data-act="info" data-id="${u.id}"><span class="tubild">${anim(u.id)}</span><span class="tutext"><small>Übung des Tages</small><b>${esc(u.name)}</b><span>${esc(u.tipp)}</span></span></button></section>`}

const SEITEN={
heute(){
  if(neuling())return willkommen();
  const n=naechstes(),e=einheiten(),ws=wochenstart(Date.now()),woche=e.filter(x=>x.start>=ws).length,ziel=einst().ziel,t=n?.t,sr=serie();
  const andere=trainings().filter(x=>x!==t),m7=muskeln(),leer7=!Object.values(m7).some(Boolean),st=STUFEN[laufStufe().i],ms=new Date(new Date().getFullYear(),new Date().getMonth(),1),lm=e.filter(x=>x.lauf&&x.start>=ms).reduce((a,x)=>a+x.lauf.minuten,0),best=staerkste();
  const bild=x=>anim(x.art==="lauf"?"laufen":animId(uebung(x.uebungen[0]?.id)),"",true);
  return `<header class="kopf"><div><p class="heutetag">${new Date().toLocaleDateString("de-DE",{weekday:"long",day:"numeric",month:"long"})}</p><h1>Heute</h1></div><span id="stand" class="stand"></span></header>
  <div class="home">
  ${aktiv?`<section class="start"><div class="startkopf"><div><p class="klein" id="minipause">${aktiv.art==="lauf"&&!laufPhase(laufZeit())?"Fertig, noch eintragen":"Läuft noch"}</p><h1>${esc(aktiv.name)}</h1><p class="was">${aktiv.art==="lauf"?"Lauf":`${aktiv.uebungen.reduce((a,q)=>a+q.saetze.filter(satzOk).length,0)} von ${aktiv.uebungen.reduce((a,q)=>a+q.saetze.filter(z=>!z.warm).length,0)} Sätzen`}</p></div><div class="startbild">${anim(aktiv.art==="lauf"?"laufen":animId(uebung(aktiv.uebungen[aktiv.i]?.id)))}</div></div>
   <a class="gross" href="#${aktiv.art==="lauf"?"lauf":"training"}">${ico("play")}Weitermachen</a></section>`
  :t?`<section class="start"><div class="startkopf"><div><p class="klein">Als Nächstes</p><h1>${esc(t.name)}</h1><p class="was">${kurzName(t)}<span>${dauer(t).replace(" · ","")}</span></p></div><div class="startbild">${anim(t.art==="lauf"?"laufen":animId(uebung(t.uebungen[0]?.id)))}</div></div>
   ${t.art==="lauf"?phasenBild(st):streifen(t)}
   ${n.hinweis?`<p class="hin">${esc(n.hinweis)}</p>`:""}
   <button class="gross" data-act="start" data-id="${esc(t.id)}">${ico("play")}Training starten</button>
   ${t.art==="lauf"||t.uebungen.length>3?`<button class="leise" data-act="kurz" data-id="${esc(t.id)}">Kein Bock? ${t.art==="lauf"?"Nur 15 Minuten":"Nur 3 Übungen"}</button>`:"<p></p>"}</section>`
   :`<section class="start leerstart"><h1>Leg dein erstes Training an.</h1><a class="gross" href="#plaene">Zu den Plänen</a></section>`}
  ${kart("breit woche","blau","blitz","Diese Woche",`<p class="gz"><b>${woche}</b> von ${ziel} Trainings</p>${wochenBalken()}<p class="ktxt">${woche>=ziel?"Geschafft. Alles Weitere ist Bonus.":woche===0?"Eine Einheit reicht für den Anfang.":`Noch ${ziel-woche} bis zum Ziel.`}</p>`,`<button class="kaend" data-act="zielneu">Ziel ändern</button><span class="ring" style="--v:${Math.min(1,woche/ziel)}"></span>`)}
  ${!aktiv&&andere.length?`<section class="breit oder"><h2>Lieber was anderes?</h2><ul>${andere.map(x=>`<li><button data-act="wahl" data-id="${esc(x.id)}" class="${x.art==="lauf"?"r":""}">${bild(x)}<b>${esc(x.name)}</b><small>${dauer(x).replace(" · ","")||kurzName(x)}</small></button></li>`).join("")}</ul></section>`:""}
  ${kart("","orange","flamme","Serie",`<p class="gz"><b>${sr}</b> ${sr===1?"Woche":"Wochen"}</p><div class="punkte" aria-hidden="true">${Array.from({length:8},(_,i)=>`<i class="${i<Math.min(8,sr)?"an":""}"></i>`).join("")}</div><p class="ktxt">${sr?"in Folge dabei":"Ein Training, und sie startet."}</p>`)}
  ${best?`<button class="kart" data-act="zurkurve" data-id="${esc(best.id)}" style="--k:var(--k-lila)"><span class="kh">${ico("pokal")}<b>Stärker</b></span><span class="gz"><b>+${fmt(+(best.p.p.at(-1).v-best.p.p[0].v).toFixed(2))}</b> kg</span>${spark(best.p.p.map(x=>x.v))}<span class="ktxt">${esc(nameVon(best.id))}</span></button>`
   :kart("","lila","pokal","Bestwerte",`<p class="gz"><b>${UEBUNGEN.length-1}</b> Übungen</p>${spark([1,1.4,1.3,2,2.6,3.4])}<p class="ktxt">Dein erster Satz ist gleich ein Bestwert.</p>`)}
  ${kart("breit lkart","gruen","schuh","Laufen",`<div class="zweit"><div><p class="gz"><b>${fmt(lm)}</b> Min.</p><p class="ktxt">diesen Monat gejoggt</p><p class="stz">Stufe ${laufStufe().i+1} von ${STUFEN.length}</p><p class="ktxt">${st.runden} × ${st.joggen} Min. joggen</p></div><div>${stufenBild()}<p class="ktxt">Minuten am Stück</p></div></div>`)}
  ${kart("breit","rot","koerper",leer7?"Heute dran":"Deine Muskeln",`<div class="zweit">${koerperBild(leer7?planMuskeln(t):m7)}${muskelListe(leer7?planMuskeln(t):m7)}</div><p class="ktxt">${leer7?`Sätze bei ${t?esc(t.name):"deinem Training"}`:"Sätze in den letzten 7 Tagen"}</p>`,pfeil("kurven","Zu den Kurven"))}
  ${essenKarte()}${monat()}${tagesUebung()}</div>`},

essen(){
  const l=essenPunkte(),k=tagKey(essenTag),ok=hole("einst","tag-"+k)?.ok||[],ek=hole("einst","einkauf")?.l||[],offen=ek.filter(x=>!x.ok).length,wo=wochenstart(Date.now());
  return kopf("Essen",`<a class="rund" href="#heute" aria-label="Zurück zu Heute">${ico("zu")}</a>`)+`<div class="spalten"><div><section class="kart" style="--k:var(--k-orange)"><div class="tagwahl" role="group" aria-label="Tag wählen">${Array.from({length:7},(_,i)=>{const d=new Date(wo);d.setDate(d.getDate()+i);const a=(hole("einst","tag-"+tagKey(d))?.ok||[]).filter(x=>l.some(p=>p.id===x)).length,z=d>Date.now();return `<button data-act="etag" data-t="${d.getTime()}" aria-pressed="${tagKey(d)===k}"${z?" disabled":""} aria-label="${datum(d)} ${a} von ${l.length}"><span>${TAGE[d.getDay()]}</span><i style="--v:${l.length?a/l.length:0}"></i></button>`}).join("")}</div>
   <div class="mkopf"><h2>${tageHer(essenTag)===0?"Heute":datum(essenTag)}</h2><span class="wert"><b>${ok.filter(x=>l.some(p=>p.id===x)).length}</b> von ${l.length}</span></div><ul class="haken">${l.map(p=>hakZeile("essen",p,ok.includes(p.id))).join("")}</ul>
   <button class="link" data-act="essenedit">Liste anpassen</button></section>
  <section class="kart" style="--k:var(--k-gruen)"><div class="kh">${ico("korb")}<h2>Einkaufsliste</h2>${ek.length?`<span class="wert"><b>${offen}</b> offen</span>`:""}</div>${ek.length?"":`<p class="ktxt">Noch leer. Füg etwas hinzu oder nimm die Meal-Prep-Liste.</p>`}<form id="ekform" class="ekneu"><input id="ekneu" maxlength="60" autocomplete="off" placeholder="Was fehlt?" aria-label="Neuer Eintrag"><button aria-label="Hinzufügen">${ico("plus")}</button></form>
   <ul class="haken">${ek.map(p=>hakZeile("einkauf",p,p.ok)).join("")}</ul><div class="reihe">${ek.length?`<button data-act="ekteil">Liste teilen</button>`:""}${ek.some(x=>x.ok)?`<button data-act="ekweg">Erledigte entfernen</button>`:""}<button data-act="ekprep">Meal-Prep-Liste einfügen</button></div></section></div><div>
  <section class="kart" style="--k:var(--k-blau)"><div class="kh">${ico("kalender")}<h2>Wochenplan</h2></div><p class="ktxt">Tipp auf einen Tag, um ihn zu ändern.</p><ul class="wplan">${wochenplan().map((t,i)=>`<li><button data-act="wtag" data-i="${i}"${i===wIndex(Date.now())?' class="heute"':""}><b>${WTAG[i]}</b><span>${t.map((x,k)=>x?`<span><small>${MAHL[k]}: </small>${esc(x)}</span>`:"").join("")||"Noch offen"}</span></button></li>`).join("")}</ul></section>
  <section class="kart" style="--k:var(--k-rot)"><div class="kh">${ico("topf")}<h2>Meal Prep</h2></div><ol class="schritte">${prepSchritte().map(x=>`<li><span>${esc(x)}</span></li>`).join("")}</ol><button class="link" data-act="prepedit">Schritte ändern</button><p class="ktxt">Spätestens nach einer Stunde kalt stellen. Gekochtes hält im Kühlschrank etwa drei Tage, was du später isst, kommt ins Gefrierfach und taut über Nacht im Kühlschrank auf. Nur einmal aufwärmen, bis es überall dampft.</p></section></div></div>`},

training(){
  if(!aktiv||aktiv.art!=="gym")return SEITEN.heute();
  const x=aktiv.uebungen[aktiv.i],u=uebung(x.id)||x,k=x.saetze.findIndex(s=>!s.ok),fertig=k<0,zeit=x.typ==="zeit",l=letzteSaetze(x.id,aktiv.id);
  const step=(feld,v,label,einheit)=>`<div class="step"><button data-act="minus" data-feld="${feld}" aria-label="${label} weniger">−</button><label><input id="in-${feld}" data-feld="${feld}" inputmode="decimal" autocomplete="off" value="${fmt(v)}" aria-label="${label}"><span>${einheit}</span></label><button data-act="plus" data-feld="${feld}" aria-label="${label} mehr">+</button></div>`;
  const alles=aktiv.uebungen.every(q=>q.saetze.every(s=>s.ok)),s=x.saetze[k];
  return `<header class="tkopf"><button class="rund" data-act="abbruch" aria-label="Training beenden">${ico("zu")}</button><b>${esc(aktiv.name)}${aktiv.kurz?" · kurz":""}${aktiv.nachtrag?" · "+datum(aktiv.start):""}</b><button class="rund" data-act="tliste" aria-label="Alle Übungen">${ico("plaene")}</button></header>
  <nav class="fort" aria-label="Übungen">${aktiv.uebungen.map((q,i)=>`<button data-act="spring" data-i="${i}" class="${i===aktiv.i?"da ":""}${q.saetze.every(z=>z.ok)?"ok":""}" aria-label="${esc(q.name)}"${i===aktiv.i?' aria-current="step"':""}><i></i></button>`).join("")}</nav>
  <div class="tspalten"><section class="ueb"><button class="uanim" data-act="info" data-id="${esc(x.id)}" aria-label="So geht ${esc(x.name)}">${anim(animId(u))}</button>
   <h1>${esc(x.name)}</h1>${notiz(x.id)?`<p class="notiz">${esc(notiz(x.id))}</p>`:""}<p class="ziel">${zielText(x.ziel,x.typ)}${l?` · zuletzt ${saetzeKurz(l.saetze,x.typ)}`:""}</p>
   ${x.mehr?`<p class="mehr">Alles geschafft. Heute eine Stufe mehr.</p>`:x.tipp?`<p class="mehr">${esc(x.tipp)}</p>`:!l&&x.typ==="gewicht"?`<p class="mehr">Erstes Mal: Am Ende sollten noch zwei saubere Wiederholungen gehen.</p>`:""}</section>
  <div><ol class="saetze">${x.saetze.map((z,i)=>i===k?`<li class="jetzt"><p>${z.warm?"Aufwärmsatz":`Satz ${x.saetze.slice(0,i+1).filter(q=>!q.warm).length} von ${x.saetze.filter(q=>!q.warm).length}`}</p>${zeit||NACH_ID[x.id]?.hilfe?"":step("kg",z.kg,x.typ==="koerper"?"Zusatzgewicht":"Gewicht",x.typ==="koerper"?"kg extra":"kg")}${step("wdh",z.wdh,zeit?"Sekunden":"Wiederholungen",zeit?"Sek.":"Wdh.")}</li>`
    :`<li class="${z.ok?"ok":""}"><button data-act="satz" data-i="${i}"${z.ok?"":" disabled"}><span>${z.warm?"W":x.saetze.slice(0,i+1).filter(q=>!q.warm).length}</span><b>${satzText(z,x.typ)}</b>${z.ok?ico("haken"):""}</button></li>`).join("")}</ol>
  <div class="satzakt"><button class="link" data-act="satzplus">+ Satz</button>${x.saetze.length>1&&!fertig?`<button class="link" data-act="satzminus">− Satz</button>`:""}${x.typ==="gewicht"&&!x.saetze.some(q=>q.ok||q.warm)?`<button class="link" data-act="warm">+ Aufwärmsatz</button>`:""}<button class="link" data-act="tausch">Gerät besetzt?</button></div></div></div>
  <div class="unten">${aktiv.pause?`<div id="pause" class="pause"><i id="pbalken"></i><div><span id="plabel">Pause</span><b id="pzeit">0:00</b></div><button data-act="p30">+30</button><button data-act="phalt">${aktiv.pause.rest!=null?"Weiter":"Stopp"}</button><button data-act="pweg" aria-label="Pause beenden">${ico("zu")}</button></div>`:""}
   ${alles?`<button class="gross" data-act="fertig">Training abschließen</button>`:fertig?`<button class="gross" data-act="next">Nächste Übung</button>`:`<div class="satzreihe">${x.saetze.filter(z=>!z.ok).length>1?`<button data-act="alle" aria-label="Alle übrigen Sätze fertig, wie geplant">${ico("haken")}Alle ${x.saetze.filter(z=>!z.ok).length}</button>`:""}<button class="gross" data-act="ok">Satz fertig</button></div>`}</div>`},

lauf(){
  if(!aktiv||aktiv.art!=="lauf")return SEITEN.heute();
  const z=laufZeit(),ph=laufPhase(z)||{i:aktiv.phasen.length-1,p:aktiv.phasen.at(-1),rest:0,anteil:1},nx=aktiv.phasen[ph.i+1],runden=aktiv.phasen.filter(p=>p.j).length,r=aktiv.phasen.slice(0,ph.i+1).filter(p=>p.j).length;
  return `<header class="tkopf"><button class="rund" data-act="abbruch" aria-label="Lauf beenden">${ico("zu")}</button><b>${esc(aktiv.name)}${aktiv.kurz?" · kurz":""}</b><button class="rund" data-act="lton" aria-label="Ansagen" aria-pressed="${einst().stimme}">${ico(einst().stimme?"laut":"stumm")}</button></header>
  <section class="lauf ${ph.p.j?"schnell":""}">${anim("laufen")}<p>${r?`Runde ${r} von ${runden}`:"Zügig gehen"}</p><h1>${ph.p.n}</h1><div id="lzeit" class="riesig">${uhr(Math.ceil(ph.rest))}</div><div class="lbahn"><i id="lbalken"></i></div><div class="phasen lp" aria-hidden="true">${aktiv.phasen.map((q,i)=>`<i class="${q.j?"j":""}${i<ph.i?" ok":i===ph.i?" da":""}" style="flex:${q.s}"></i>`).join("")}</div><p class="dann">${nx?`Danach: ${nx.n}, ${Math.round(nx.s/60)} Min.`:"Letzter Abschnitt"}</p></section>
  <p class="warn">Druck oder Schmerzen in der Brust, Schwindel, Herzstolpern oder ungewöhnliche Atemnot? Sofort aufhören und erst zum Arzt.</p>
  <div class="unten"><div class="drei"><button data-act="lzur" aria-label="Abschnitt zurück">${ico("zurueck")}</button><button class="gross" data-act="lhalt">${aktiv.laeuft?"Anhalten":"Weiter"}</button><button data-act="lvor" aria-label="Abschnitt überspringen">${ico("weiter")}</button></div><button class="leise" data-act="lende">Lauf beenden und eintragen</button></div>`},

plaene(){
  const nx=naechstes()?.t.id;
  return kopf("Pläne",`<button class="rund hell" data-act="tneu" aria-label="Neues Training">${ico("plus")}</button>`)+`<button class="bauknopf" data-act="baukasten"><span class="bki">${ico("zauber")}</span><span><b>Workout zusammenstellen lassen</b><small>Geräte und Muskeln wählen, Forge baut den Rest</small></span>${ico("weiter")}</button>
  <ul class="karten">${trainings().map(t=>{const l=t.art==="lauf",st=STUFEN[laufStufe().i],mu=l?["Ausdauer"]:[...new Set(t.uebungen.map(z=>uebung(z.id)?.muskel).filter(Boolean))];return `<li class="${l?"r":""}"><button data-act="tedit" data-id="${esc(t.id)}"><span class="pbilder">${l?anim("laufen","",true)+phasenBild(st):t.uebungen.slice(0,3).map(z=>anim(animId(uebung(z.id)),"",true)).join("")}</span><span class="mkopf"><h2>${esc(t.name)}</h2>${ico("weiter")}</span><p>${l?`Woche ${st.wochen}: ${kurzName(t)}, je 1 Min. gehen`:t.uebungen.map(z=>esc(name(uebung(z.id)))).join(", ")||"Noch leer"}</p><span class="tags">${mu.map(m=>`<i style="--k:${gk(m)}">${esc(m)}</i>`).join("")}</span></button><div class="pfuss"><button class="mini${t.id===nx?" dran":""}" data-act="start" data-id="${esc(t.id)}">${ico("play")}Starten</button><small>${dauer(t).replace(" · ","")}${t.plan?"<br>im Wochenplan":""}</small></div></li>`}).join("")}</ul>`},

uebungen(){
  const f=filter,m=[...new Set(uebungen().map(u=>u.muskel))],l=uebungen().filter(u=>!f||u.muskel===f);
  return kopf("Übungen",`<button class="rund hell" data-act="uneu" aria-label="Eigene Übung anlegen">${ico("plus")}</button>`)+suchfeld()+`<div class="chips" role="group" aria-label="Muskelgruppe"><button data-act="filter" data-f="" aria-pressed="${!f}">Alle</button>${m.map(x=>`<button data-act="filter" data-f="${esc(x)}" aria-pressed="${f===x}">${esc(x)}</button>`).join("")}</div>
  <ul class="raster">${(f?[f]:m).map(g=>`${f?"":`<li class="gruppe" style="--k:${gk(g)}"><h2>${esc(g)}</h2></li>`}${l.filter(u=>u.muskel===g).map(u=>`<li ${sDaten(u)} style="--k:${gk(u.muskel)}"><button data-act="info" data-id="${esc(u.id)}"><span class="ubild">${anim(animId(u),"",true)}</span><b>${esc(u.name)}</b><small>${NACH_ID[u.id]?Object.fromEntries(GERAETE)[geraetVon(u)]:"Eigene"}</small></button></li>`).join("")}`).join("")}</ul>`+keine},

kurven(){
  const e=einheiten(),ids=[...new Set(e.filter(x=>x.art==="gym").flatMap(x=>x.uebungen.filter(u=>u.saetze.some(satzOk)).map(u=>u.id)))],hatLauf=e.some(x=>x.art==="lauf");
  if(!e.length)return kopf("Kurven")+`<div class="spalten"><div><section class="kart kurve bsp"><p class="kname">Noch keine Kurve.</p><p class="ktxt">So sieht es nach ein paar Trainings aus:</p><div class="kzahl"><span class="riesig">52,5 <small>kg</small></span><b class="plus">+12,5 kg</b></div>${spark([40,40,42.5,45,45,47.5,50,50,52.5],70)}<p class="ktxt">Beispiel, nicht deine Werte.</p><a class="gross" href="#heute">${ico("play")}Zum ersten Training</a></section>${koerperkarte()}</div><div>${wochen12()}${meilen()}</div></div>`;
  if(!kurve||(kurve!=="lauf"&&!ids.includes(kurve))||(kurve==="lauf"&&!hatLauf))kurve=ids[0]||"lauf";
  return kopf("Kurven")+`<label class="wahl"><span>Übung</span><select data-act="kurve">${hatLauf?`<option value="lauf"${kurve==="lauf"?" selected":""}>Laufband</option>`:""}${ids.map(i=>`<option value="${esc(i)}"${kurve===i?" selected":""}>${esc(nameVon(i))}</option>`).join("")}</select></label>
  <div class="spalten"><div>${diagramm()}<section class="kacheln"><h2>Alle Übungen</h2><ul>${[...(hatLauf?["lauf"]:[]),...ids].map(i=>{const x=reihe(i,"kg"),q=x.p,d=q.length?+(q.at(-1).v-q[0].v).toFixed(2):0;return q.length?`<li><button data-act="zurkurve" data-id="${esc(i)}" aria-pressed="${kurve===i}" style="--k:${i==="lauf"?"var(--k-gruen)":gk(uebung(i)?.muskel)}"><span>${esc(i==="lauf"?"Laufband":nameVon(i))}</span>${spark(q.map(y=>y.v),44)}<b>${fmt(q.at(-1).v)} ${x.einheit}</b><small class="${d>0?"plus":""}">${d>0?"+":d<0?"−":"±"}${fmt(Math.abs(d))}</small></button></li>`:""}).join("")}</ul></section></div><div>${wochen12()}${koerperkarte()}${meilen()}<div class="kart klappen">${bestwerte()}${kalender()}</div><section class="kart"><div class="mkopf"><h2>Trainings</h2><button class="link" data-act="nachtrag">Nachtragen</button></div><ul class="liste">${e.slice(0,mehr).map(zeileEinheit).join("")}</ul>${e.length>mehr?`<button class="leise" data-act="mehr">Mehr anzeigen</button>`:""}</section></div></div>`},

konto(){
  const s=einst();
  return kopf("Konto")+
  (!sb?`<section class="kasten"><h2>Nur auf diesem Gerät</h2><p>Deine Trainings liegen im Browser dieses Geräts.</p></section>`:nutzer?`<section class="kasten"><h2>${esc(nutzer.email)}</h2><p>Deine Trainings sind auf allen Geräten gleich. <span id="stand" class="stand"></span></p><div class="reihe"><button data-act="pwneu">Passwort ändern</button><button data-act="abmelden">Abmelden</button></div></section><div id="einl"></div>`:anmeldung())+
  `<section class="kasten"><h2>Aussehen</h2><h3>Farbe</h3><div class="farben" role="group" aria-label="Farbe">${FARBEN.map(([n,f])=>`<button data-act="farbe" data-f="${f}" aria-label="${n}" aria-pressed="${s.farbe===f}" style="--f:${f}"><i></i></button>`).join("")}<label class="bunt${FARBEN.some(x=>x[1]===s.farbe)?"":" an"}" style="--f:${HEX.test(s.farbe)?s.farbe:FARBE}"><i></i><input type="color" data-act="eigenfarbe" value="${HEX.test(s.farbe)?s.farbe:FARBE}" aria-label="Eigene Farbe"></label></div>
  <h3>Hintergrund</h3><div class="chips um" role="group" aria-label="Hintergrund">${GRUENDE.map(([k,n])=>`<button data-act="grund" data-g="${k}" aria-pressed="${s.grund===k}">${n}</button>`).join("")}</div><ul class="liste"><li><button class="zeile" data-act="figur"><i class="zi" style="--k:var(--k-rot)">${ico("koerper")}</i><span>Deine Figur anpassen</span>${ico("weiter")}</button></li></ul></section>
  <section class="kasten"><h2>Training</h2><label class="feld quer"><span>Pause pro Satz</span><select data-act="epause">${[45,60,75,90,120,150,180].map(p=>`<option value="${p}"${p===s.pause?" selected":""}>${p} Sekunden</option>`).join("")}</select></label>
  <label class="feld quer"><span>Ziel pro Woche</span><select data-act="eziel">${[1,2,3,4,5,6].map(p=>`<option value="${p}"${p===s.ziel?" selected":""}>${p} ${p===1?"Einheit":"Einheiten"}</option>`).join("")}</select></label>
  <label class="schalter"><input type="checkbox" data-act="eton"${s.ton?" checked":""}><span>Ton am Ende der Pause</span></label><label class="schalter"><input type="checkbox" data-act="estimme"${s.stimme?" checked":""}><span>Ansagen beim Laufen</span></label><p class="ktxt">Kein Ton? Schalte am iPhone den Stummmodus aus.</p></section>
  <section class="kasten"><h2>Deine Daten</h2><ul class="liste">${[["export","Sicherung speichern","sichern","blau"],["import","Sicherung laden","laden","gruen"],["vorlagen","Gelöschte Vorlagen zurückholen","plaene","orange"],["daten","Was wird gespeichert?","info","lila"]].map(([a,t,i,k])=>`<li><button class="zeile" data-act="${a}"><i class="zi" style="--k:var(--k-${k})">${ico(i)}</i><span>${t}</span>${ico("weiter")}</button></li>`).join("")}</ul>${nutzer?`<button class="link rot" data-act="kontoweg">Konto und alle Daten löschen</button>`:""}</section>`}
};
const tagKey=t=>{const d=new Date(t);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
/* Monat auf einen Blick: Akzentfarbe = Gym, --lauf = Laufen */
let monAb=0;
function monat(){
  const h=new Date(),m=new Date(h.getFullYear(),h.getMonth()+monAb,1),e=einheiten(),tage={},ende=new Date(m.getFullYear(),m.getMonth()+1,1);
  e.forEach(x=>{if(x.start>=m&&x.start<ende)(tage[new Date(x.start).getDate()]??=[]).push(x)});
  const l=Object.values(tage).flat(),gym=l.filter(x=>x.art==="gym").length,lauf=l.length-gym,leer=(m.getDay()+6)%7,n=new Date(ende-1).getDate(),frueher=e.some(x=>x.start<m);
  return `<section class="kart breit monat" style="--k:var(--k-rot)"><div class="kh">${ico("kalender")}<h2>${m.toLocaleDateString("de-DE",{month:"long",...(m.getFullYear()!==h.getFullYear()?{year:"numeric"}:{})})}</h2><button class="rund" data-act="mon" data-r="-1" aria-label="Voriger Monat"${frueher||monAb>-12?"":" disabled"}>${ico("zurueck")}</button><button class="rund" data-act="mon" data-r="1" aria-label="Nächster Monat"${monAb<0?"":" disabled"}>${ico("weiter")}</button></div>
  <p class="msumme"><b class="tgym">${gym}</b> Gym <b class="tlauf">${lauf}</b> Laufen</p>
  <div class="mgitter">${["Mo","Di","Mi","Do","Fr","Sa","So"].map(t=>`<span>${t}</span>`).join("")}${"<i></i>".repeat(leer)}${Array.from({length:n},(_,i)=>{const t=i+1,x=tage[t]||[],g=x.some(q=>q.art==="gym"),r=x.some(q=>q.art==="lauf"),d=new Date(m.getFullYear(),m.getMonth(),t),z=d>h,heute=tagKey(d)===tagKey(h);
    return `<button class="${g?"g":""}${r?" l":""}${heute?" heute":""}" data-act="tag" data-t="${d.getTime()}"${z?" disabled":""} aria-label="${t}.${m.getMonth()+1}.${g?", Gym":""}${r?", Laufen":""}"${heute?' aria-current="date"':""}>${t}</button>`}).join("")}</div>
  <p class="ktxt">${muster()}</p>${l.length?`<button class="link" data-act="rueck" data-t="${m.getTime()}">Monat im Rückblick${ico("weiter")}</button>`:""}</section>`}
function rueckblick(t){
  const m=new Date(+t),ende=new Date(m.getFullYear(),m.getMonth()+1,1),davor=new Date(m.getFullYear(),m.getMonth()-1,1),e=einheiten(),l=e.filter(x=>x.start>=m&&x.start<ende),alt=e.filter(x=>x.start<m),vor=alt.filter(x=>x.start>=davor).length,n=d=>d.toLocaleDateString("de-DE",{month:"long"});
  const saetze=l.reduce((s,x)=>s+(x.uebungen||[]).reduce((b,u)=>b+u.saetze.filter(satzOk).length,0),0),min=l.reduce((s,x)=>s+(x.lauf?.minuten||0),0),mu=Object.entries(muskeln(l)).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]);
  const best=[...new Set(l.flatMap(x=>(x.uebungen||[]).map(u=>u.id)))].filter(id=>{const typ=uebung(id)?.typ||"gewicht",a=bestVon(id,typ,alt);return a>=0&&bestVon(id,typ,l)>a}).map(nameVon);
  return {titel:n(m),z:[[l.length,l.length===1?"Training":"Trainings"],...(saetze?[[saetze,"Sätze"]]:[]),...(min?[[fmt(min),"Min. gejoggt"]]:[])],s:[l.length>vor&&vor?`${l.length-vor} mehr als im ${n(davor)}.`:"",mu.length?`Am meisten dran: ${mu.join(" und ")}.`:"",best.length?`Stärker geworden bei: ${best.join(", ")}.`:""].filter(Boolean)}}
/* Muster aus den letzten 12 Wochen */
function muster(){
  const e=einheiten().filter(x=>tageHer(x.start)<84);if(e.length<5)return "Ab fünf Trainings siehst du hier, an welchen Tagen du am ehesten gehst.";
  const w=Array(7).fill(0),z={morgens:0,mittags:0,nachmittags:0,abends:0};e.forEach(x=>{const d=new Date(x.start);w[d.getDay()]++;if(!x.nachtrag){const s=d.getHours();z[s<11?"morgens":s<14?"mittags":s<18?"nachmittags":"abends"]++}});
  const lang=["sonntags","montags","dienstags","mittwochs","donnerstags","freitags","samstags"],top=w.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]),best=top.filter(x=>x[0]===top[0][0]).slice(0,2).map(x=>lang[x[1]]),zeit=Object.entries(z).sort((a,b)=>b[1]-a[1])[0],nie=w.map((v,i)=>v?null:lang[i]).filter(Boolean);
  const erst=Math.min(...e.map(x=>x.start)),wochen=Math.max(1,(tageHer(erst)+1)/7),schnitt=e.length/wochen;
  return `Am häufigsten ${best.join(" und ")}${zeit[1]>=e.length/2?", meist "+zeit[0]:""}. Im Schnitt ${fmt(Math.round(schnitt*10)/10)}-mal pro Woche.${nie.length&&nie.length<4&&e.length>7?` Nie ${nie.join(", ")}.`:""}`}
function serie(){const e=einheiten();let s=0;for(let w=0;w<520;w++){const a=wochenstart(Date.now());a.setDate(a.getDate()-7*w);const b=new Date(a);b.setDate(b.getDate()+7);if(e.some(x=>x.start>=a&&x.start<b))s++;else if(w)break}return s}
/* Essen: Haken statt Kalorien */
const ESSEN=[["fr","Eiweiß zum Frühstück"],["mi","Eiweiß zum Mittagessen"],["ab","Eiweiß zum Abendessen"],["ge","Gemüse gegessen"],["ob","Obst gegessen"],["wa","Vor allem Wasser getrunken"]].map(([id,text])=>({id,text}));
const PREP=["Hähnchenbrust, 650 g","Eier, 15 Stück","Hähnchenaufschnitt","Naturjoghurt, 500 g","Käse","Brokkoli (TK), 500 g","Erbsen und Möhren (TK), 300 g","Spinat (TK)","Fischfilet (TK)","Bananen, 5 Stück","Äpfel, 5 Stück","Kartoffeln, 1 kg","Salat","Gurke","Tomaten, 500 g","Nudeln, 500 g","Reis, 500 g","Tomatenpesto","Wraps","Vollkornbrot","Haferflocken","Sojasauce"];
/* Wochenplan: Index 0 = Montag, je Frühstück, Mittag, Abend */
const MAHL=["Frühstück","Mittag","Abend"],WTAG=["Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag","Sonntag"];
const WOCHE=[["Brot, 2 gekochte Eier, Obst","Pesto-Nudeln mit Hähnchen","Wraps mit Ei, Käse, Salat"],["Brot, 2 gekochte Eier, Obst","Pesto-Nudeln mit Hähnchen","Kartoffeln, Rührei, Spinat"],["Joghurt, Haferflocken, Banane","Pesto-Nudeln mit Hähnchen","Wraps mit Hähnchenaufschnitt"],["Brot, 2 gekochte Eier, Obst","Reis mit Hähnchen","Brot, Käse, Gurke, Tomaten"],["Joghurt, Haferflocken, Banane","Reis mit Hähnchen","Fisch mit Kartoffeln"],["Nutella-Brot, Obst","Was es zu Hause gibt","Tiefkühlpizza mit Salat"],["Rührei mit Brot","Was es zu Hause gibt","Rest vom Kochen"]];
const PREPTEXT=["6 Eier 10 Minuten hart kochen, abschrecken und mit Schale kühlen.","300 g Nudeln und 160 g Reis kochen.","650 g Hähnchen würfeln und braten, bis innen nichts mehr rosa ist. Brett, Messer und Hände danach heiß mit Spülmittel waschen.","Nudeln mit Brokkoli, Tomatenpesto und gut der Hälfte vom Hähnchen auf 3 Dosen verteilen.","Reis mit Erbsen, Möhren, Sojasauce und dem Rest auf 2 Dosen verteilen."];
const wochenplan=()=>{const w=hole("einst","woche")?.w;return WOCHE.map((t,i)=>w?.[i]||t)};
const wIndex=t=>(new Date(t).getDay()+6)%7,prepSchritte=()=>hole("einst","prep")?.l||PREPTEXT;
let essenTag=Date.now();
const essenPunkte=()=>hole("einst","essen")?.punkte||ESSEN;
const hakZeile=(w,p,ok)=>`<li><button data-act="hak" data-w="${w}" data-id="${esc(p.id)}" role="checkbox" aria-checked="${!!ok}"><i>${ico("haken")}</i><span>${esc(p.text)}</span></button></li>`;
function essenKarte(){const l=essenPunkte(),ok=(hole("einst","tag-"+tagKey(Date.now()))?.ok||[]).filter(x=>l.some(p=>p.id===x)),ek=(hole("einst","einkauf")?.l||[]).filter(x=>!x.ok).length;
  return `<section class="kart breit essenk" style="--k:var(--k-orange)"><div class="kh">${ico("essen")}<h2>Essen heute</h2>${pfeil("essen","Plan und Einkauf")}</div>${(()=>{const t=wochenplan()[wIndex(Date.now())];return t.some(Boolean)?`<ul class="heuteessen">${t.map((x,k)=>x?`<li>${ico(["sonne","teller","mond"][k])}<span><small>${MAHL[k]}</small>${esc(x)}</span></li>`:"").join("")}</ul>`:""})()}${!l.length?"":klappe("essen","<b>Abhaken</b>",`<ul class="haken">${l.map(p=>hakZeile("essen",p,ok.includes(p.id))).join("")}</ul>`,`${ok.length} von ${l.length}`)}</section>`}
/* Erster Start: drei Fragen, dann passt der Plan */
let wk={ort:"gym",ziel:"beides",tage:3};
const neuling=()=>!aktiv&&!Object.keys(items).length&&(!nutzer||geladen)&&!lies("forge.willkommen",false);
function willkommen(){const c=(k,v,t)=>`<button data-act="wk" data-k="${k}" data-v="${v}" aria-pressed="${String(wk[k])===String(v)}">${t}</button>`;
  return `<header class="kopf"><p class="marke">Forge</p></header><section class="will"><div class="willbild">${anim("klimmzug")}</div><h1>Drei Fragen, dann geht's los.</h1>
  <p class="frage">Wo trainierst du?</p><div class="chips um">${c("ort","gym","Im Gym")}${c("ort","hantel","Zu Hause mit Hanteln")}${c("ort","koerper","Zu Hause ohne Geräte")}</div>
  <p class="frage">Was willst du?</p><div class="chips um">${c("ziel","muskeln","Muskeln")}${c("ziel","ausdauer","Ausdauer")}${c("ziel","beides","Beides")}</div>
  <p class="frage">Wie oft pro Woche?</p><div class="chips um">${[2,3,4].map(n=>c("tage",n,n+"-mal")).join("")}</div>
  <button class="gross" data-act="wkok">Plan erstellen</button>${sb&&!nutzer?`<a class="leise wklink" href="#konto">Ich habe schon ein Konto oder einen Code</a>`:""}</section>`}
function planBauen(){
  const {ort,ziel,tage}=wk,z=(id,s,a,b)=>({id,saetze:s,von:a,bis:b}),P={hantel:[["kniebeuge",3,8,12],["liegestuetz",3,6,12],["rudern-kh",3,8,12],["seitheben",2,12,15],["plank",3,30,45]],hantel2:[["kreuzheben-rum",3,8,12],["ausfallschritt",3,8,12],["liegestuetz",3,6,12],["bizepscurls",2,10,12],["crunch",3,10,15]],koerper:[["liegestuetz",3,5,12],["crunch",3,10,15],["plank",3,20,40]],koerper2:[["plank",3,20,40],["liegestuetz",3,5,12],["crunch",3,10,15]]};
  if(ort!=="gym"){["gym-a","gym-b"].forEach((id,i)=>{const l=P[ort+(i?"2":"")].map(x=>z(...x));if(ort==="koerper"){l.unshift(z("kb-frei",3,10,15));if(i)l.splice(1,0,z("af-frei",3,8,12))}setze("training",id,{id,name:i?"Ganzkörper B":"Ganzkörper A",art:"gym",plan:true,ort:"Zu Hause",uebungen:l})});
    if(ort==="koerper"){const k=(id,n,a,t)=>setze("uebung",id,{id,name:n,muskel:"Beine",typ:"koerper",start:0,schritt:2.5,tipp:t,anim:a});k("kb-frei","Kniebeugen ohne Gewicht","kniebeuge",NACH_ID.kniebeuge.tipp.replace("Hantel vor der Brust halten. ",""));k("af-frei","Ausfallschritte ohne Gewicht","ausfallschritt",NACH_ID.ausfallschritt.tipp)}}
  const lauf=VORLAGEN.find(t=>t.id==="laufband");
  if(ziel==="muskeln")setze("training","laufband",{...lauf,plan:false});
  if(ziel==="ausdauer")setze("training","gym-b",{...training("gym-b"),plan:false});
  if(ort!=="gym"&&ziel!=="muskeln")setze("training","laufband",{...lauf,name:"Laufen",ort:"Draußen oder Laufband"});
  setzeEinst({ziel:tage});sichern("forge.willkommen",true)}
let filter="",kurve=null,mehr=5,kModus="kg",punkt=null,kTab="login",code="";
let suche="",sGeraet="";
const suchfeld=()=>`<div class="suche"><label>${ico("suche")}<input id="suche" type="search" autocomplete="off" placeholder="Suchen" aria-label="Übung suchen" value="${esc(suche)}"></label><select id="sgeraet" aria-label="Gerät"><option value="">Alle Geräte</option>${GERAETE.map(([v,t])=>`<option value="${v}"${v===sGeraet?" selected":""}>${t}</option>`).join("")}</select></div>`;
const sDaten=u=>`data-n="${esc((u.name+" "+u.muskel).toLowerCase())}" data-g="${geraetVon(u)}"`;
function suchen(){const f=$("#blatt").open&&$("#blatt #suche")?$("#blatt"):$("#view");if(!$("#suche",f))return;suche=$("#suche",f).value;sGeraet=$("#sgeraet",f).value;const w=suche.toLowerCase().trim().split(/\s+/);let n=0,kopf=null,da=0;
  f.querySelectorAll("[data-n],.gruppe").forEach(l=>{if(l.classList.contains("gruppe")){if(kopf)kopf.hidden=!da;kopf=l;da=0;return}const ok=w.every(x=>l.dataset.n.includes(x))&&(!sGeraet||l.dataset.g===sGeraet);l.hidden=!ok;if(ok){n++;da++}});if(kopf)kopf.hidden=!da;$(".keine",f).hidden=n>0}
const keine='<p class="keine ktxt" hidden>Nichts gefunden. Ändere die Suche, oder leg eine eigene Übung an.</p>';
const nameVon=id=>uebung(id)?.name||einheiten().flatMap(e=>e.uebungen||[]).find(u=>u.id===id)?.name||"Übung";
/* gleiche Sätze nur einmal nennen, Zahl und Einheit bleiben in einer Zeile */
const saetzeKurz=(l,typ)=>{const t=l.map(s=>satzText(s,typ).replaceAll(" ","\u00a0"));return t.every(x=>x===t[0])?t[0]:t.join(", ")};
const satzText=(s,typ)=>typ==="zeit"?`${fmt(s.wdh)}\u00a0Sek.`:typ==="koerper"&&!s.kg?`${fmt(s.wdh)}\u00a0Wdh.`:`${typ==="koerper"?"+":""}${fmt(s.kg)}\u00a0kg\u00a0×\u00a0${fmt(s.wdh)}`;
function zeileEinheit(e){const n=e.art==="lauf"?`${fmt(e.lauf.minuten)} Min. gejoggt`:`${e.uebungen.reduce((s,u)=>s+u.saetze.filter(satzOk).length,0)} Sätze`;
  return `<li><button class="zeile" data-act="einheit" data-id="${esc(e.id)}"><span><b>${esc(e.name)}</b><small>${datum(e.start)} · ${n}</small></span><small>${herText(e.start)}</small></button></li>`}

/* ---------- Kurve ---------- */
function reihe(kurve=KU(),kModus=kM()){
  const e=einheiten().slice().reverse();
  if(kurve==="lauf"&&kModus==="kmh"&&e.some(x=>x.lauf?.kmh))return {typ:"lauf",einheit:"km/h",titel:"Tempo beim Joggen",p:e.filter(x=>x.lauf?.kmh).map(x=>({t:x.start,v:x.lauf.kmh,txt:`${fmt(x.lauf.minuten)} Min. mit ${fmt(x.lauf.kmh)} km/h`}))};
  if(kurve==="lauf")return {typ:e.some(x=>x.lauf?.kmh)?"lauf":"",einheit:"Min.",titel:"Minuten gejoggt",p:e.filter(x=>x.art==="lauf").map(x=>({t:x.start,v:x.lauf.minuten,txt:`${fmt(x.lauf.minuten)} Min.`}))};
  const p=[];let typ=uebung(kurve)?.typ;
  e.forEach(x=>{if(x.art!=="gym")return;const u=x.uebungen.find(q=>q.id===kurve),s=u?.saetze.filter(satzOk);if(!s?.length)return;typ=typ||u.typ;
    const best=s.reduce((a,b)=>(typ==="gewicht"?kraft(b)>kraft(a):b.wdh>a.wdh)?b:a),schwer=Math.max(...s.map(z=>z.kg||0));
    p.push({t:x.start,v:typ!=="gewicht"?best.wdh:kModus!=="kraft"?schwer:+kraft(best).toFixed(1),txt:s.map(z=>satzText(z,typ)).join(", ")})});
  return {typ,einheit:typ==="gewicht"?"kg":typ==="zeit"?"Sek.":"Wdh.",titel:typ==="gewicht"?(kModus!=="kraft"?"Schwerster Satz":"Kraftwert"):typ==="zeit"?"Längster Satz":"Meiste Wiederholungen",p}}
const KU=()=>kurve,kM=()=>kModus;let zeitraum="max",kd=null;
const ZR=[["1m","1 M",31],["3m","3 M",92],["1j","1 J",366],["max","Max",1e5]];
function diagramm(){
  const r=reihe(),alle=r.p;if(!alle.length)return "";
  const tage=ZR.find(z=>z[0]===zeitraum)[2],nah=alle.filter(q=>tageHer(q.t)<tage),p=nah.length?nah:alle.slice(-1),B=360,H=230,l=6,re=12,o=24,u=26;
  const i=punkt!=null&&p[punkt]?punkt:p.length-1,vs=p.map(q=>q.v);let a=Math.min(...vs),b=Math.max(...vs);const luft=Math.max((b-a)*.15,b*.03,.5);a-=luft;b+=luft;
  const t0=p[0].t,t1=p.at(-1).t,X=q=>p.length===1?B/2:l+(q.t-t0)/(t1-t0||1)*(B-l-re),Y=v=>H-u-(v-a)/(b-a)*(H-o-u);
  kd={p:p.map(q=>({...q,x:X(q),y:Y(q.v)})),r,erst:p[0].v};
  const punkte=p.map(q=>`${X(q).toFixed(1)} ${Y(q.v).toFixed(1)}`).join("L");
  return `<section class="kart kurve${KU()==="lauf"?" lk":""}"><p class="kname">${esc(KU()==="lauf"?"Laufband":nameVon(KU()))}</p><div class="kzahl"><span class="riesig"><span id="kz">${fmt(p[i].v)}</span> <small>${r.einheit}</small></span><span id="kdiff">${diffText(i)}</span></div><p class="ktxt" id="kdat">${r.titel}, ${datum(p[i].t)}</p>
  <svg viewBox="0 0 ${B} ${H}" role="group" aria-label="${esc(r.titel)} von ${esc(KU()==="lauf"?"Laufband":nameVon(KU()))}: zuerst ${fmt(p[0].v)}, zuletzt ${fmt(p.at(-1).v)} ${r.einheit}"><defs><linearGradient id="kv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--kl)" stop-opacity=".42"/><stop offset="1" stop-color="var(--kl)" stop-opacity="0"/></linearGradient></defs>
  ${p.length>1?`<path class="gitter" d="M0 ${Y(p[0].v)}H${B}"/><path fill="url(#kv)" d="M${X(p[0])} ${H-u}L${punkte}L${X(p.at(-1))} ${H-u}Z"/><path class="linie" d="M${punkte}"/>`:""}
  <path class="cur" id="kcur" d="M${X(p[i])} 8V${H-u}"/>
  ${p.map((q,k)=>`<g data-act="punkt" data-i="${k}" tabindex="0" role="button" aria-label="${datum(q.t)}: ${esc(q.txt)}"><circle class="ziel" cx="${X(q)}" cy="${Y(q.v)}" r="16"/><circle class="pkt" cx="${X(q)}" cy="${Y(q.v)}" r="${p.length>24?0:3}"/></g>`).join("")}
  <circle class="halo" id="khal" cx="${X(p[i])}" cy="${Y(p[i].v)}" r="12"/><circle class="kpk" id="kpk" cx="${X(p[i])}" cy="${Y(p[i].v)}" r="6"/>
  <text x="${l}" y="${H-6}">${p.length>1?datum(t0).slice(4):""}</text><text x="${p.length>1?B-re:B/2}" y="${H-6}" text-anchor="${p.length>1?"end":"middle"}">${datum(t1).slice(4)}</text></svg>
  <div class="zr" role="group" aria-label="Zeitraum">${ZR.map(([k,t])=>`<button data-act="kzr" data-z="${k}" aria-pressed="${zeitraum===k}">${t}</button>`).join("")}</div>
  <p class="ktxt" id="ktx">${esc(p[i].txt)}</p>${alle.length===1?`<p class="ktxt">Ab dem zweiten Mal wird daraus eine Kurve.</p>`:""}
  ${r.typ==="lauf"?`<div class="chips um"><button data-act="kmodus" data-m="kg" aria-pressed="${kM()!=="kmh"}">Minuten</button><button data-act="kmodus" data-m="kmh" aria-pressed="${kM()==="kmh"}">Tempo</button></div>`:""}
  ${r.typ==="gewicht"?`<div class="chips um"><button data-act="kmodus" data-m="kg" aria-pressed="${kM()!=="kraft"}">Gewicht</button><button data-act="kmodus" data-m="kraft" aria-pressed="${kM()==="kraft"}">Kraftwert</button></div>${kM()==="kraft"?`<p class="ktxt">Der Kraftwert schätzt aus Gewicht und Wiederholungen, wie viel du einmal schaffen würdest. So steigt die Kurve auch, wenn du mehr Wiederholungen machst.</p>`:""}`:""}</section>`}
function diffText(i){const d=+(kd.p[i].v-kd.erst).toFixed(2);return kd.p.length>1?`<b class="${d>0?"plus":""}">${d>0?"+":d<0?"−":"±"}${fmt(Math.abs(d))} ${kd.r.einheit}</b>`:""}
/* mit dem Finger über die Kurve: nur Zahl und Punkt ändern sich */
function wischen(e){const s=e.target.closest?.(".kurve:not(.bsp) svg");if(!s||!kd||!$("#kz")||(e.pointerType==="mouse"&&!e.buttons&&e.type==="pointerdown"))return;const b=s.getBoundingClientRect(),x=(e.clientX-b.left)/b.width*360;let i=0;kd.p.forEach((q,k)=>{if(Math.abs(q.x-x)<Math.abs(kd.p[i].x-x))i=k});if(i===punkt)return;punkt=i;const q=kd.p[i];
  $("#kz").textContent=fmt(q.v);$("#kdiff").innerHTML=diffText(i);$("#kdat").textContent=`${kd.r.titel}, ${datum(q.t)}`;$("#ktx").textContent=q.txt;$("#kcur").setAttribute("d",`M${q.x} 8V204`);["#khal","#kpk"].forEach(k=>{$(k).setAttribute("cx",q.x);$(k).setAttribute("cy",q.y)})}
document.addEventListener("pointermove",wischen);document.addEventListener("pointerdown",wischen);

/* Körperkarte, Kalender, Bestwerte */
function koerperkarte(){const m=muskeln(),leer=GRUPPEN.filter(g=>!m[g]);
  return kart("","rot","koerper","Deine Muskeln",`<div class="zweit">${koerperBild(m,"karte")}${muskelListe(m)}</div><p class="ktxt">Sätze in 7 Tagen. ${leer.length?`Noch nicht dran: ${leer.join(", ")}.`:"Alles war dran."} Tipp auf einen Muskel für ein passendes Workout.</p>`)}
function kalender(){const e=einheiten(),W=16,s=wochenstart(Date.now());s.setDate(s.getDate()-(W-1)*7);const zaehl={};e.forEach(x=>{const k=tagNull(x.start).getTime();zaehl[k]=(zaehl[k]||0)+1});
  const sr=serie();
  let z="";for(let i=0;i<W*7;i++){const d=new Date(s);d.setDate(d.getDate()+i);const n=zaehl[d.getTime()]||0;z+=`<i class="${d>Date.now()?"zu":n?"an":""}"></i>`}
  return klappe("kal","<h2>Letzte 16 Wochen</h2>",`<div class="kal" role="img" aria-label="Trainingstage der letzten 16 Wochen">${z}</div>`,sr>1?`${sr} in Folge`:"")}
function meilen(){const e=einheiten(),s=e.reduce((a,x)=>a+(x.uebungen||[]).reduce((b,u)=>b+u.saetze.filter(satzOk).length,0),0),lang=Math.max(0,...e.filter(x=>x.lauf).map(x=>x.lauf.minuten));
  const R=[["Trainings",e.length,[1,5,10,25,50,100,200,365]],["Wochen in Folge",serie(),[2,4,8,12,26,52]],["Sätze",s,[50,100,250,500,1000,2500]],["Längster Lauf in Minuten",lang,[15,20,30,45,60]]];
  const K=["blau","orange","lila","gruen"],J=["blitz","flamme","pokal","schuh"];
  return kart("","gelb","pokal","Meilensteine",`<ul class="meilen">${R.map(([n,v,l],i)=>{const z=l.find(x=>x>v);return `<li style="--k:var(--k-${K[i]});--v:${z?v/z:1}"><span class="mring">${ico(J[i])}</span><b>${fmt(v)}</b><small>${z?`von ${z}`:"alles geschafft"}</small><span>${n}</span></li>`}).join("")}</ul>`)}
function bestwerte(){const b={};einheiten().forEach(e=>(e.uebungen||[]).forEach(u=>u.saetze.filter(satzOk).forEach(s=>{const w=u.typ==="gewicht"?kraft(s):s.wdh+(s.kg||0)/100;if(!b[u.id]||w>b[u.id].w)b[u.id]={w,s,typ:u.typ,t:e.start}})));const l=Object.entries(b).sort((x,y)=>y[1].t-x[1].t);
  return l.length?klappe("best","<h2>Bestwerte</h2>",`<ul class="liste">${l.map(([id,x])=>`<li><button class="zeile" data-act="zurkurve" data-id="${esc(id)}"><span><b>${esc(nameVon(id))}</b><small>${datum(x.t)}</small></span><b>${satzText(x.s,x.typ)}</b></button></li>`).join("")}</ul>`,l.length):""}

/* ---------- Konto ---------- */
const anmeldung=()=>`<section class="kasten"><h2>${kTab==="neu"?"Konto erstellen":"Anmelden"}</h2><p>${kTab==="neu"?"Forge ist privat. Du brauchst einen Einladungscode.":"Dann sind deine Trainings auf allen Geräten gleich. Was du schon eingetragen hast, kommt mit."}</p>
  <form id="kform" novalidate>${kTab==="neu"?`<label class="feld"><span>Einladungscode</span><input id="kcode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" value="${esc(code)}"></label>`:""}
  <label class="feld"><span>E-Mail</span><input id="kmail" type="email" autocomplete="email" autocapitalize="off"></label><label class="feld"><span>Passwort${kTab==="neu"?" (mindestens 8 Zeichen)":""}</span><input id="kpw" type="password" autocomplete="${kTab==="neu"?"new-password":"current-password"}"></label>
  <p class="fehler" id="kerr" role="alert" hidden></p><button class="gross" type="submit">${kTab==="neu"?"Konto erstellen":"Anmelden"}</button></form>
  <button class="link" data-act="ktab">${kTab==="neu"?"Ich habe schon ein Konto":"Ich habe einen Einladungscode"}</button></section>`;
const kfehler=e=>{const m=String(e?.message||e).toLowerCase();return m.includes("invalid login")?"E-Mail oder Passwort stimmt nicht.":m.includes("database error")||m.includes("forge_einladung")?"Der Einladungscode stimmt nicht, ist abgelaufen oder schon benutzt.":m.includes("already registered")?"Diese E-Mail hat schon ein Konto.":m.includes("rate limit")||m.includes("too many")?"Zu viele Versuche. Warte ein paar Minuten.":m.includes("password")?"Das Passwort ist zu kurz oder zu einfach.":m.includes("fetch")||m.includes("network")?"Keine Verbindung. Versuch es mit Internet noch mal.":"Das hat nicht geklappt. Versuch es noch mal."};
document.addEventListener("submit",async ev=>{
  ev.preventDefault();
  if(ev.target.id==="ekform"){const t=$("#ekneu").value.trim();if(!t)return;setze("einst","einkauf",{l:[...(hole("einst","einkauf")?.l||[]),{id:"k"+uid(),text:t,ok:false}]});zeige(true);$("#ekneu").focus();return}
  if(ev.target.id==="pwform"){const p=$("#pw1").value,z=t=>{const e=$("#pwerr");if(e){e.hidden=false;e.textContent=t}};if(p.length<8)return z("Das Passwort braucht mindestens 8 Zeichen.");const {error}=await sb.auth.updateUser({password:p}).catch(error=>({error}));if(error)return z(kfehler(error));blattZu();toast("Passwort geändert");return}
  if(ev.target.id!=="kform")return;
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
async function textTeilen(text,fertig){if(navigator.share&&matchMedia("(pointer:coarse)").matches){navigator.share({text}).catch(()=>{});return}
  try{await navigator.clipboard.writeText(text);toast(fertig)}catch(e){blatt("Text kopieren",`<textarea rows="8" readonly>${esc(text)}</textarea>`)}}
async function codeTeilen(c){const text=`Ich lade dich zu Forge ein, meiner Trainings-App. Dein Code: ${c.slice(0,4)}-${c.slice(4)}. Hier registrieren: ${location.origin+location.pathname}?code=${c}#konto`;
  textTeilen(text,"Einladung kopiert")}

const b64=o=>btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
function planLink(t){const e=[],l=t.uebungen.filter(z=>uebung(z.id)).map(z=>{if(NACH_ID[z.id])return [z.id,z.saetze,z.von,z.bis];const u=uebung(z.id);e.push([u.name,u.muskel,u.typ,u.start,u.schritt,u.tipp||"",u.anim||""]);return [e.length-1,z.saetze,z.von,z.bis]});
  return location.origin+location.pathname+"#plan/"+b64({n:t.name,u:l,e})}
function planLesen(text){try{
  const m=/#plan\/([A-Za-z0-9_-]{4,120000})/.exec(text);if(!m)return null;const o=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0))));
  const T=(v,n)=>typeof v==="string"?v.slice(0,n):"",Z=(v,a,b,d)=>typeof v==="number"&&Number.isFinite(v)?grenze(v,a,b):d,eigene=(Array.isArray(o.e)?o.e:[]).slice(0,30).map(x=>Array.isArray(x)?{id:"e-"+uid(),name:T(x[0],60)||"Übung",muskel:[...GRUPPEN,"Ausdauer"].includes(x[1])?x[1]:"Beine",typ:["gewicht","koerper","zeit"].includes(x[2])?x[2]:"gewicht",start:Z(x[3],0,500,0),schritt:Z(x[4],.25,50,2.5),tipp:T(x[5],400),anim:Object.hasOwn(NACH_ID,x[6])?x[6]:""}:null);
  const l=(Array.isArray(o.u)?o.u:[]).slice(0,30).map(z=>{if(!Array.isArray(z))return null;const id=typeof z[0]==="number"?eigene[z[0]]?.id:Object.hasOwn(NACH_ID,z[0])&&z[0]!=="laufen"?z[0]:null;return id?{id,saetze:Math.round(Z(z[1],1,10,3)),von:Math.round(Z(z[2],1,600,8)),bis:Math.round(Z(z[3],1,600,12))}:null}).filter(Boolean);
  return l.length?{name:T(o.n,40)||"Geteilter Plan",uebungen:l,eigene:eigene.filter(x=>x&&l.some(z=>z.id===x.id))}:null}catch(e){return null}}
let geteilt=null;
function planZeigen(text){geteilt=planLesen(text);if(!geteilt){toast("In dem Link steckt kein Plan");return}
  blatt(geteilt.name,`<p class="ktxt">Jemand hat dir diesen Plan geschickt.</p><ul class="gplan">${geteilt.uebungen.map(z=>{const u=geteilt.eigene.find(x=>x.id===z.id)||uebung(z.id)||NACH_ID[z.id];return `<li><b>${esc(u.name)}</b><span>${zielText(z,u.typ)}</span></li>`}).join("")}</ul><button class="gross" data-act="gsave">Zu meinen Plänen</button><button class="link" data-act="bzu">Nicht übernehmen</button>`)}
function planAusAdresse(){if(!location.hash.startsWith("#plan/"))return;const h=location.hash;history.replaceState(null,"",location.pathname+"#plaene");zeige();planZeigen(h)}

/* ---------- Blätter (Dialoge) ---------- */
let vorher=null,entwurf=null;
const blattOffen=()=>$("#blatt").open;
function blatt(titel,html){const d=$("#blatt");if(!d.open)vorher=document.activeElement;if($("#toast",d))document.body.append($("#toast"));d.innerHTML=`<div class="bkopf"><h2>${esc(titel)}</h2><button class="rund" data-act="bzu" aria-label="Schließen">${ico("zu")}</button></div><div class="binh">${html}</div>`;if(!d.open)d.showModal();d.scrollTop=0}
function blattZu(){if(Date.now()-vollUm<60)return;const d=$("#blatt");if(d.open){entwurf=null;d.close()}}
$("#blatt").addEventListener("close",()=>{if($("#blatt").open)return;entwurf=null;if($("#toast",$("#blatt")))document.body.append($("#toast"));$("#blatt").innerHTML="";if(vorher?.isConnected)vorher.focus({preventScroll:true})});
$("#blatt").addEventListener("click",e=>{if(e.target===$("#blatt"))blattZu()});
let tt=0;function toast(m){if(Date.now()-vollUm<60)return;const t=$("#toast"),d=$("#blatt"),ort=d.open?d:document.body;if(t.parentNode!==ort)ort.append(t);t.textContent=m;t.classList.add("an");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("an"),2600)}

function uebungInfo(id){const u=uebung(id);if(!u)return;const l=letzteSaetze(id);
  blatt(u.name,`<div class="ubild gr" style="--k:${gk(u.muskel)}">${anim(animId(u),"breit")}</div><p class="tags"><i style="--k:${gk(u.muskel)}">${esc(u.muskel)}</i>${(NACH_ID[u.id]?.neben||[]).map(m=>`<i style="--k:${gk(m)}">${m}</i>`).join("")}</p><p class="tipp">${esc(u.tipp||"Kein Hinweis hinterlegt.")}</p><p class="ktxt">${esc(u.muskel)}${l?` · zuletzt ${herText(l.start)}: ${l.saetze.map(s=>satzText(s,u.typ)).join(", ")}`:""}</p><label class="feld"><span>Deine Notiz, zum Beispiel die Sitzhöhe</span><input id="unotiz" maxlength="120" autocomplete="off" value="${esc(notiz(id))}"></label><label class="feld"><span>Pause nach jedem Satz</span><select id="upause"><option value="">Wie eingestellt (${einst().pause} Sekunden)</option>${[30,45,60,75,90,120,150,180,240].map(p=>`<option value="${p}"${p===hole("einst","n-"+id)?.pause?" selected":""}>${p} Sekunden</option>`).join("")}</select></label><button data-act="notiz" data-id="${esc(id)}">Speichern</button>${seite().v==="training"?"":`<div class="reihe">${l?`<button data-act="zurkurve" data-id="${esc(id)}">Kurve ansehen</button>`:""}<button data-act="uedit" data-id="${esc(id)}">Bearbeiten</button></div>`}`)}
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
  <button class="gross" data-act="tsave">Speichern</button>${l?"":t.neu?`<button class="link" data-act="tlink">Ich habe einen Link bekommen</button>`:`<button data-act="tteilen">Plan teilen</button>`}${t.neu?"":`<button class="link rot" data-act="tweg">Training löschen</button>`}`)}
function entwurfLesen(){if(!entwurf||!$("#tname"))return;entwurf.name=$("#tname").value;entwurf.plan=$("#tplan").checked;
  document.querySelectorAll("#blatt [data-ziel]").forEach(e=>{const v=Math.round(zahl(e.value)??0);entwurf.uebungen[+e.dataset.i][e.dataset.ziel]=grenze(v,1,e.dataset.ziel==="saetze"?10:600)})}
function auswahl(ziel){suche="";sGeraet="";blatt("Übung wählen",suchfeld()+`<ul class="liste">${uebungen().map(u=>`<li ${sDaten(u)}><button class="zeile" data-act="${ziel}" data-id="${esc(u.id)}">${anim(animId(u),"thumb",true)}<span><b>${esc(u.name)}</b><small>${esc(u.muskel)}</small></span></button></li>`).join("")}</ul>`+keine)}
function einheitInfo(id){const e=hole("einheit",id);if(!e)return;
  blatt(e.name,`<p class="ktxt">${datum(e.start)}${e.ende?` · ${Math.max(1,Math.round((e.ende-e.start)/60000))} Minuten`:""}${e.kurz?" · Kurzversion":""}</p>${e.art==="lauf"?`<label class="feld"><span>Minuten gejoggt</span><input id="eminuten" inputmode="decimal" value="${fmt(e.lauf.minuten)}"></label><label class="feld"><span>Tempo in km/h</span><input id="ekmh" inputmode="decimal" value="${e.lauf.kmh?fmt(e.lauf.kmh):""}"></label>`:
  e.uebungen.map((u,ui)=>!u.saetze.some(satzOk)?"":`<div class="ekorr"><b>${esc(u.name)}</b>${u.saetze.map((s,j)=>satzOk(s)?`<div>${u.typ==="zeit"?"":`<label><input inputmode="decimal" data-ek="${ui}|${j}|kg" value="${fmt(s.kg??0)}" aria-label="Gewicht"><span>kg</span></label>`}<label><input inputmode="decimal" data-ek="${ui}|${j}|wdh" value="${fmt(s.wdh)}" aria-label="${u.typ==="zeit"?"Sekunden":"Wiederholungen"}"><span>${u.typ==="zeit"?"Sek.":"Wdh."}</span></label></div>`:"").join("")}</div>`).join("")}
  <button class="gross" data-act="esave" data-id="${esc(id)}">Speichern</button><button class="link rot" data-act="eloesch" data-id="${esc(id)}">Training löschen</button><button data-act="teilen" data-id="${esc(id)}">Teilen</button>`)}
const letztesTempo=()=>{const v=einheiten().find(e=>e.lauf?.kmh)?.lauf.kmh;return v?fmt(v):""};
function laufEnde(){
  const z=laufZeit();zaehle(z);const j=aktiv.jogg||0,spaet=aktiv.fertigUm&&Date.now()-aktiv.fertigUm>60000;if(aktiv.laeuft){aktiv.vorher=z;aktiv.laeuft=false;if(seite().v==="lauf")zeige(true)}aktivSichern();
  blatt("Lauf eintragen",`${spaet?`<p class="tipp">Der Lauf war schon um ${new Date(aktiv.fertigUm).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})} Uhr zu Ende. Stimmen die Minuten?</p>`:""}<label class="feld"><span>Minuten gejoggt (ohne Gehpausen)</span><input id="lmin" inputmode="decimal" value="${fmt(Math.round(j/30)/2)}"></label><label class="feld"><span>Tempo beim Joggen in km/h (kannst du leer lassen)</span><input id="lkmh" inputmode="decimal" autocomplete="off" value="${esc(letztesTempo())}"></label><p>Wie war's?</p><div class="reihe zweier"><button class="gross" data-act="lsave" data-schwer="">Hat gepasst</button><button data-act="lsave" data-schwer="1">Zu schwer</button></div><p class="ktxt">Bei „Zu schwer“ bleibst du auf dieser Stufe.</p>`)}
function abschluss(){
  const e={id:aktiv.id,trainingId:aktiv.trainingId,name:aktiv.name,art:"gym",kurz:aktiv.kurz,start:aktiv.start,ende:aktiv.nachtrag?null:aktiv.zuletzt&&Date.now()-aktiv.zuletzt>12e5?aktiv.zuletzt:Date.now(),...(aktiv.nachtrag?{nachtrag:true}:{}),uebungen:aktiv.uebungen.map(({mehr,tipp,best,kgNeu,...u})=>({...u,saetze:u.saetze.filter(s=>s.ok&&s.wdh!=null)})).filter(u=>u.saetze.some(satzOk))};
  if(!e.uebungen.length){aktiv=null;aktivSichern();geh("heute");return}
  const rek=e.uebungen.filter(u=>{const alt=einheiten().flatMap(x=>(x.uebungen||[]).filter(q=>q.id===u.id).flatMap(q=>q.saetze.filter(satzOk)));if(!alt.length)return false;const w=s=>u.typ==="gewicht"?kraft(s):s.wdh+(s.kg||0);return Math.max(...u.saetze.map(w))>Math.max(...alt.map(w))});
  if(!setze("einheit",e.id,e))return;aktiv=null;aktivSichern();wachbleiben();geh("heute");
  const n=einheiten().filter(x=>x.start>=wochenstart(Date.now())).length;
  blatt("Geschafft.",`<p class="riesig">${e.uebungen.reduce((s,u)=>s+u.saetze.filter(satzOk).length,0)} <small>Sätze${e.ende?` in ${Math.max(1,Math.round((e.ende-e.start)/60000))} ${Math.round((e.ende-e.start)/60000)<=1?"Minute":"Minuten"}`:""}</small></p><p class="tipp">${e.nachtrag?`Eingetragen für ${datum(e.start)}`:`Das war Einheit ${n} diese Woche.`}</p>${rek.length?`<p class="mehr">Neuer Bestwert: ${rek.map(u=>esc(u.name)).join(", ")}</p>`:""}<button class="gross" data-act="bzu">Fertig</button><button data-act="teilen" data-id="${esc(e.id)}">Training teilen</button>`)}

/* ---------- Aktionen ---------- */
const akt=()=>{const x=aktiv.uebungen[aktiv.i];return {x,k:x.saetze.findIndex(s=>!s.ok)}};
function feldSetzen(f,v){const {x,k}=akt();if(k<0)return;if(f==="kg")x.kgNeu=true;x.saetze[k][f]=grenze(v,0,f==="kg"?999:x.typ==="zeit"?3600:200);aktivSichern();const e=$("#in-"+f);if(e&&document.activeElement!==e)e.value=fmt(x.saetze[k][f])}
const schrittVon=(x,f)=>f==="kg"?uebung(x.id)?.schritt||2.5:x.typ==="zeit"?5:1;
const A={
 mon(d){monAb=Math.min(0,monAb+ +d.r);zeige(true)},
 rueck(d){const r=rueckblick(d.t);blatt("Dein "+r.titel,`<ul class="rueck">${r.z.map(([z,t])=>`<li><b>${z}</b><span>${t}</span></li>`).join("")}</ul>${r.s.map(x=>`<p class="tipp">${esc(x)}</p>`).join("")}<button data-act="rteil" data-t="${esc(d.t)}">Teilen</button>`)},
 rteil(d){const r=rueckblick(d.t);textTeilen(`Mein ${r.titel}: ${r.z.map(x=>x.join(" ")).join(", ")}.\n${r.s.join("\n")}\nMit Forge`,"Rückblick kopiert")},
 tag(d){const t=+d.t,k=tagKey(t),l=einheiten().filter(e=>tagKey(e.start)===k);blatt(datum(t),`${l.length?`<ul class="liste">${l.map(zeileEinheit).join("")}</ul>`:`<p class="tipp">Kein Training an diesem Tag.</p>`}<button data-act="nachtrag" data-t="${t}">Training nachtragen</button>`)},
 nachtrag(d){const t=d.t?+d.t:Date.now()-864e5;blatt("Training nachtragen",`<label class="feld"><span>Wann war das?</span><input id="ndatum" type="date" value="${tagKey(t)}" max="${tagKey(Date.now())}"></label><p>Was hast du gemacht?</p><ul class="liste">${trainings().map(x=>`<li><button class="zeile" data-act="nachok" data-id="${esc(x.id)}"><span><b>${esc(x.name)}</b><small>${kurzName(x)}</small></span>${ico("weiter")}</button></li>`).join("")}</ul>`)},
 nachok(d){const v=$("#ndatum").value,t=new Date(v+"T12:00:00").getTime();if(!v||!Number.isFinite(t)||tageHer(t)<0){toast("Wähl einen Tag bis heute");return}
  const x=training(d.id);if(x.art==="lauf"){blatt("Lauf nachtragen",`<label class="feld"><span>Minuten gejoggt (ohne Gehpausen)</span><input id="nmin" inputmode="decimal"></label><button class="gross" data-act="nachlauf" data-id="${esc(x.id)}" data-t="${t}">Speichern</button>`);return}
  if(aktiv){toast("Beende erst dein offenes Training");return}trainingStart(x.id);if(aktiv){aktiv.start=t;aktiv.nachtrag=true;aktivSichern();zeige()}},
 nachlauf(d){const m=zahl($("#nmin").value);if(m==null||m<=0||m>600){toast("Trag die Minuten als Zahl ein");return}const x=training(d.id),id=uid();setze("einheit",id,{id,trainingId:x.id,name:x.name,art:"lauf",kurz:false,nachtrag:true,start:+d.t,ende:null,lauf:{minuten:m,stufe:laufStufe().i,schwer:false,plan:false}});blattZu();zeige(true);toast("Lauf eingetragen")},
 karte(d){bk={g:GERAETE.map(x=>x[0]),m:[d.m]};baukasten()},
 wk(d){wk[d.k]=d.k==="tage"?+d.v:d.v;zeige(true)},wkok(){planBauen();zeige();toast("Dein Plan steht")},
 hak(d){if(d.w==="essen"){const t=seite().v==="essen"?essenTag:Date.now(),k="tag-"+tagKey(t),o=new Set(hole("einst",k)?.ok||[]);o.has(d.id)?o.delete(d.id):o.add(d.id);setze("einst",k,{ok:[...o]})}
  else setze("einst","einkauf",{l:(hole("einst","einkauf")?.l||[]).map(x=>x.id===d.id?{...x,ok:!x.ok}:x)});zeige(true);document.querySelector(`[data-act=hak][data-w="${d.w}"][data-id="${CSS.escape(d.id)}"]`)?.focus({preventScroll:true})},
 etag(d){essenTag=+d.t;zeige(true)},
 essenedit(){blatt("Liste anpassen",`<p class="ktxt">Eine Sache pro Zeile, höchstens 12.</p><textarea id="etext" rows="9" maxlength="900" aria-label="Checkliste">${esc(essenPunkte().map(p=>p.text).join("\n"))}</textarea><button class="gross" data-act="essensave">Speichern</button><button class="link" data-act="essenreset">Zurück zur Vorlage</button>`)},
 essensave(){const alt=essenPunkte(),l=[...new Set($("#etext").value.split("\n").map(x=>x.trim().slice(0,80)).filter(Boolean))].slice(0,12);setze("einst","essen",{punkte:l.map(text=>alt.find(p=>p.text===text)||{id:"p"+uid(),text})});blattZu();zeige(true);toast("Gespeichert")},
 wtag(d){const i=+d.i,t=wochenplan()[i];blatt(WTAG[i],MAHL.map((m,k)=>`<label class="feld"><span>${m}</span><input id="wm${k}" maxlength="80" autocomplete="off" value="${esc(t[k])}"></label>`).join("")+`<label class="feld"><span>Auch übernehmen für</span><select id="wauch"><option value="">Nur ${WTAG[i]}</option><option value="woche">Montag bis Freitag</option><option value="alle">Alle Tage</option></select></label><button class="gross" data-act="wsave" data-i="${i}">Speichern</button><button class="link" data-act="wreset">Ganze Woche auf die Vorlage zurücksetzen</button>`)},
 wsave(d){const neu=[0,1,2].map(k=>$("#wm"+k).value.trim()),a=$("#wauch").value,w=wochenplan().map((t,i)=>i===+d.i||a==="alle"||(a==="woche"&&i<5)?neu:t);setze("einst","woche",{w});blattZu();zeige(true);toast("Gespeichert")},
 wreset(){setze("einst","woche",null,true);blattZu();zeige(true)},
 prepedit(){blatt("Meal Prep ändern",`<p class="ktxt">Ein Schritt pro Zeile, höchstens 15.</p><textarea id="ptext" rows="11" maxlength="3000" aria-label="Schritte">${esc(prepSchritte().join("\n"))}</textarea><button class="gross" data-act="prepsave">Speichern</button><button class="link" data-act="prepreset">Zurück zur Vorlage</button>`)},
 prepsave(){setze("einst","prep",{l:$("#ptext").value.split("\n").map(x=>x.trim().slice(0,240)).filter(Boolean).slice(0,15)});blattZu();zeige(true);toast("Gespeichert")},
 prepreset(){setze("einst","prep",null,true);blattZu();zeige(true)},
 essenreset(){setze("einst","essen",null,true);blattZu();zeige(true)},
 ekprep(){const l=hole("einst","einkauf")?.l||[],neu=PREP.filter(t=>!l.some(x=>x.text===t)).map(text=>({id:"k"+uid(),text,ok:false}));if(!neu.length){toast("Steht schon alles drauf");return}setze("einst","einkauf",{l:[...l,...neu]});zeige(true)},
 ekweg(){setze("einst","einkauf",{l:(hole("einst","einkauf")?.l||[]).filter(x=>!x.ok)});zeige(true)},
 ekteil(){const l=(hole("einst","einkauf")?.l||[]).filter(x=>!x.ok);if(!l.length){toast("Alles schon erledigt");return}textTeilen("Einkaufsliste\n"+l.map(x=>"- "+x.text).join("\n"),"Einkaufsliste kopiert")},
 teilen(d){const e=hole("einheit",d.id);if(!e)return;textTeilen(`${e.name}, ${datum(e.start)}\n`+(e.art==="lauf"?`${fmt(e.lauf.minuten)} Minuten gejoggt${e.lauf.kmh?` mit ${fmt(e.lauf.kmh)} km/h`:""}`:e.uebungen.map(u=>`${u.name}: ${u.saetze.filter(satzOk).map(s=>satzText(s,u.typ)).join(", ")}`).join("\n"))+"\nMit Forge","Training kopiert")},
 pwneu(){blatt("Passwort ändern",`<form id="pwform" novalidate><label class="feld"><span>Neues Passwort (mindestens 8 Zeichen)</span><input id="pw1" type="password" autocomplete="new-password"></label><p class="fehler" id="pwerr" role="alert" hidden></p><button class="gross">Speichern</button></form>`)},
 start:d=>trainingStart(d.id),kurz:d=>trainingStart(d.id,true),
 wahl(d){const t=training(d.id);blatt(t.name,`<p class="tipp">${t.art==="lauf"?"5 Minuten zügig gehen, "+kurzName(t)+" mit je 1 Min. gehen, 5 Minuten auslaufen.":t.uebungen.map(z=>esc(name(uebung(z.id)))).join(", ")}</p><button class="gross" data-act="start" data-id="${esc(t.id)}">Training starten</button>${t.art==="lauf"||t.uebungen.length>3?`<button class="leise" data-act="kurz" data-id="${esc(t.id)}">${t.art==="lauf"?"Nur 15 Minuten":"Nur 3 Übungen"}</button>`:""}`)},
 offen:d=>geh(d.z),neustart(d){aktiv=null;letztePhase=null;aktivSichern();blattZu();trainingStart(d.id,!!d.kurz)},
 minus(d){const {x,k}=akt();feldSetzen(d.feld,(x.saetze[k][d.feld]||0)-schrittVon(x,d.feld))},plus(d){const {x,k}=akt();feldSetzen(d.feld,(x.saetze[k][d.feld]||0)+schrittVon(x,d.feld))},
 ok(){tonFrei();const {x,k}=akt();if(k<0)return;const s=x.saetze[k];if(!s.wdh){toast(x.typ==="zeit"?"Trag die Sekunden ein":"Trag die Wiederholungen ein");return}
  s.ok=true;aktiv.zuletzt=Date.now();if(satzOk(s)&&!x.best&&!aktiv.nachtrag){const alt=bestVon(x.id,x.typ);if(alt>=0&&wert(s,x.typ)>alt){x.best=true;toast("Neuer Bestwert: "+satzText(s,x.typ));ton(1,1175)}}
  const nx=x.saetze[k+1];if(x.kgNeu&&s.kg!=null&&!s.warm)x.saetze.slice(k+1).forEach(z=>{if(!z.ok)z.kg=s.kg});
  if(aktiv.uebungen.every(q=>q.saetze.every(z=>z.ok)))aktiv.pause=null;else if(!aktiv.nachtrag)pauseStart(x.id);
  if(!nx&&x.saetze.every(z=>z.ok)){const n=aktiv.uebungen.findIndex(q=>q.saetze.some(z=>!z.ok));if(n>=0)aktiv.i=n}
  aktivSichern();zeige(true)},
 satz(d){const {x}=akt();x.saetze[+d.i].ok=false;const s=x.saetze.splice(+d.i,1)[0],k=x.saetze.findIndex(z=>!z.ok);x.saetze.splice(k<0?x.saetze.length:k,0,s);aktivSichern();zeige(true)},
warm(){const {x}=akt(),s=x.saetze[0],sch=uebung(x.id)?.schritt||2.5;x.saetze.unshift({kg:Math.max(0,Math.round(s.kg/2/sch)*sch),wdh:10,ok:false,warm:true});aktivSichern();zeige(true)},
 tausch(){const {x}=akt(),m=uebung(x.id)?.muskel,da=aktiv.uebungen.map(q=>q.id),l=uebungen().filter(u=>u.muskel===m&&!da.includes(u.id));
  blatt("Gerät besetzt?",`${aktiv.uebungen.some((q,i)=>i!==aktiv.i&&q.saetze.some(s=>!s.ok))?`<button data-act="spaeterdran">Später machen, erst die nächste Übung</button>`:""}${l.length?`<p class="tipp">Oder nimm dafür eine andere Übung für ${esc(m)}:</p><ul class="liste">${l.map(u=>`<li><button class="zeile" data-act="tauschok" data-id="${esc(u.id)}">${anim(animId(u),"thumb",true)}<span><b>${esc(u.name)}</b><small>${Object.fromEntries(GERAETE)[geraetVon(u)]}</small></span></button></li>`).join("")}</ul>`:`<p class="tipp">Für ${esc(m||"diese Übung")} gibt es gerade keine andere Übung. Leg unter „Übungen“ eine eigene an.</p>`}`)},
 spaeterdran(){const q=aktiv.uebungen.splice(aktiv.i,1)[0];aktiv.uebungen.push(q);const n=aktiv.uebungen.findIndex(z=>z.saetze.some(s=>!s.ok));aktiv.i=Math.max(0,n);aktivSichern();blattZu();zeige()},
 tauschok(d){const {x}=akt(),u=uebung(d.id),zeit=u.typ==="zeit",z=zeit===(x.typ==="zeit")?x.ziel:zeit?{saetze:x.ziel.saetze,von:30,bis:45}:{saetze:x.ziel.saetze,von:8,bis:12},neu=neueUebung({id:d.id,...z}),fertig=x.saetze.filter(s=>s.ok);
  if(fertig.some(satzOk)){const rest=x.saetze.filter(s=>!s.ok&&!s.warm).length;x.saetze=fertig;neu.saetze=neu.saetze.slice(0,Math.max(1,rest));aktiv.uebungen.splice(++aktiv.i,0,neu)}else aktiv.uebungen[aktiv.i]=neu;aktivSichern();blattZu();zeige()},
 notiz(d){const t=$("#unotiz").value.trim();const p=+$("#upause").value||null;setze("einst","n-"+d.id,{text:t,...(p?{pause:p}:{})},!t&&!p);blattZu();zeige(true);toast("Gespeichert")},
 baukasten(){bk=bk||{g:["maschine"],m:[]};baukasten()},bk(d){const l=bk[d.k],i=l.indexOf(d.v);i<0?l.push(d.v):l.splice(i,1);baukasten()},
 bkbauen(){const pool=uebungen().filter(u=>bk.g.includes(geraetVon(u))),m=bk.m.length?bk.m:GRUPPEN,je=Object.fromEntries(m.map(g=>[g,misch(pool.filter(u=>u.muskel===g))])),l=[];
  for(let k=0;k<4&&l.length<6;k++)for(const g of m)if(l.length<6&&je[g][k])l.push(je[g][k]);
  if(!l.length){toast("Dafür gibt es keine passende Übung. Wähl mehr Geräte aus.");return}
  entwurf={id:"t-"+uid(),neu:true,name:bk.m.length&&bk.m.length<4?bk.m.join(" und "):"Ganzkörper",art:"gym",plan:false,ort:"",uebungen:l.map(u=>u.typ==="zeit"?{id:u.id,saetze:3,von:30,bis:45}:{id:u.id,saetze:3,von:8,bis:12})};trainingForm()},
 satzplus(){const {x}=akt(),l=x.saetze.at(-1);x.saetze.push({kg:l.kg,wdh:l.wdh,ok:false});aktivSichern();zeige(true)},
 satzminus(){const {x}=akt();const i=x.saetze.findLastIndex(s=>!s.ok);if(i>=0&&x.saetze.filter(s=>!s.warm).length>(x.saetze[i].warm?0:1))x.saetze.splice(i,1);aktivSichern();zeige(true)},
 spring(d){aktiv.i=+d.i;aktivSichern();blattZu();zeige(true)},next(){const n=aktiv.uebungen.findIndex(q=>q.saetze.some(z=>!z.ok));aktiv.i=n<0?aktiv.i:n;aktivSichern();zeige(true)},
 alle(d){tonFrei();const i=d.i!=null?+d.i:aktiv.i,x=aktiv.uebungen[i],rest=x.saetze.filter(s=>!s.ok);if(!rest.length)return;if(rest.some(s=>!s.wdh)){toast(x.typ==="zeit"?"Trag erst die Sekunden ein":"Trag erst die Wiederholungen ein");return}
  const alt=bestVon(x.id,x.typ),kg=x.kgNeu?rest.find(s=>!s.warm)?.kg:null;rest.forEach(s=>{if(kg!=null&&!s.warm)s.kg=kg;s.ok=true});aktiv.zuletzt=Date.now();
  const top=Math.max(-1,...x.saetze.filter(satzOk).map(s=>wert(s,x.typ)));if(alt>=0&&top>alt&&!x.best&&!aktiv.nachtrag){x.best=true;toast("Neuer Bestwert bei "+x.name);ton(1,1175)}
  const n=aktiv.uebungen.findIndex(q=>q.saetze.some(z=>!z.ok));if(n<0)aktiv.pause=null;else{if(d.i==null&&!aktiv.nachtrag)pauseStart(x.id);if(i===aktiv.i)aktiv.i=n}
  aktivSichern();zeige();if(d.i!=null)A.tliste()},
 zielneu(){blatt("Wie oft pro Woche?",`<div class="chips um">${[1,2,3,4,5,6].map(n=>`<button data-act="zielok" data-n="${n}" aria-pressed="${einst().ziel===n}">${n}-mal</button>`).join("")}</div><p class="ktxt">Welche Trainings drankommen, stellst du unter „Pläne“ ein.</p><button data-act="zuplaenen">Zu den Plänen</button>`)},
 zielok(d){setzeEinst({ziel:+d.n});blattZu();zeige(true);toast(`Ziel: ${d.n}-mal pro Woche`)},zuplaenen(){geh("plaene")},
 tliste(){blatt("Übungen",`<ul class="liste">${aktiv.uebungen.map((q,i)=>`<li class="tl"><button class="zeile" data-act="spring" data-i="${i}">${anim(animId(uebung(q.id)),"thumb",true)}<span><b>${esc(q.name)}</b><small>${q.saetze.filter(s=>s.ok).length} von ${q.saetze.length} Sätzen</small></span></button>${q.saetze.every(s=>s.ok)?`<span class="tlok">${ico("haken")}</span>`:`<button class="rund" data-act="alle" data-i="${i}" aria-label="${esc(q.name)}: alle Sätze fertig">${ico("haken")}</button>`}</li>`).join("")}</ul><p class="ktxt">Tipp auf den Haken, wenn du alles wie geplant geschafft hast.</p>${aktiv.uebungen.every(q=>q.saetze.every(s=>s.ok))?`<button class="gross" data-act="fertig">Training abschließen</button>`:""}<button data-act="dazu">+ Übung dazunehmen</button>`)},
 dazu:()=>auswahl("dazuok"),dazuok(d){const da=aktiv.uebungen.findIndex(q=>q.id===d.id);if(da>=0){const q=aktiv.uebungen[da],l=q.saetze.at(-1);if(q.saetze.every(z=>z.ok))q.saetze.push({kg:l.kg,wdh:l.wdh,ok:false});aktiv.i=da;aktivSichern();blattZu();zeige(true);toast("Die Übung ist schon dabei");return}aktiv.uebungen.push(neueUebung({id:d.id,saetze:3,...(uebung(d.id).typ==="zeit"?{von:30,bis:45}:{von:8,bis:12})}));aktiv.i=aktiv.uebungen.length-1;aktivSichern();blattZu();zeige(true)},
 p30(){const p=aktiv.pause;if(p.rest!=null)p.rest+=30;else p.ende=Math.max(p.ende,Date.now())+30000;p.dauer=Math.max(p.dauer,pauseRest());p.fertig=false;aktivSichern();tick()},
 phalt(){const p=aktiv.pause;if(p.rest!=null){p.ende=Date.now()+p.rest*1000;p.rest=null}else{const r=pauseRest();if(r<=0){aktiv.pause=null}else p.rest=r}aktivSichern();zeige(true)},
 pweg(){aktiv.pause=null;aktivSichern();zeige(true)},fertig:abschluss,
 abbruch(){const n=aktiv.art==="gym"?aktiv.uebungen.reduce((s,u)=>s+u.saetze.filter(satzOk).length,0):0;blatt("Training beenden?",`${aktiv.art==="lauf"?`<button class="gross" data-act="lende">Eintragen und beenden</button>`:n?`<button class="gross" data-act="fertig">${n} ${n===1?"Satz":"Sätze"} speichern</button>`:""}<button data-act="spaeter">Später weitermachen</button><button class="link rot" data-act="verwerfen">Verwerfen</button>`)},
 spaeter(){still();if(aktiv?.art==="lauf"&&aktiv.laeuft){aktiv.vorher=laufZeit();aktiv.laeuft=false;aktivSichern()}blattZu();geh("heute")},verwerfen(){still();aktiv=null;letztePhase=null;aktivSichern();wachbleiben();blattZu();geh("heute")},
 lhalt(){tonFrei();if(aktiv.laeuft){aktiv.vorher=laufZeit();aktiv.laeuft=false}else{aktiv.seit=Date.now();aktiv.laeuft=true}aktivSichern();zeige(true);if(aktiv.laeuft){const ph=laufPhase(laufZeit());if(ph)ph.p.s-ph.rest<5?ansage(ph.p,ph.i):sag("an")}else still()},
 farbe(d){setzeEinst({farbe:d.f});zeige(true)},grund(d){setzeEinst({grund:d.g});zeige(true)},
 figur(){const s=einst();blatt("Deine Figur",`<div class="figwahl">${anim("bizepscurls")}</div>${Object.entries(FIGUR).map(([k,[n,l]])=>`<div><p class="ktxt">${n}</p><div class="farben" role="group" aria-label="${n}">${l.map((f,i)=>`<button data-act="figok" data-k="${k}" data-f="${f}" aria-label="${n}: ${f==="farbe"?"deine Farbe":"Farbe "+(i+1)}" aria-pressed="${(s[k]||(k==="haut"?l[1]:l[0]))===f}" style="--f:${f==="farbe"?"var(--glut)":f}"><i></i></button>`).join("")}</div></div>`).join("")}<button class="gross" data-act="bzu">Fertig</button>`)},
 figok(d){setzeEinst({[d.k]:d.f});farben();A.figur();$(`#blatt [data-k=${d.k}][data-f="${d.f}"]`)?.focus()},
 lton(){const an=!einst().stimme;setzeEinst({stimme:an});if(!an)still();zeige(true);toast(an?"Ansagen an. Kein Ton? Stummmodus ausschalten.":"Ansagen aus");if(an)sag("an")},
 lvor(){lspring(1)},lzur(){lspring(-1)},lende(){still();laufEnde()},
 lsave(d){const m=zahl($("#lmin").value);if(m==null||m<=0||m>600){toast("Trag ein, wie viele Minuten du gejoggt bist");return}
  const roh=$("#lkmh").value.trim(),kmh=roh?zahl(roh):null;if(roh&&(kmh==null||kmh<1||kmh>30)){toast("Tempo zwischen 1 und 30 km/h, oder leer lassen");return}
  if(!setze("einheit",aktiv.id,{id:aktiv.id,trainingId:aktiv.trainingId,name:aktiv.name,art:"lauf",kurz:aktiv.kurz,start:aktiv.start,ende:aktiv.fertigUm||Date.now(),lauf:{minuten:m,stufe:aktiv.stufe,schwer:!!d.schwer,...(kmh?{kmh}:{})}}))return;
  aktiv=null;letztePhase=null;aktivSichern();wachbleiben();blattZu();geh("heute");toast("Lauf eingetragen")},
 info:d=>uebungInfo(d.id),filter(d){filter=d.f;zeige(true)},uneu:()=>uebungForm(),uedit:d=>uebungForm(d.id),
 usave(d){const n=$("#uname").value.trim();if(!n){toast("Gib der Übung einen Namen");$("#uname").focus();return}
  const id=d.id||"e-"+uid(),alt=uebung(id)||{};setze("uebung",id,{id,name:n,muskel:$("#umuskel").value,typ:$("#utyp").value,start:grenze(zahl($("#ustart").value)??0,0,500),schritt:grenze(zahl($("#uschritt").value)??2.5,.25,50),tipp:$("#utipp").value.trim(),anim:$("#uanim")?$("#uanim").value:alt.anim||""});
  if(entwurf&&entwurf.wartet){const e=entwurf;blattZu();entwurf=e}else blattZu();zeige(true);toast("Gespeichert")},
 uweg(d){sicher("Übung löschen?","Deine bisherigen Einträge und die Kurve bleiben erhalten.",()=>{setze("uebung",d.id,null,true);trainings().forEach(t=>{if(t.uebungen.some(z=>z.id===d.id))setze("training",t.id,{...t,uebungen:t.uebungen.filter(z=>z.id!==d.id)})});blattZu();zeige(true)})},
 tteilen(){entwurfLesen();const t=entwurf;if(!t.uebungen.length){toast("Füg erst eine Übung hinzu");return}textTeilen(`Mein Trainingsplan „${t.name||"Training"}“ für Forge: ${planLink(t)}`,"Link kopiert")},
 tlink(){blatt("Plan aus Link",`<label class="feld"><span>Füg hier den Link ein, den du bekommen hast.</span><textarea id="glink" rows="4"></textarea></label><button class="gross" data-act="tlinkok">Plan ansehen</button>`)},tlinkok(){planZeigen($("#glink").value)},
 gsave(){if(!geteilt)return;geteilt.eigene.forEach(u=>setze("uebung",u.id,u));const id="t-"+uid();setze("training",id,{id,name:geteilt.name,art:"gym",plan:false,ort:"",uebungen:geteilt.uebungen});geteilt=null;geh("plaene");toast("Plan gespeichert")},
 tneu(){entwurf={id:"t-"+uid(),neu:true,name:"",art:"gym",plan:true,ort:"",uebungen:[]};trainingForm()},tedit(d){entwurf=structuredClone(training(d.id));trainingForm()},
 bhoch(d){entwurfLesen();const l=entwurf.uebungen,i=+d.i;[l[i-1],l[i]]=[l[i],l[i-1]];trainingForm()},brunter(d){entwurfLesen();const l=entwurf.uebungen,i=+d.i;[l[i+1],l[i]]=[l[i],l[i+1]];trainingForm()},bweg(d){entwurfLesen();entwurf.uebungen.splice(+d.i,1);trainingForm()},
 bplus(){entwurfLesen();auswahl("bok")},bok(d){const z=uebung(d.id).typ==="zeit";if(entwurf.uebungen.some(x=>x.id===d.id))toast("Die Übung ist schon drin");else entwurf.uebungen.push({id:d.id,saetze:3,von:z?30:8,bis:z?45:12});trainingForm()},
 tsave(){entwurfLesen();const t=entwurf;t.name=t.name.trim();if(!t.name){toast("Gib dem Training einen Namen");$("#tname").focus();return}if(t.art==="gym"&&!t.uebungen.length){toast("Füge mindestens eine Übung hinzu");return}
  t.uebungen.forEach(z=>{if(z.bis<z.von)[z.von,z.bis]=[z.bis,z.von]});delete t.neu;setze("training",t.id,t);blattZu();zeige(true);toast("Gespeichert")},
 tweg(){const id=entwurf.id;sicher("Training löschen?","Deine bisherigen Einträge bleiben erhalten.",()=>{setze("training",id,null,true);blattZu();zeige(true)})},
 punkt(d){punkt=+d.i;zeige(true)},kzr(d){zeitraum=d.z;punkt=null;zeige(true)},kmodus(d){kModus=d.m;punkt=null;zeige(true)},mehr(){mehr+=20;zeige(true)},zurkurve(d){kurve=d.id;punkt=null;blattZu();geh("kurven")},
 einheit:d=>einheitInfo(d.id),esave(d){const e=structuredClone(hole("einheit",d.id));let gut=true;if(e.art==="lauf"){const m=zahl($("#eminuten").value);if(m==null||m<=0||m>600)gut=false;else e.lauf.minuten=m;const k=$("#ekmh").value.trim(),kv=zahl(k);if(!k)delete e.lauf.kmh;else if(kv==null)gut=false;else e.lauf.kmh=grenze(kv,1,30)}
  document.querySelectorAll("#blatt [data-ek]").forEach(i=>{const [u,j,f]=i.dataset.ek.split("|"),v=zahl(i.value);if(v==null||(f==="wdh"&&Math.round(v)<1))gut=false;else e.uebungen[+u].saetze[+j][f]=f==="wdh"?grenze(Math.round(v),1,3600):grenze(v,0,999)});if(!gut){toast("Bitte überall eine Zahl ab 1 eintragen");return}setze("einheit",e.id,e);blattZu();zeige(true);toast("Gespeichert")},
 eloesch(d){sicher("Dieses Training löschen?","Es verschwindet auch aus den Kurven.",()=>{setze("einheit",d.id,null,true);blattZu();zeige(true)})},
 ktab(){kTab=kTab==="neu"?"login":"neu";zeige(true)},
 async abmelden(){if(aktiv){sicher("Trotzdem abmelden?",`Dein offenes Training „${aktiv.name}“ geht dabei verloren.`,()=>{aktiv=null;aktivSichern();A.abmelden()},"Ja, abmelden");return}if(ausstehend.size){await senden();if(ausstehend.size){sicher("Trotzdem abmelden?",`${ausstehend.size} Änderungen sind noch nicht gespeichert und gehen verloren.`,abmelden,"Ja, abmelden");return}}abmelden()},
 async enew(){const {data,error}=await sb.rpc("einladung_erzeugen",{p_notiz:$("#enotiz").value.trim()||null});if(error){toast("Der Code konnte nicht erstellt werden");return}await einladungenZeigen();codeTeilen((Array.isArray(data)?data[0]:data).code)},
 eteil:d=>codeTeilen(d.c),async eweg(d){const {error}=await sb.rpc("einladung_widerrufen",{p_code:d.c});toast(error?"Das hat nicht geklappt":"Code zurückgezogen");einladungenZeigen()},
 export(){const b=new Blob([JSON.stringify({app:"forge",v:1,items:Object.values(items).filter(x=>!x.weg)},null,1)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="forge-sicherung.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)},
 import(){$("#datei").click()},
 vorlagen(){let n=0;Object.values(items).forEach(x=>{if(!x.weg)return;const v=x.art==="uebung"?NACH_ID[x.id.slice(7)]:x.art==="training"?VORLAGEN.find(t=>t.id===x.id.slice(9)):null;if(!v)return;const {a,b,fest,bew,akt,front,tempo,geraet,neben,...rein}=v;setze(x.art,v.id,structuredClone(rein));n++});toast(n?`${n} zurückgeholt`:"Es fehlt keine Vorlage");zeige(true)},
 daten(){blatt("Was wird gespeichert?",`<p class="tipp">Nur, was du einträgst: Trainings, Gewichte, Wiederholungen, Minuten und deine Einstellungen. Mit Konto kommen E-Mail und verschlüsseltes Passwort dazu.</p><p class="tipp">Die Daten liegen bei Supabase in Stockholm, also in der EU. Andere Nutzer sehen sie nicht. Der Betreiber der App könnte sie als Verwalter der Datenbank technisch einsehen.</p><p class="tipp">Die Seite selbst kommt von GitHub Pages. Es gibt kein Tracking und keine Werbung. Die Stimme beim Laufen kommt von elevenlabs.io und liegt fest in der App. An ElevenLabs geht dabei nichts. Konto und Daten kannst du jederzeit löschen.</p>`)},
 kontoweg(){sicher("Konto löschen?","Alle Trainings werden endgültig gelöscht, auf allen Geräten. Das lässt sich nicht rückgängig machen.",async()=>{const {error}=await sb.rpc("konto_loeschen");if(error){toast("Das hat nicht geklappt. Bist du online?");return}await sb.auth.signOut({scope:"local"}).catch(()=>{});geraetLeeren();nutzer=null;blattZu();geh("heute");toast("Konto gelöscht")})},
 bzu:blattZu,ja(){jaFn?.()}
};
async function abmelden(){await sb.auth.signOut({scope:"local"}).catch(()=>{});nutzer=null;geraetLeeren();blattZu();geh("heute");toast("Abgemeldet")}
let bk=null;const misch=l=>l.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
function baukasten(){const e=entwurf,c=(k,v,t)=>`<button data-act="bk" data-k="${k}" data-v="${v}" aria-pressed="${bk[k].includes(v)}">${t}</button>`;blatt("Workout zusammenstellen",`<p>Was hast du da?</p><div class="chips um">${GERAETE.map(([v,t])=>c("g",v,t)).join("")}</div><p>Was willst du trainieren?</p><div class="chips um">${GRUPPEN.map(g=>c("m",g,g)).join("")}</div><p class="ktxt">Nichts gewählt heißt Ganzkörper. Du kannst danach noch alles ändern.</p><button class="gross" data-act="bkbauen">Workout bauen</button>`);entwurf=e}
let jaFn=null;function sicher(t,txt,fn,ja="Ja, löschen"){jaFn=fn;const e=entwurf;blatt(t,`<p class="tipp">${esc(txt)}</p><div class="reihe zweier"><button class="gefahr" data-act="ja">${ja}</button><button data-act="bzu">Abbrechen</button></div>`);entwurf=e}
function lspring(r){const z=laufZeit(),ph=laufPhase(z);if(!ph)return;const st=aktiv.phasen.slice(0,ph.i).reduce((s,p)=>s+p.s,0);let ziel=r>0?st+ph.p.s:(z-st>4||!ph.i)?st:st-aktiv.phasen[ph.i-1].s;zaehle(z);aktiv.zz=ziel;delete aktiv.fertigUm;if(r<0)zwischen="";
  aktiv.vorher=ziel;aktiv.seit=Date.now();letztePhase=null;aktivSichern();const neu=laufPhase(ziel);if(neu){letztePhase=neu.i;tonFrei();if(aktiv.laeuft)ansage(neu.p,neu.i);zeige(true)}else{still();laufEnde()}}
document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches?.("svg [data-act]")){e.preventDefault();A[e.target.dataset.act]?.(e.target.dataset)}});
document.addEventListener("click",e=>{const b=e.target.closest("[data-act]");if(!b||b.disabled||["SELECT","INPUT"].includes(b.tagName))return;const f=A[b.dataset.act];if(f){if(e.detail>1&&["ok","alle","next","fertig"].includes(b.dataset.act))return;if(e.detail>0&&b.dataset.act==="punkt")return;f(b.dataset)}});
document.addEventListener("change",e=>{const t=e.target,a=t.dataset.act;
  if(a==="kurve"){kurve=t.value;punkt=null;zeige(true)}else if(a==="epause")setzeEinst({pause:+t.value});else if(a==="eziel")setzeEinst({ziel:+t.value});else if(a==="estimme"){tonFrei();setzeEinst({stimme:t.checked});if(t.checked)sag("an");else still()}else if(a==="eton"){setzeEinst({ton:t.checked});tonFrei();if(t.checked)ton(1)}
  else if(a==="eigenfarbe"){setzeEinst({farbe:t.value});zeige(true)}
  else if(a==="uanim")$("#uvor").innerHTML=t.value?anim(t.value):"";
  else if(t.id==="datei")importieren(t)});
document.addEventListener("input",e=>{if(e.target.dataset.act==="eigenfarbe"){farben({farbe:e.target.value});return}if(e.target.id==="suche"||e.target.id==="sgeraet"){suchen();return}const f=e.target.dataset.feld;if(f&&aktiv?.art==="gym"){const v=zahl(e.target.value);if(v!=null)feldSetzen(f,f==="wdh"?Math.round(v):v)}});
document.addEventListener("focusin",e=>{if(e.target.dataset.feld&&e.target.tagName==="INPUT")setTimeout(()=>e.target.select(),0)});
document.addEventListener("focusout",e=>{const f=e.target.dataset.feld;if(f&&e.target.tagName==="INPUT"&&aktiv?.art==="gym"){const {x,k}=akt();if(k>=0)e.target.value=fmt(x.saetze[k][f])}});

/* Sicherung laden: nur bekannte Felder und Typen übernehmen */
async function importieren(inp){const f=inp.files[0];inp.value="";if(!f)return;
  try{
    if(f.size>5e6)throw 0;const o=JSON.parse(await f.text());if(o.app!=="forge"||!Array.isArray(o.items))throw 0;
    const T=(v,n)=>String(v??"").slice(0,n),Z=(v,a,b,d)=>typeof v==="number"&&Number.isFinite(v)?grenze(v,a,b):d,ID=/^[a-z0-9-]{1,60}$/,TYP=["gewicht","koerper","zeit"];
    const ueb=l=>(Array.isArray(l)?l:[]).slice(0,60).filter(u=>typeof u?.id==="string"&&ID.test(u.id));
    const LP=(l,n)=>(Array.isArray(l)?l:[]).slice(0,n).filter(x=>typeof x?.id==="string"&&ID.test(x.id)).map(x=>({id:x.id,text:T(x.text,80),ok:!!x.ok}));
    const rein={
      uebung:d=>({id:d.id,name:T(d.name,60),muskel:T(d.muskel,20),typ:TYP.includes(d.typ)?d.typ:"gewicht",start:Z(d.start,0,500,0),schritt:Z(d.schritt,.25,50,2.5),tipp:T(d.tipp,400),anim:Object.hasOwn(NACH_ID,d.anim)?d.anim:""}),
      training:d=>({id:d.id,name:T(d.name,40),art:d.art==="lauf"?"lauf":"gym",plan:!!d.plan,ort:T(d.ort,20),uebungen:ueb(d.uebungen).map(u=>({id:u.id,saetze:Z(u.saetze,1,10,3),von:Z(u.von,1,600,8),bis:Z(u.bis,1,600,12)}))}),
      einheit:d=>({id:d.id,trainingId:T(d.trainingId,60),name:T(d.name,40),art:d.art==="lauf"?"lauf":"gym",kurz:!!d.kurz,...(d.nachtrag?{nachtrag:true}:{}),start:Z(d.start,0,4e12,Date.now()),ende:Z(d.ende,0,4e12,null),...(d.art==="lauf"?{lauf:{minuten:Z(d.lauf?.minuten,0,600,0),stufe:Z(d.lauf?.stufe,0,STUFEN.length-1,0),...(d.lauf?.kmh?{kmh:Z(d.lauf.kmh,1,30,null)}:{}),schwer:!!d.lauf?.schwer,...(d.lauf?.plan===false?{plan:false}:{})}}:{uebungen:ueb(d.uebungen).map(u=>({id:u.id,name:T(u.name,60),typ:TYP.includes(u.typ)?u.typ:"gewicht",ziel:{saetze:Z(u.ziel?.saetze,1,10,3),von:Z(u.ziel?.von,1,600,8),bis:Z(u.ziel?.bis,1,600,12)},saetze:(Array.isArray(u.saetze)?u.saetze:[]).slice(0,20).map(s=>({kg:Z(s?.kg,0,999,null),wdh:Z(s?.wdh,0,3600,0),ok:!!s?.ok,...(s?.warm?{warm:true}:{})}))}))})}),
      einst:(d,k)=>k.startsWith("n-")?{text:T(d.text,120),...(d.pause?{pause:Z(d.pause,15,600,90)}:{})}:k.startsWith("tag-")?{ok:(Array.isArray(d.ok)?d.ok:[]).slice(0,20).map(x=>T(x,30))}:k==="woche"?{w:WOCHE.map((t,i)=>[0,1,2].map(q=>T(d.w?.[i]?.[q],80)))}:k==="prep"?{l:(Array.isArray(d.l)?d.l:[]).slice(0,15).map(x=>T(x,240))}:k==="essen"?{punkte:LP(d.punkte,12)}:k==="einkauf"?{l:LP(d.l,200)}:({pause:Z(d.pause,15,600,90),ton:d.ton!==false,stimme:d.stimme!==false,ziel:Z(d.ziel,1,7,3),farbe:HEX.test(d.farbe)?d.farbe:FARBE,grund:GRUENDE.some(g=>g[0]===d.grund)?d.grund:"stahl",...Object.fromEntries(Object.keys(FIGUR).filter(k=>FIGUR[k][1].includes(d[k])).map(k=>[k,d[k]]))})};
    const frischesGeraet=!einheiten().length;let n=0;o.items.slice(0,20000).forEach(x=>{if(!rein[x?.art]||!x.daten)return;const id=x.art==="einst"?String(x.id).slice(6):x.daten.id;if(x.art==="einst"&&!/^(app|essen|einkauf|woche|prep|n-.+|tag-\d{4}-\d\d-\d\d)$/.test(id))return;if(typeof id!=="string"||!ID.test(id))return;const key=x.art+":"+id,st=Z(x.stand,0,Date.now(),0);const a=items[key];const neuAngelegt=frischesGeraet&&/^(training:(gym-a|gym-b|laufband)|einst:app)$/.test(key);if(a&&!a.weg&&a.stand>=st&&!neuAngelegt)return;items[key]={id:key,art:x.art,daten:sauber(rein[x.art](x.daten,id)),weg:false,stand:a?.weg||(a&&neuAngelegt)?Math.max(Date.now(),a.stand+1):st};ausstehend.add(key);n++});
    eCache=null;if(!sichern(LS.items,items)){items=lies(LS.items,{});ausstehend=new Set(lies(LS.aus,[]));zeige(true);return}sichern(LS.aus,[...ausstehend]);senden();zeige(true);toast(n?`${n} Einträge geladen`:"Alles war schon da")
  }catch(e){toast("Das ist keine Forge-Sicherung")}}

/* ---------- Anzeige ---------- */
let letzteSeite="";
function zeige(bleib){
  farben();if(letzteSeite!==seite().v)punkt=null;const {v}=seite(),m=$("#view"),y=scrollY,imTraining=(v==="training"&&aktiv?.art==="gym")||(v==="lauf"&&aktiv?.art==="lauf");
  const f=document.activeElement,fokus=f?.tagName==="BUTTON"&&m.contains(f)&&f.dataset.act?"button"+Object.entries(f.dataset).map(([k,w])=>`[data-${k}="${CSS.escape(w)}"]`).join(""):"";
  m.innerHTML=SEITEN[v]();m.className="v-"+(imTraining?v:["training","lauf"].includes(v)?"heute":v);
  $("#tabs").hidden=imTraining;document.body.classList.toggle("fokus",imTraining);
  document.querySelectorAll("#tabs a").forEach(a=>{const an=a.hash==="#"+v||(a.hash==="#heute"&&["training","lauf",...(innerWidth<900?["essen"]:[])].includes(v));an?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")});
  document.title=({essen:"Essen",plaene:"Pläne",uebungen:"Übungen",kurven:"Kurven",konto:"Konto"}[v]||"")+(["essen","plaene","uebungen","kurven","konto"].includes(v)?" · ":"")+"Forge";
  if(fokus)(m.querySelector(fokus)||m.querySelector(".unten .gross"))?.focus({preventScroll:true});
  setStatus(status);if(v==="uebungen")suchen();if(v==="konto")einladungenZeigen();tick();
  if(letzteSeite!==v)m.animate?.({opacity:[0,1]},{duration:ruhig.matches?0:180,easing:"ease-out"});
  scrollTo(0,bleib&&letzteSeite===v?y:0);if(letzteSeite!==v&&v!=="uebungen"){suche="";sGeraet=""}letzteSeite=v;
  if(v==="lauf"&&aktiv?.art==="lauf"&&!aktiv.laeuft&&!laufPhase(laufZeit())&&!blattOffen())laufEnde();
  const wahl=$(".v-uebungen .chips"),an=wahl?.querySelector("[aria-pressed=true]");if(an)wahl.scrollLeft=an.offsetLeft-20;
  if(v==="training"){const j=$(".jetzt"),u=$(".unten");if(j&&u){const zuviel=j.getBoundingClientRect().bottom-u.getBoundingClientRect().top+10;if(zuviel>0)scrollBy(0,zuviel)}}}
addEventListener("hashchange",()=>{if(location.hash.startsWith("#plan/")){planAusAdresse();return}blattZu();zeige()});
$("#tabs").innerHTML=`<p class="marke">Forge</p>`+[["heute","Heute"],["plaene","Pläne"],["uebungen","Übungen"],["kurven","Kurven"],["essen","Essen"],["konto","Konto"]].map(([h,t])=>`<a href="#${h}"${h==="essen"?' class="nurbreit"':""}>${ico(h==="konto"?"zahn":h)}<span>${t}</span></a>`).join("");

/* Animationen: eine Schleife, nur Sichtbares, ruhig wenn das Gerät es wünscht */
let bild=0;
function schleife(t){requestAnimationFrame(schleife);if(t-bild<33||ruhig.matches||document.hidden)return;bild=t;
  document.querySelectorAll("svg[data-anim]:not([data-ruhe])").forEach(s=>{const r=s.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;
    const id=s.dataset.anim,d=2800*(NACH_ID[id].tempo||1),x=(t%d)/d,p=id==="laufen"?x:x<.4?weich(x/.4):x<.5?1:x<.92?1-weich((x-.5)/.42):0;s.innerHTML=zeichne(id,p)})}
const weich=x=>x*x*(3-2*x);
requestAnimationFrame(schleife);

const q=new URLSearchParams(location.search).get("code");
if(q&&/^[A-Za-z0-9]{8}$/.test(q)){code=q.toUpperCase();kTab="neu";history.replaceState(null,"",location.pathname+"#konto")}
zeige();planAusAdresse();neuerTag();wachbleiben();
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).catch(()=>{});
})();
