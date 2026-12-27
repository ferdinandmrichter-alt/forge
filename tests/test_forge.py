"""Forge-Tests: python3 tests/test_forge.py  (braucht playwright und Chrome). Die echte Datenbank wird nie angesprochen."""
import asyncio,json,os,subprocess,sys,time
from playwright.async_api import async_playwright
W=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));P=int(os.environ.get("FORGE_PORT",8813));URL=f"http://localhost:{P}/"
fehler=[]
def ok(n,b,x=""):
    print(("ok    " if b else "FEHLER"),n,x if not b else "")
    if not b: fehler.append(n)
FAKE="""(()=>{window.FORGE_CONFIG={supabaseUrl:'https://x.supabase.co',supabaseKey:'k'};
const DB=()=>JSON.parse(localStorage.fakeDB||'[]');let cb;
const user=()=>localStorage.fakeUser?{user:{id:localStorage.fakeUser,email:localStorage.fakeUser+'@test.de'}}:null;
window.supabase={createClient:()=>({auth:{onAuthStateChange:f=>{cb=f;setTimeout(()=>f('INITIAL_SESSION',user()),5)},
 signInWithPassword:async({email})=>{localStorage.fakeUser=email.split('@')[0];cb('SIGNED_IN',user());return{data:{},error:null}},signOut:async()=>{delete localStorage.fakeUser;cb('SIGNED_OUT',null)}},
 rpc:async()=>({data:false}),
 from:()=>({upsert:async r=>{if(window.kaputt)return{error:{message:'fetch'}};const d=DB();r.forEach(x=>{const i=d.findIndex(y=>y.id===x.id&&y.user_id===x.user_id);if(i<0)d.push(x);else if(x.stand>=d[i].stand)d[i]=x});localStorage.fakeDB=JSON.stringify(d);return{error:null}},
 select:()=>({order:()=>({range:async()=>({data:DB().filter(x=>x.user_id===localStorage.fakeUser),error:null})})})})})}})()"""
async def main():
    srv=subprocess.Popen([sys.executable,"-m","http.server",str(P),"-d",W],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.6)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("CHROME","/usr/bin/google-chrome"))
        async def neu(w=390,h=844,fake=False,erst=False):
            c=await b.new_context(viewport={"width":w,"height":h},has_touch=True,is_mobile=True)
            # Tests laufen immer ohne echte Datenbank
            async def cfg(r): await r.fulfill(body=FAKE if fake else "window.FORGE_CONFIG={}",content_type="text/javascript")
            await c.route("**/config.js*",cfg)
            if not erst: await c.add_init_script("localStorage.setItem('forge.willkommen','true')")
            g=await c.new_page();g.on("pageerror",lambda e:ok("kein Skriptfehler",False,str(e)));return c,g
        items=lambda g:g.evaluate("JSON.parse(localStorage['forge.items']||'{}')")
        # 0 Neue Funktionen: Suche, Bestwert, Wiedereinstieg, Pause je Übung, Tempo, Plan teilen, Rückblick
        SAAT="""([tage,kg,wdh,ueb,typ])=>{const it=JSON.parse(localStorage['forge.items']||'{}');tage.forEach((d,i)=>{const id='s'+ueb+i,st=Date.now()-d*864e5;it['einheit:'+id]={id:'einheit:'+id,art:'einheit',weg:false,stand:1,daten:{id,trainingId:'gym-a',name:'Gym-Tag A',art:'gym',start:st,ende:st+3e6,uebungen:[{id:ueb,name:ueb,typ,ziel:{saetze:3,von:8,bis:12},saetze:[1,2,3].map(()=>({kg,wdh,ok:true}))}]}}});localStorage['forge.items']=JSON.stringify(it)}"""
        c,g=await neu();await g.goto(URL+"#uebungen");await g.fill("#suche","hantel bank");ok("Suche findet Bankdrücken mit Kurzhanteln",await g.locator(".raster li:visible").count()>=1 and await g.locator(".raster li:visible:has-text('Beinpresse')").count()==0)
        await g.fill("#suche","gibtsnicht");ok("Leere Suche mit Hinweis",await g.is_visible(".keine") and await g.locator(".gruppe:visible").count()==0);await g.fill("#suche","");await g.select_option("#sgeraet","langhantel");ok("Gerätefilter",await g.locator(".raster li:not(.gruppe):visible").count()==4)
        await g.click(".raster li:visible [data-act=info]");await g.select_option("#upause","30");await g.fill("#unotiz","");await g.click("[data-act=notiz]");ok("Pause ohne Notiz gespeichert",any(v["daten"] and v["daten"].get("pause")==30 for k,v in (await items(g)).items() if k.startswith("einst:n-")))
        await g.evaluate("""()=>{const i=JSON.parse(localStorage['forge.items']);i['einst:n-beinpresse']={id:'einst:n-beinpresse',art:'einst',weg:false,stand:1,daten:{text:'',pause:45}};localStorage['forge.items']=JSON.stringify(i)}""")
        await g.evaluate(SAAT,[[3],50,10,"beinpresse","gewicht"]);await g.evaluate(SAAT,[[20],33,12,"brustpresse","gewicht"]);await g.evaluate(SAAT,[[4],0,12,"liegestuetz","koerper"]);await g.goto(URL+"?a#heute")
        ok("Geschätzte Dauer","ca." in await g.inner_text(".was"));await g.goto(URL+"?b#plaene");await g.click("[data-act=start][data-id=gym-a]");await g.fill("#in-wdh","11");await g.click("[data-act=ok]")
        ok("Bestwert sofort","Bestwert" in await g.inner_text("#toast"));ok("Pause je Übung",(await g.inner_text("#pzeit")) in("0:45","0:44"),await g.inner_text("#pzeit"))
        await g.click(".fort button >> nth=1");ok("Wiedereinstieg leichter",await g.input_value("#in-kg")=="27,5" and "20 Tage" in await g.inner_text(".ueb"),await g.input_value("#in-kg"))
        await g.click("[data-act=tliste]");await g.click("[data-act=dazu]");await g.fill("#blatt #suche","enge");ok("Suche in der Auswahl",await g.locator("#blatt li:visible").count()==1);await g.fill("#blatt #suche","liegestütze");await g.click("#blatt [data-id=liegestuetz]")
        ok("Körpergewicht steigert Wiederholungen",await g.input_value("#in-wdh")=="13" and await g.input_value("#in-kg")=="0")
        await g.evaluate("localStorage.removeItem('forge.aktiv')");await g.goto(URL+"?c#heute");await g.click("[data-act=rueck]") if await g.locator("[data-act=rueck]").count() else await g.click("[data-act=mon] >> nth=0")
        ok("Rückblick öffnet",await g.locator("[data-act=rteil]").count()==1 or await g.locator("[data-act=rueck]").count()==1);await g.goto(URL+"?d#plaene");await g.click("[data-act=start][data-id=laufband]")
        await g.click("[data-act=lton]");ok("Ansagen beim Laufen aus",(await items(g))["einst:app"]["daten"]["stimme"] is False);await g.click("[data-act=lende]");await g.fill("#lkmh","99");await g.click("[data-act=lsave] >> nth=0");ok("Unsinniges Tempo abgelehnt",await g.is_visible("#lkmh"))
        await g.fill("#lkmh","8,5");await g.fill("#lmin","16");await g.click("[data-act=lsave] >> nth=0");await g.goto(URL+"?e#kurven");await g.select_option("[data-act=kurve]","lauf");await g.click("[data-m=kmh]");ok("Tempo-Kurve","8,5" in await g.inner_text(".kurve"))
        await g.goto(URL+"?f#plaene");await g.evaluate("""()=>{const i=JSON.parse(localStorage['forge.items']);i['uebung:e-x']={id:'uebung:e-x',art:'uebung',weg:false,stand:1,daten:{id:'e-x',name:'<img src=x onerror=window.boese=1>Ruder',muskel:'Rücken',typ:'gewicht',start:5,schritt:1,tipp:'t',anim:''}};i['training:t-x']={id:'training:t-x',art:'training',weg:false,stand:1,daten:{id:'t-x',name:'Für Papa',art:'gym',plan:false,ort:'',uebungen:[{id:'e-x',saetze:2,von:5,bis:9},{id:'plank',saetze:3,von:20,bis:40}]}};localStorage['forge.items']=JSON.stringify(i);window.__t='';navigator.clipboard.writeText=async t=>{window.__t=t};navigator.share=undefined}""")
        await g.reload();await g.evaluate("()=>{navigator.clipboard.writeText=async t=>{window.__t=t};Object.defineProperty(navigator,'share',{value:undefined,configurable:true})}");await g.click("[data-act=tedit][data-id=t-x]");await g.click("[data-act=tteilen]");await g.wait_for_timeout(100);link=await g.evaluate("window.__t");ok("Plan-Link ohne Gewichte","#plan/" in link);await c.close()
        c,g=await neu();await g.goto(link[link.index("http"):]);ok("Geteilter Plan wird erst gezeigt","Für Papa" in await g.inner_text("#blatt") and not await items(g));await g.click("[data-act=gsave]");it=await items(g);ok("Plan und eigene Übung übernommen",sum(k.startswith("uebung:e-") for k in it)==1 and sum(k.startswith("training:t-") for k in it)==1 and "Ruder" in await g.inner_text(".karten"));ok("Name im Link bleibt Text",await g.evaluate("window.boese")is None)
        await g.goto(URL+"?g#plan/kaputt");ok("Kaputter Link schadet nicht",await g.is_visible(".karten"));await g.click("[data-act=tneu]");await g.click("[data-act=tlink]");await g.fill("#glink",link);await g.click("[data-act=tlinkok]");ok("Link einfügen geht","Für Papa" in await g.inner_text("#blatt"));await c.close()
        # 0a Aussehen
        c,g=await neu();await g.goto(URL+"#konto");V=lambda n:g.evaluate("n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim()",n)
        await g.click("[data-act=farbe][aria-label='Rot']");ok("Farbe sofort da",await V("--glut")=="#ff6257");await g.click("[data-g=hell]");ok("Heller Hintergrund",await V("--kohle")=="#f3f4f6");await g.reload();ok("Aussehen bleibt",await V("--glut")!="#4da3ff" and await V("--kohle")=="#f3f4f6")
        await g.click("[data-g=stahl]");await g.evaluate("()=>{const i=document.querySelector('[data-act=eigenfarbe]');i.value='#000000';i.dispatchEvent(new Event('change',{bubbles:true}))}");ok("Schwarz auf Dunkel bleibt lesbar",await V("--glut")!="#000000");await g.click("[data-act=farbe][aria-label='Grün']");ok("Laufen hebt sich von Grün ab",await V("--lauf")=="#8cc4ff")
        await g.click("[data-act=figur]");await g.click("[data-k=hemd][data-f='#c8463c']");ok("Figur anpassen",await V("--fhemd")=="#c8463c" and (await items(g))["einst:app"]["daten"]["hemd"]=="#c8463c");await c.close()
        ok("Alle Aufnahmen da",all(os.path.getsize(f"{W}/stimme/{n}.mp3")>5000 for n in "start5 start3 j2 j3 j5 j10 j15 j20 j30 gehen aus5 minute halb letzte ende an".split()))
        # Ansagen auch beim Überspringen und Weitermachen
        c,g=await neu();await g.add_init_script("""window.L=[];speechSynthesis.speak=u=>L.push(u.text)""");await c.route("**/stimme/*",lambda q:q.fulfill(status=404));await g.goto(URL+"#plaene");await g.click("[data-act=start][data-id=laufband]");await g.wait_for_timeout(300)
        await g.click("[data-act=lvor]");await g.wait_for_timeout(400);ok("Ansage beim Überspringen","joggen, 2" in (await g.evaluate("L.at(-1)")));await g.click("[data-act=lvor]");await g.wait_for_timeout(400);ok("Ansage fürs Gehen","gehen" in (await g.evaluate("L.at(-1)")));await g.click("[data-act=lzur]");await g.wait_for_timeout(400);ok("Ansage beim Zurückgehen","joggen, 2" in (await g.evaluate("L.at(-1)")))
        await g.click("[data-act=lhalt]");await g.click("[data-act=lvor]");n=await g.evaluate("L.length");await g.wait_for_timeout(300);ok("Angehalten bleibt es still",await g.evaluate("L.length")==n);await g.click("[data-act=lhalt]");await g.wait_for_timeout(400);ok("Ansage beim Weitermachen",await g.evaluate("L.length")==n+1 and "gehen" in (await g.evaluate("L.at(-1)")));await c.close()
        # Schnell eintragen
        c,g=await neu();await g.goto(URL+"#plaene");await g.click("[data-act=start][data-id=gym-a]");await g.fill("#in-kg","45");await g.click("[data-act=alle]");a=await g.evaluate("JSON.parse(localStorage['forge.aktiv'])");ok("Alle Sätze mit einem Tipp",all(s["ok"] and s["kg"]==45 for s in a["uebungen"][0]["saetze"]) and a["i"]==1 and bool(a["pause"]))
        await g.click("[data-act=tliste]")
        while await g.locator("#blatt [data-act=alle]").count(): await g.click("#blatt [data-act=alle] >> nth=0")
        await g.click("#blatt [data-act=fertig]");await g.wait_for_timeout(150);ok("Ganzes Training aus der Liste abgehakt","17" in await g.inner_text("#blatt"));await g.click("[data-act=bzu] >> nth=0");await g.click("[data-act=zielneu]");await g.click("[data-act=zielok][data-n='4']");ok("Wochenziel auf Heute ändern","von 4" in await g.inner_text(".woche"));await c.close()
        # Funde der zweiten Prüfung
        c,g=await neu();await g.goto(URL+"#plaene");await g.click("[data-act=start][data-id=gym-a]");await g.dblclick("[data-act=alle]");a=await g.evaluate("JSON.parse(localStorage['forge.aktiv'])");ok("Doppeltipp hakt nur eine Übung ab",[all(s["ok"] for s in q["saetze"]) for q in a["uebungen"]]==[True]+[False]*5)
        await g.click("[data-act=tliste]");await g.click("[data-act=dazu]");await g.click("#blatt [data-act=dazuok][data-id=beinpresse]");a=await g.evaluate("JSON.parse(localStorage['forge.aktiv'])");ok("Übung nicht doppelt im Training",len(a["uebungen"])==6 and a["i"]==0 and len(a["uebungen"][0]["saetze"])==4);await c.close()
        c,g=await neu();await g.goto(URL+"#heute");await g.evaluate("()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='forge.items')throw new Error('voll');return o.call(this,k,v)}}");await g.click("[data-act=zielneu]");await g.click("[data-act=zielok][data-n='5']");ok("Voller Speicher wird ehrlich gemeldet","voll" in await g.inner_text("#toast") and await g.locator("#blatt[open]").count()==1);await c.close()
        c,g=await neu();await g.goto(URL);await g.evaluate(SAAT,[[20],50,10,"beinpresse","gewicht"]);await g.evaluate("""()=>{const i=JSON.parse(localStorage['forge.items']);const x=structuredClone(i['einheit:sbeinpresse0']);x.id='einheit:z';x.daten.id='z';x.daten.start=Date.now()-864e5;x.daten.uebungen[0].saetze.forEach(s=>s.kg=45);i['einheit:z']=x;localStorage['forge.items']=JSON.stringify(i)}""");await g.goto(URL+"?s#heute");ok("Weniger Gewicht heißt nicht stärker","+-" not in await g.inner_text(".home") and "Stärker" not in await g.inner_text(".home"));await c.close()
        c,g=await neu();await g.clock.install();await g.goto(URL+"#plaene");await g.click("[data-act=start][data-id=laufband]");await g.clock.fast_forward(301000);await g.clock.fast_forward(100000);await g.click("[data-act=lzur]");await g.clock.fast_forward(100000);await g.click("[data-act=lende]");v=float((await g.input_value("#lmin")).replace(",","."));ok("Zurück löscht keine gejoggten Minuten",3<=v<=3.6,str(v));await g.click("[data-act=bzu] >> nth=0")
        await g.goto(URL+"?u#kurven");await g.evaluate("()=>{const a=JSON.parse(localStorage['forge.aktiv']);a.laeuft=true;a.seit=Date.now();localStorage['forge.aktiv']=JSON.stringify(a)}");await g.reload();await g.clock.fast_forward(3600*5*1000);await g.goto(URL+"?v#heute");ok("Fertiger Lauf wird angeboten","noch eintragen" in await g.inner_text(".start"));await g.click(".start a.gross");await g.clock.run_for(500);ok("Eintragen öffnet sich von selbst","Stimmen die Minuten" in await g.inner_text("#blatt"));await c.close()
        # 0c Karten und Kurve: gefüllt ohne Daten, wischen, Zeitraum
        c,g=await neu();await g.goto(URL);ok("Heute ist auch ohne Daten gefüllt",await g.locator(".home .kart").count()>=8 and await g.locator(".hstrip li").count()==6);await g.goto(URL+"#kurven");ok("Beispielkurve ist gekennzeichnet","Beispiel" in await g.inner_text(".bsp"))
        await g.evaluate(SAAT,[[2],60,8,"beinpresse","gewicht"]);await g.evaluate("""()=>{const it=JSON.parse(localStorage['forge.items']);[[50,40],[9,55]].forEach(([d,kg])=>{const x=structuredClone(it['einheit:sbeinpresse0']);x.id='einheit:k'+d;x.daten.id='k'+d;x.daten.start=Date.now()-d*864e5;x.daten.uebungen[0].saetze.forEach(s=>s.kg=kg);it[x.id]=x});localStorage['forge.items']=JSON.stringify(it)}""");await g.goto(URL+"?k#kurven")
        ok("Große Zahl und Zuwachs",await g.inner_text("#kz")=="60" and "+20" in await g.inner_text("#kdiff"));b_=await g.locator(".kurve svg").bounding_box();await g.mouse.move(b_["x"]+4,b_["y"]+60);ok("Über die Kurve wischen ändert die Zahl",await g.inner_text("#kz")=="40");await g.click("[data-z='1m']");ok("Zeitraum 1 Monat","+5" in await g.inner_text("#kdiff"));await c.close()
        # 0b Behobene Fehler: zwei Tabs, voller Speicher, leeres Dialogfeld, Sicherung nach Löschen, halbes Emoji
        c,g=await neu();await g.goto(URL);h=await c.new_page();await h.goto(URL+"#essen");await g.goto(URL+"#plaene");await g.click("[data-act=start][data-id=gym-a]");await g.click("[data-act=ok]");await g.click("[data-act=abbruch]");await g.click("#blatt [data-act=fertig]");await g.wait_for_timeout(150)
        ok("Abschluss-Dialog hat Inhalt","Geschafft" in await g.inner_text("#blatt"));await h.click(".haken [data-act=hak] >> nth=0");it=await items(h);ok("Zweiter Tab überschreibt nichts",any(k.startswith("einheit:") for k in it) and any(k.startswith("einst:tag-") for k in it));await h.close()
        await g.click("[data-act=bzu] >> nth=0");await g.goto(URL+"#plaene");await g.click("[data-act=start][data-id=gym-a]");await g.click("[data-act=ok]");await g.evaluate("()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='forge.items')throw new Error('voll');return o.call(this,k,v)}}")
        await g.click("[data-act=abbruch]");await g.click("#blatt [data-act=fertig]");ok("Voller Speicher: Training bleibt offen",await g.evaluate("!!JSON.parse(localStorage['forge.aktiv'])"));await c.close()
        c,g=await neu();await g.goto(URL+"#essen");await g.click("[data-act=essenedit]");await g.fill("#etext","x"*79+"💪");await g.click("[data-act=essensave]");ok("Kein halbes Emoji gespeichert",await g.evaluate("JSON.parse(localStorage['forge.items'])['einst:essen'].daten.punkte[0].text.isWellFormed()"))
        await g.click("[data-act=essenedit]");await g.fill("#etext","");await g.click("[data-act=essensave]");await g.goto(URL+"#heute");ok("Essen bleibt ohne Checkliste erreichbar",await g.locator("main a[href='#essen']").count()==1)
        await g.goto(URL+"#plaene");await g.click("[data-act=start][data-id=laufband]");await g.click("[data-act=abbruch]");await g.click("[data-act=spaeter]");ok("Später weitermachen hält den Lauf an",await g.evaluate("JSON.parse(localStorage['forge.aktiv']).laeuft")is False);await c.close()
        # 1 Training mit Gewicht, Timer, Neuladen
        c,g=await neu();await g.goto(URL);await g.click(".start [data-act=start]")
        await g.click("[data-act=plus][data-feld=kg]");await g.fill("#in-wdh","11");await g.click("[data-act=ok]")
        ok("Pause startet bei 1:30",(await g.inner_text("#pzeit")) in("1:30","1:29"))
        await g.reload();ok("Training übersteht Neuladen","45 kg × 11" in (await g.inner_text(".saetze")).replace("\u00a0"," "))
        await g.evaluate("(()=>{const a=JSON.parse(localStorage['forge.aktiv']);a.pause.ende-=60000;localStorage['forge.aktiv']=JSON.stringify(a)})()");await g.reload();await g.wait_for_timeout(300)
        z=await g.inner_text("#pzeit");ok("Timer stimmt nach gesperrtem Handy",z in("0:30","0:29","0:28","0:27","0:26"),z)
        await g.click("[data-act=phalt]");a=await g.inner_text("#pzeit");await g.wait_for_timeout(1300);ok("Timer hält an",a==await g.inner_text("#pzeit"));await g.click("[data-act=p30]");await g.click("[data-act=phalt]");ok("Timer verlängert",(await g.inner_text("#pzeit")) in("1:00","0:59","0:58","0:57","0:56","0:55"))
        while await g.locator("[data-act=ok]").count(): await g.click("[data-act=ok]")
        await g.click(".unten [data-act=fertig]");ok("Abschluss mit 17 Sätzen","17" in await g.inner_text("#blatt"));await g.click("#blatt .gross")
        ok("Nach Gym wird Laufen vorgeschlagen","Laufband" in await g.inner_text(".start h1") or "LAUFBAND" in await g.inner_text(".start h1"))
        await g.click("[data-act=wahl][data-id=gym-a]");await g.click("#blatt [data-act=start]");ok("Letztes Gewicht steht da","45" ==await g.input_value("#in-kg"))
        await g.goto(URL+"#plaene");await g.click(".mini >> nth=1");await g.click("[data-act=neustart]");ok("Offenes Training wird ersetzt",await g.locator("#lzeit").count()==1)
        await g.click("[data-act=abbruch]");await g.click("[data-act=verwerfen]")
        # 2 Steigerung
        await g.evaluate("(()=>{const i=JSON.parse(localStorage['forge.items']),k=Object.keys(i).find(k=>k.startsWith('einheit:'));i[k].daten.start-=5*864e5;i[k].daten.uebungen[0].saetze.forEach(s=>s.wdh=12);localStorage['forge.items']=JSON.stringify(i)})()");await g.reload()
        await g.click("[data-act=wahl][data-id=gym-a]");await g.click("#blatt [data-act=kurz]")
        ok("Eine Stufe mehr nach 3 × 12",(await g.input_value("#in-kg"),await g.input_value("#in-wdh"))==("50","8"));ok("Kurzversion hat 3 Übungen",await g.locator(".fort button").count()==3)
        await g.click("[data-act=abbruch]");await g.click("[data-act=verwerfen]")
        # 3 Lauf
        await g.click(".start [data-act=start]");await g.wait_for_timeout(300);t=await g.inner_text(".lauf");ok("Lauf startet mit Aufwärmen","ufwärmen" in t.lower());await g.click("[data-act=lvor]");ok("Erste Runde 2 Minuten","2:00" in await g.inner_text(".lauf") or "1:59" in await g.inner_text(".lauf"))
        await g.click("[data-act=lvor]");await g.click("[data-act=lende]");ok("Übersprungenes zählt nicht als gejoggt",await g.input_value("#lmin")=="0");await g.fill("#lmin","16,5");await g.click("[data-act=lsave][data-schwer='']")
        ok("Lauf gespeichert",any(x["art"]=="einheit" and x["daten"].get("lauf",{}).get("minuten")==16.5 for x in (await items(g)).values()))
        # 4 eigene Übung und eigenes Training, eingeschleuster Code bleibt Text
        await g.goto(URL+"#uebungen");await g.click("[data-act=uneu]");await g.fill("#uname","<img src=x onerror=window.boese=1>Kettlebell");await g.fill("#ustart","12,5");await g.click("[data-act=usave]")
        ok("Eigene Übung in der Liste","Kettlebell" in await g.inner_text(".raster"));ok("Kein eingeschleuster Code",not await g.evaluate("window.boese") and await g.locator("main img").count()==0)
        await g.goto(URL+"#plaene");await g.click("[data-act=tneu]");await g.fill("#tname","Mein Freitag");await g.click("[data-act=bplus]");await g.click("#blatt .zeile:has-text('Kettlebell')");await g.click("[data-act=bplus]");await g.click("#blatt .zeile:has-text('Bizepscurls')")
        await g.click("[data-act=bhoch][data-i='1']");await g.fill("[data-ziel=bis][data-i='0']","15");await g.click("[data-act=tsave]")
        ok("Eigenes Workout gespeichert","Bizepscurls, <img src=x onerror=window.boese=1>Kettlebell" in await g.inner_text(".karten li:has-text('Mein Freitag')"))
        await g.click(".karten li:has-text('Mein Freitag') .mini");ok("Eigenes Workout startet","3 × 8–15" in await g.inner_text(".ziel"));await g.click("[data-act=abbruch]");await g.click("[data-act=verwerfen]")
        await g.goto(URL+"#kurven");ok("Kurve wird gezeichnet",await g.locator(".kurve svg").count()==1)
        ok("Körperkarte und Kalender",await g.locator(".leute svg").count()==2 and await g.locator(".kal .an").count()>=1)
        # 4b Baukasten, Aufwärmsatz, Notiz, Tauschen
        await g.goto(URL+"#plaene");await g.click("[data-act=baukasten]");await g.click("[data-k=m][data-v=Brust]");await g.click("[data-k=m][data-v=Arme]");await g.click("[data-act=bkbauen]")
        ok("Baukasten baut Brust und Arme",await g.input_value("#tname")=="Brust und Arme" and await g.locator(".bauen li").count()==5,await g.locator("#blatt").inner_text());await g.click("[data-act=tsave]")
        await g.click(".karten li:has(h2:text-is('Gym-Tag A')) .mini");await g.click("[data-act=warm]");ok("Aufwärmsatz mit halbem Gewicht",await g.input_value("#in-kg")=="25" and "Aufwärmsatz" in await g.inner_text(".jetzt"),await g.input_value("#in-kg"));await g.click("[data-act=ok]");ok("Danach Satz 1 von 3","Satz 1 von 3" in await g.inner_text(".jetzt"))
        await g.click(".uanim");await g.fill("#unotiz","Sitz auf 4");await g.click("[data-act=notiz]");ok("Notiz steht beim Training","Sitz auf 4" in await g.inner_text(".ueb"))
        await g.click("[data-act=ok]");await g.click("[data-act=tausch]");await g.click("[data-act=tauschok][data-id=kniebeuge]");ok("Getauscht, geschaffter Satz bleibt","Kniebeugen" in await g.inner_text(".ueb h1") and await g.locator(".fort button").count()==7)
        await g.click("[data-act=abbruch]");await g.click("[data-act=verwerfen]")
        # 5 ohne Netz
        await g.goto(URL);await g.evaluate("navigator.serviceWorker.ready");await g.wait_for_timeout(600);await c.unroute("**/config.js*");await c.set_offline(True);await g.reload();ok("Startet ohne Netz",await g.locator(".start").count()==1);await c.set_offline(False);await c.close()
        # 6 Breiten
        for w,h in((320,568),(375,667),(390,844),(844,390),(820,1180),(1180,820),(1440,900)):
            c,g=await neu(w,h)
            for s in("heute","plaene","uebungen","kurven","essen","konto"):
                await g.goto(URL+"#"+s);await g.wait_for_timeout(80);d=await g.evaluate("document.documentElement.scrollWidth-innerWidth");ok(f"{s} passt bei {w}px",d<=0,str(d))
            await g.goto(URL+"#heute");await g.click("[data-act=start]");await g.wait_for_timeout(100);ok(f"Training passt bei {w}px",await g.evaluate("document.documentElement.scrollWidth-innerWidth")<=0)
            await g.click("[data-act=ok]");await g.wait_for_timeout(80);ok(f"Eingabe nicht verdeckt bei {w}x{h}",await g.evaluate("document.querySelector('.jetzt').getBoundingClientRect().bottom<=document.querySelector('.unten').getBoundingClientRect().top+1"))
            i=await g.evaluate("[...document.querySelectorAll('.step input')].every(e=>e.scrollWidth<=e.clientWidth+1)");ok(f"Zahlen passen bei {w}px",i);await c.close()
        # 6b Startfragen, Kalender, Nachtragen, Essen
        c,g=await neu(erst=True);await g.goto(URL);await g.click("[data-k=ort][data-v=koerper]");await g.click("[data-k=ziel][data-v=muskeln]");await g.click("[data-k=tage][data-v='2']");await g.click("[data-act=wkok]")
        ok("Startfragen bauen einen Plan","ganzkörper" in (await g.inner_text(".start h1")).lower() and "von 2" in await g.inner_text(".woche"));await g.click(".start [data-act=start]");ok("Plan ohne Geräte läuft","Kniebeugen ohne Gewicht" in await g.inner_text(".ueb h1"));await g.click("[data-act=abbruch]");await g.click("[data-act=verwerfen]")
        await g.goto(URL+"#kurven");await g.goto(URL+"#heute");await g.click("[data-act=mon][data-r='-1']");await g.click(".mgitter [data-act=tag] >> nth=9");await g.click("#blatt [data-act=nachtrag]");v=await g.input_value("#ndatum");ok("Nachtragen kennt den Tag",v.endswith("-10"),v)
        await g.click("#blatt [data-act=nachok][data-id=laufband]");await g.fill("#nmin","22,5");await g.click("[data-act=nachlauf]");ok("Kalender zeigt den Lauf",await g.locator(".mgitter .l").count()==1 and "1 Laufen" in (await g.inner_text(".msumme")).replace("\n"," "),await g.inner_text(".msumme"))
        await g.click(".mgitter [data-act=tag] >> nth=11");await g.click("#blatt [data-act=nachtrag]");await g.click("#blatt [data-act=nachok] >> nth=0")
        while await g.locator("[data-act=ok]").count(): await g.click("[data-act=ok]")
        ok("Beim Nachtragen kein Pausen-Timer",await g.locator("#pause").count()==0);await g.click(".unten [data-act=fertig]");await g.click("#blatt [data-act=bzu] >> nth=1");ok("Kalender zeigt das Gym",await g.locator(".mgitter .g").count()==1)
        await g.click(".essenk summary");await g.click(".essenk [data-act=hak] >> nth=0");ok("Essen abgehakt","1 von 6" in await g.inner_text(".essenk"));await g.goto(URL+"#essen");ok("Haken auch auf der Essen-Seite",await g.locator("[data-w=essen][aria-checked=true]").count()==1)
        await g.click("[data-act=ekprep]");await g.fill("#ekneu","<b>Skyr</b>");await g.press("#ekneu","Enter");n=await g.locator("[data-w=einkauf]").count();ok("Einkaufsliste",n==23 and "<b>Skyr</b>" in await g.inner_text("main"),str(n));await g.click("[data-w=einkauf] >> nth=0");await g.click("[data-act=ekweg]");ok("Erledigte entfernt",await g.locator("[data-w=einkauf]").count()==22)
        await g.click("[data-act=essenedit]");await g.fill("#etext","Eiweiß zum Frühstück\nFrüh ins Bett");await g.click("[data-act=essensave]");ok("Checkliste angepasst, Haken bleibt",await g.locator("[data-w=essen]").count()==2 and await g.locator("[data-w=essen][aria-checked=true]").count()==1)
        await g.click("[data-act=wtag][data-i='0']");await g.fill("#wm1","<i>Linsen</i> mit Reis");await g.select_option("#wauch","alle");await g.click("[data-act=wsave]");ok("Wochenplan für alle Tage geändert",(await g.inner_text(".wplan")).count("<i>Linsen</i> mit Reis")==7)
        await g.click("[data-act=wtag][data-i='2']");await g.fill("#wm0","Müsli");await g.click("[data-act=wsave]");ok("Einzelner Tag geändert",(await g.inner_text(".wplan")).count("Müsli")==1)
        await g.click("[data-act=prepedit]");await g.fill("#ptext","Linsen kochen\nAbfüllen");await g.click("[data-act=prepsave]");ok("Meal Prep geändert",await g.locator(".schritte li").count()==2);await g.goto(URL+"#heute");ok("Heute zeigt den Plan","Linsen" in await g.inner_text(".essenk"))
        async with g.expect_download() as d: 
            await g.goto(URL+"#konto");await g.click("[data-act=export]")
        pf=await (await d.value).path();vor=len(await items(g));await g.evaluate("localStorage.removeItem('forge.items')");await g.reload();await g.set_input_files("#datei",pf);await g.wait_for_timeout(300);ok("Sicherung komplett wieder da",len(await items(g))==vor,f"{len(await items(g))}/{vor}");await c.close()
        # 7 Konto: Daten mitnehmen, Netzfehler nachsenden, Konten trennen
        c,g=await neu(fake=True);await g.goto(URL+"#uebungen");await g.click("[data-act=uneu]");await g.fill("#uname","Vorher");await g.click("[data-act=usave]")
        async def login(n): await g.goto(URL+"#konto");await g.fill("#kmail",n+"@test.de");await g.fill("#kpw","geheim-geheim");await g.click("#kform .gross");await g.wait_for_timeout(300)
        db=lambda:g.evaluate("JSON.parse(localStorage.fakeDB||'[]')")
        await login("anna");ok("Einträge kommen ins Konto",any((x["daten"] or {}).get("name")=="Vorher" and x["user_id"]=="anna" for x in await db()))
        await g.evaluate("window.kaputt=true");await g.goto(URL+"#uebungen");await g.click("[data-act=uneu]");await g.fill("#uname","Funkloch");await g.click("[data-act=usave]");await g.wait_for_timeout(200)
        ok("Funkloch: bleibt vorgemerkt",len(await g.evaluate("JSON.parse(localStorage['forge.ausstehend'])"))==1 and not any((x["daten"] or {}).get("name")=="Funkloch" for x in await db()))
        await g.evaluate("window.kaputt=false;dispatchEvent(new Event('online'))");await g.wait_for_timeout(400);ok("Funkloch: wird nachgesendet",any((x["daten"] or {}).get("name")=="Funkloch" for x in await db()))
        await g.goto(URL+"#konto");await g.click("[data-act=abmelden]");await g.wait_for_timeout(300);ok("Nach Abmelden ist das Gerät leer",await items(g)=={})
        await login("ben");ok("Ben sieht nichts von Anna",await items(g)=={});await g.goto(URL+"#konto");await g.click("[data-act=abmelden]");await g.wait_for_timeout(200)
        await login("anna");ok("Anna bekommt alles zurück",len(await items(g))==2)
        # Neues Gerät: Startfragen beantwortet, dann Anmeldung. Der Plan im Konto gewinnt.
        await g.goto(URL+"#plaene");await g.click("[data-act=tedit]");await g.fill("#tname","Annas Plan");await g.click("[data-act=tsave]");await g.wait_for_timeout(200);alt=await db();await c.close()
        c,g=await neu(fake=True,erst=True);await g.goto(URL);await g.evaluate("d=>localStorage.fakeDB=JSON.stringify(d)",alt);await g.click("[data-k=ort][data-v=hantel]");await g.click("[data-act=wkok]");await login("anna");await g.wait_for_timeout(200)
        nd=[x for x in await db() if x["id"]=="training:gym-a"][0];ok("Neues Gerät überschreibt den Plan im Konto nicht",nd["daten"]["name"]=="Annas Plan",str(nd["daten"]["name"]));await g.goto(URL+"#plaene");ok("Annas Plan auf dem neuen Gerät","Annas Plan" in await g.inner_text(".karten"));await c.close();await b.close()
    srv.kill();print("\nAlles gut." if not fehler else f"\n{len(fehler)} Fehler");sys.exit(bool(fehler))
asyncio.run(main())
