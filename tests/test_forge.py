"""Forge-Tests: python3 tests/test_forge.py  (braucht playwright und Chrome). Die echte Datenbank wird nie angesprochen."""
import asyncio,json,os,subprocess,sys,time
from playwright.async_api import async_playwright
W=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));P=8813;URL=f"http://localhost:{P}/"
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
        async def neu(w=390,h=844,fake=False):
            c=await b.new_context(viewport={"width":w,"height":h},has_touch=True,is_mobile=True)
            # Tests laufen immer ohne echte Datenbank
            async def cfg(r): await r.fulfill(body=FAKE if fake else "window.FORGE_CONFIG={}",content_type="text/javascript")
            await c.route("**/config.js*",cfg)
            g=await c.new_page();g.on("pageerror",lambda e:ok("kein Skriptfehler",False,str(e)));return c,g
        items=lambda g:g.evaluate("JSON.parse(localStorage['forge.items']||'{}')")
        # 1 Training mit Gewicht, Timer, Neuladen
        c,g=await neu();await g.goto(URL);await g.click(".start [data-act=start]")
        await g.click("[data-act=plus][data-feld=kg]");await g.fill("#in-wdh","11");await g.click("[data-act=ok]")
        ok("Pause startet bei 1:30",(await g.inner_text("#pzeit")) in("1:30","1:29"))
        await g.reload();ok("Training übersteht Neuladen","45 kg × 11" in await g.inner_text(".saetze"))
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
        await g.click("[data-act=lvor]");await g.click("[data-act=lende]");ok("Minuten vorausgefüllt",await g.input_value("#lmin")=="2");await g.fill("#lmin","16,5");await g.click("[data-act=lsave][data-schwer='']")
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
        ok("Baukasten baut Brust und Arme",await g.input_value("#tname")=="Brust und Arme" and await g.locator(".bauen li").count()==3,await g.locator("#blatt").inner_text());await g.click("[data-act=tsave]")
        await g.click(".karten li:has(h2:text-is('Gym-Tag A')) .mini");await g.click("[data-act=warm]");ok("Aufwärmsatz mit halbem Gewicht",await g.input_value("#in-kg")=="25" and "Aufwärmsatz" in await g.inner_text(".jetzt"),await g.input_value("#in-kg"));await g.click("[data-act=ok]");ok("Danach Satz 1 von 3","Satz 1 von 3" in await g.inner_text(".jetzt"))
        await g.click(".uanim");await g.fill("#unotiz","Sitz auf 4");await g.click("[data-act=notiz]");ok("Notiz steht beim Training","Sitz auf 4" in await g.inner_text(".ueb"))
        await g.click("[data-act=ok]");await g.click("[data-act=tausch]");await g.click("[data-act=tauschok][data-id=kniebeuge]");ok("Getauscht, geschaffter Satz bleibt","Kniebeugen" in await g.inner_text(".ueb h1") and await g.locator(".fort button").count()==7)
        await g.click("[data-act=abbruch]");await g.click("[data-act=verwerfen]")
        # 5 ohne Netz
        await g.goto(URL);await g.evaluate("navigator.serviceWorker.ready");await g.wait_for_timeout(600);await c.unroute("**/config.js*");await c.set_offline(True);await g.reload();ok("Startet ohne Netz",await g.locator(".start").count()==1);await c.set_offline(False);await c.close()
        # 6 Breiten
        for w,h in((320,568),(390,844),(1280,800)):
            c,g=await neu(w,h)
            for s in("heute","plaene","uebungen","kurven","konto"):
                await g.goto(URL+"#"+s);await g.wait_for_timeout(80);d=await g.evaluate("document.documentElement.scrollWidth-innerWidth");ok(f"{s} passt bei {w}px",d<=0,str(d))
            await g.goto(URL+"#heute");await g.click("[data-act=start]");await g.wait_for_timeout(100);ok(f"Training passt bei {w}px",await g.evaluate("document.documentElement.scrollWidth-innerWidth")<=0)
            i=await g.evaluate("[...document.querySelectorAll('.step input')].every(e=>e.scrollWidth<=e.clientWidth+1)");ok(f"Zahlen passen bei {w}px",i);await c.close()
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
        await login("anna");ok("Anna bekommt alles zurück",len(await items(g))==2);await c.close();await b.close()
    srv.kill();print("\nAlles gut." if not fehler else f"\n{len(fehler)} Fehler");sys.exit(bool(fehler))
asyncio.run(main())
