/* Forge: Übungssammlung, Vorlagen und Bewegungs-Animationen.
   Jede Figur besteht aus zwei Haltungen (a, b). Ellbogen und Knie werden berechnet,
   damit Arme und Beine beim Bewegen immer gleich lang bleiben. */
(() => {
"use strict";
const RUMPF=40, OARM=20, UARM=19, OBEIN=25, UBEIN=25, BODEN=136;
const rad=g=>g*Math.PI/180;
const pol=(p,g,l)=>[p[0]+Math.cos(rad(g))*l, p[1]-Math.sin(rad(g))*l];
function gelenk(a,b,l1,l2,s){
  let dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||.001;const ux=dx/d,uy=dy/d;
  d=Math.max(Math.abs(l1-l2)+.5,Math.min(l1+l2-.2,d));
  const e=[a[0]+ux*d,a[1]+uy*d],x=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-x*x));
  return [[a[0]+ux*x-s*uy*h,a[1]+uy*x+s*ux*h],e];
}
const mix=(a,b,t)=>a==null?b:b==null?a:Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*t):typeof a==="number"?a+(b-a)*t:a;
function koerper(h){
  const hueft=h.p,sch=pol(hueft,h.t,RUMPF),kopf=pol(sch,h.kn??h.t,14);
  const vorn=[Math.sin(rad(h.t)),Math.cos(rad(h.t))],entl=[Math.cos(rad(h.t)),-Math.sin(rad(h.t))];
  /* ol, ul: gezeichnete Armlänge, kürzer wenn der Arm zur Seite, also zum Betrachter zeigt */
  const ol=h.ol??OARM,ul=h.ul??UARM,arm=(hand,rel,ua,la,s)=>{
    if(rel)hand=[hueft[0]+entl[0]*rel[0]+vorn[0]*rel[1],hueft[1]+entl[1]*rel[0]+vorn[1]*rel[1]];
    if(hand)return gelenk(sch,hand,ol,ul,s??1);
    if(ua!=null){const e=pol(sch,ua,ol);return [e,pol(e,la,ul)]}
    return null};
  const bein=(fuss,ka,fa,s,z)=>{
    let k,f,zw=z??0;
    if(ka!=null){k=pol(hueft,ka,OBEIN);f=pol(k,fa,UBEIN);zw=z??fa+90}
    else if(fuss)[k,f]=gelenk(hueft,fuss,OBEIN,UBEIN,s??-1);
    else return null;
    return [k,f,pol(f,zw,9)]};
  return {hueft,sch,kopf,arm:arm(h.h,h.hr,h.ua,h.la,h.es),arm2:arm(h.h2,null,h.ua2,h.la2,h.es2),bein:bein(h.f,h.ka,h.fa,h.ks,h.z),bein2:bein(h.f2,h.ka2,h.fa2,h.ks2,h.z2)};
}
const n=v=>v.toFixed(1),pt=p=>n(p[0])+" "+n(p[1]);
const linie=(pp,k)=>`<path class="${k}" d="M${pp.map(pt).join("L")}"/>`;
const strich=(x1,y1,x2,y2,k="g")=>`<path class="${k}" d="M${x1} ${y1}L${x2} ${y2}"/>`;
const scheibe=(p,r=9)=>`<circle class="s" cx="${n(p[0])}" cy="${n(p[1])}" r="${r}"/>`;
const hantel=p=>`<path class="g" d="M${n(p[0]-8)} ${n(p[1])}h16"/><path class="d" d="M${n(p[0]-9)} ${n(p[1]-5)}v10M${n(p[0]+9)} ${n(p[1]-5)}v10"/>`;
/* gedreht: Hantel steht quer zum Unterarm (neutraler Griff) */
const gedreht=(p,w)=>`<g transform="rotate(${n(w)} ${pt(p)})">${hantel(p)}</g>`;
const quer=a=>gedreht(a[1],Math.atan2(a[1][1]-a[0][1],a[1][0]-a[0][0])*180/Math.PI-90);
const stapel=(x,t)=>{const y=112-t*42;return `<path class="r" d="M${x-9} 18V${BODEN}M${x+9} 18V${BODEN}M${x-9} 18H${x+9}"/><rect class="st" x="${x-7}" y="${n(y)}" width="14" height="22" rx="1.5"/><path class="k" d="M${x} 18V${n(y)}"/>`};
const sitz=(x,y,l=30)=>strich(x-2,y,x+l,y,"p")+strich(x+l/2,y,x+l/2,BODEN,"r");
const bank=(x1,x2,y)=>strich(x1,y,x2,y,"p")+strich(x1+10,y,x1+10,BODEN,"r")+strich(x2-10,y,x2-10,BODEN,"r");
/* Sitz und Lehne von vorn */
const sitzVorn=()=>strich(100,112,100,BODEN,"r")+strich(82,BODEN,118,BODEN,"r")+`<rect class="st" x="81" y="58" width="38" height="50" rx="6"/><rect class="st" x="80" y="107" width="40" height="7" rx="3"/>`;
const lehne=(x1,y1,x2,y2)=>strich(x1,y1,x2,y2,"p");

/* art: maschine|frei|koerper|cardio · typ: gewicht|koerper|zeit · akt: welche Glieder arbeiten */
const U=[
{id:"beinpresse",name:"Beinpresse",muskel:"Beine",typ:"gewicht",schritt:5,start:40,akt:["bein"],
 tipp:"Füße schulterbreit. Langsam absenken, Knie zeigen zu den Zehen und werden oben nicht ganz durchgestreckt.",
 a:{p:[70,106],t:128,hr:[2,14],f:[100,86],z:100},b:{p:[70,106],t:128,hr:[2,14],f:[113,82],z:100},
 fest:()=>lehne(34,72,62,113)+strich(60,113,84,113,"p")+strich(70,113,70,BODEN,"r")+strich(96,BODEN,150,BODEN,"r"),
 bew:(j,t)=>{const f=j.bein[1];return strich(n(f[0]+4),n(f[1]-20),n(f[0]+8),n(f[1]+14),"p")+strich(n(f[0]+7),n(f[1]),172,n(f[1]-2),"r")+stapel(178,t)}},
{id:"brustpresse",name:"Brustpresse",muskel:"Brust",typ:"gewicht",schritt:2.5,start:20,akt:["arm"],
 tipp:"Schulterblätter an die Lehne, Griffe auf Brusthöhe. Kräftig drücken, langsam zurück.",
 a:{p:[72,102],t:90,h:[84,68],f:[97,133]},b:{p:[72,102],t:90,h:[109,66],f:[97,133]},
 fest:()=>lehne(63,52,63,101)+sitz(64,110),
 bew:(j,t)=>{const h=j.arm[1];return strich(n(h[0]),n(h[1]-7),n(h[0]),n(h[1]+7),"d")+`<path class="g" d="M${pt(h)}L${n(h[0]+14)} 30L150 24"/>`+strich(150,24,150,BODEN,"r")+stapel(172,t)}},
{id:"rudern-kabel",name:"Rudern am Kabel",muskel:"Rücken",typ:"gewicht",schritt:2.5,start:25,akt:["arm"],
 tipp:"Brust raus, Rücken gerade. Griff zum Bauch ziehen, Schulterblätter zusammen.",
 a:{p:[62,110],t:80,h:[106,84],f:[106,112],z:85},b:{p:[62,110],t:96,h:[74,92],f:[106,112],z:85},
 fest:()=>strich(46,118,86,118,"p")+strich(66,118,66,BODEN,"r")+strich(113,96,117,122,"p"),
 bew:(j,t)=>{const h=j.arm[1];return strich(n(h[0]),n(h[1]-5),n(h[0]),n(h[1]+5),"d")+`<path class="k" d="M${pt(h)}L163 92"/><circle class="g" cx="163" cy="92" r="4"/>`+stapel(172,t)}},
{id:"beinbeuger",name:"Beinbeuger",muskel:"Beine",typ:"gewicht",schritt:2.5,start:20,akt:["unterschenkel"],
 tipp:"Rücken bleibt an der Lehne. Fersen nach unten ziehen, langsam wieder hoch.",
 a:{p:[72,92],t:102,hr:[4,16],ka:0,fa:-4},b:{p:[72,92],t:102,hr:[4,16],ka:0,fa:-98},
 fest:()=>lehne(54,52,63,97)+strich(64,101,94,101,"p")+strich(78,101,78,BODEN,"r")+strich(58,BODEN,98,BODEN,"r"),
 bew:(j,t)=>{const k=j.bein[0],f=j.bein[1],u=[(f[0]-k[0])/25,(f[1]-k[1])/25];return scheibe([f[0]-u[0]*3-u[1]*7,f[1]-u[1]*3+u[0]*7],4.5)+stapel(172,t)}},
{id:"schulterpresse",name:"Schulterpresse",muskel:"Schultern",typ:"gewicht",schritt:2.5,start:15,akt:["arm"],
 tipp:"Rücken an die Lehne, nicht ins Hohlkreuz gehen. Nach oben drücken, bis die Arme fast gestreckt sind.",
 a:{p:[86,104],t:90,h:[97,60],f:[111,133]},b:{p:[86,104],t:90,h:[91,27],f:[111,133]},
 fest:()=>lehne(77,54,77,103)+sitz(78,112),
 bew:(j,t)=>{const h=j.arm[1];return strich(n(h[0]-4),n(h[1]),n(h[0]+10),n(h[1]),"d")+`<path class="g" d="M${n(h[0]+8)} ${n(h[1])}L150 52"/>`+strich(150,52,150,BODEN,"r")+stapel(172,t)}},
{id:"plank",name:"Plank",muskel:"Bauch",typ:"zeit",schritt:5,start:30,akt:["rumpf"],
 tipp:"Ellbogen unter die Schultern. Bauch und Po fest, der Körper bildet eine gerade Linie. Ruhig weiteratmen.",
 a:{p:[96,117],t:10,ua:-90,la:0,ka:195,fa:195,z:-75},b:{p:[96,114.5],t:7,ua:-90,la:0,ka:198,fa:198,z:-75},fest:()=>"",bew:()=>""},
{id:"klimmzug",name:"Klimmzüge im Untergriff",muskel:"Rücken",typ:"koerper",schritt:2.5,start:0,akt:["arm"],
 tipp:"Handflächen zeigen zu dir. Brust zur Stange, langsam und ohne Schwung wieder ab.",
 a:{p:[96,99],t:90,h:[100,21],es:1,ka:-82,fa:-165},b:{p:[93,71],t:92,h:[100,21],es:1,ka:-72,fa:-160},
 fest:()=>strich(100,20,152,20,"g")+strich(152,20,152,BODEN,"r")+strich(130,BODEN,172,BODEN,"r")+`<circle class="s" cx="100" cy="20" r="4"/>`,bew:()=>""},
{id:"beinstrecker",name:"Beinstrecker",muskel:"Beine",typ:"gewicht",schritt:2.5,start:20,akt:["unterschenkel"],
 tipp:"Knie auf Höhe der Drehachse. Oben kurz halten und langsam absenken.",
 a:{p:[72,92],t:102,hr:[4,16],ka:0,fa:-98},b:{p:[72,92],t:102,hr:[4,16],ka:0,fa:-4},
 fest:()=>lehne(54,52,63,97)+strich(64,101,94,101,"p")+strich(78,101,78,BODEN,"r")+strich(58,BODEN,98,BODEN,"r"),
 bew:(j,t)=>{const k=j.bein[0],f=j.bein[1],u=[(f[0]-k[0])/25,(f[1]-k[1])/25];return scheibe([f[0]-u[0]*3+u[1]*7,f[1]-u[1]*3-u[0]*7],4.5)+stapel(172,t)}},
{id:"schraegbank",name:"Schrägbankpresse",muskel:"Brust",typ:"gewicht",schritt:2.5,start:15,akt:["arm"],
 tipp:"Schulterblätter fest auf die Bank. Schräg nach oben drücken, Handgelenke gerade.",
 a:{p:[78,108],t:132,h:[69,70],f:[108,133]},b:{p:[78,108],t:132,h:[76,51],f:[108,133]},
 fest:()=>lehne(36,76,68,114)+strich(68,115,92,115,"p")+strich(78,115,78,BODEN,"r")+strich(50,94,50,BODEN,"r"),
 bew:(j,t)=>{const h=j.arm[1];return strich(n(h[0]-6),n(h[1]-3),n(h[0]+6),n(h[1]+3),"d")+`<path class="g" d="M${pt(h)}L148 62"/>`+strich(148,62,148,BODEN,"r")+stapel(172,t)}},
{id:"latzug",name:"Latzug",muskel:"Rücken",typ:"gewicht",schritt:2.5,start:25,akt:["arm"],
 tipp:"Oberschenkel unter das Polster. Stange zur oberen Brust ziehen, Schultern bleiben unten.",
 a:{p:[84,106],t:90,h:[91,29],f:[109,133]},b:{p:[84,106],t:98,h:[93,63],f:[109,133]},
 fest:()=>sitz(68,114)+strich(92,92,112,92,"p")+strich(108,14,172,14,"r"),
 bew:(j,t)=>{const h=j.arm[1];return strich(n(h[0]-11),n(h[1]),n(h[0]+11),n(h[1]),"d")+`<path class="k" d="M${pt(h)}L108 16L163 16"/>`+stapel(172,t)}},
{id:"rueckenstrecker",name:"Rückenstrecker",muskel:"Rücken",typ:"koerper",schritt:2.5,start:0,akt:["rumpf"],
 tipp:"Hüfte auf das Polster. Nur so weit hoch, bis der Körper gerade ist, nicht ins Hohlkreuz.",
 a:{p:[96,92],t:-24,hr:[30,9],ka:225,fa:225},b:{p:[96,92],t:42,hr:[30,9],ka:225,fa:225},
 fest:()=>strich(88,108,104,97,"p")+strich(98,102,112,BODEN,"r")+strich(52,120,64,134,"p")+strich(50,BODEN,122,BODEN,"r"),bew:()=>""},
{id:"seitheben",name:"Seitheben mit Hanteln",muskel:"Schultern",typ:"gewicht",schritt:1,start:4,front:true,akt:["arm"],
 tipp:"Leichte Hanteln, Ellbogen minimal gebeugt. Nur bis Schulterhöhe heben, ohne Schwung.",
 a:{y:86,ua:-80,la:-72},b:{y:86,ua:0,la:4},fest:()=>"",bew:()=>""},
{id:"bauchmaschine",name:"Bauchmaschine",muskel:"Bauch",typ:"gewicht",schritt:2.5,start:20,akt:["rumpf"],
 tipp:"Mit dem Bauch einrollen, nicht mit den Armen ziehen. Beim Einrollen ausatmen.",
 a:{p:[80,104],t:96,hr:[44,11],f:[105,133]},b:{p:[80,104],t:50,hr:[44,11],f:[105,133]},
 fest:()=>lehne(68,62,72,103)+sitz(72,112),
 bew:(j,t)=>{const h=j.arm[1];return strich(n(h[0]),n(h[1]-6),n(h[0]),n(h[1]+6),"d")+`<path class="k" d="M${pt(h)}Q150 20 163 30"/>`+stapel(172,t)}},
{id:"kniebeuge",name:"Kniebeugen mit Hantel",muskel:"Beine",typ:"gewicht",schritt:2,start:8,akt:["bein"],
 tipp:"Hantel vor der Brust halten. Po nach hinten, Fersen bleiben am Boden, Rücken gerade.",
 a:{p:[92,84],t:88,hr:[31,12],f:[98,133]},b:{p:[76,109],t:62,hr:[31,12],f:[98,133]},fest:()=>"",bew:j=>hantel(j.arm[1])},
{id:"liegestuetz",name:"Liegestütze",muskel:"Brust",typ:"koerper",schritt:2.5,start:0,akt:["arm"],
 tipp:"Hände etwas breiter als die Schultern, Körper wie ein Brett. Zu schwer? Auf die Knie gehen.",
 a:{p:[100,109],t:22,h:[140,133],f:[53,128],z:-70},b:{p:[102,122],t:8,h:[140,133],f:[53,129],z:-70},fest:()=>"",bew:()=>""},
{id:"bizepscurls",name:"Bizepscurls",muskel:"Arme",typ:"gewicht",schritt:1,start:6,akt:["unterarm"],
 tipp:"Ellbogen bleiben am Körper. Ohne Schwung hoch, langsam ab.",
 a:{p:[95,84],t:90,ua:-88,la:-76,f:[95,133]},b:{p:[95,84],t:90,ua:-84,la:66,f:[95,133]},fest:()=>"",bew:j=>hantel(j.arm[1])},
{id:"trizeps",name:"Trizepsdrücken am Kabel",muskel:"Arme",typ:"gewicht",schritt:2.5,start:15,akt:["unterarm"],
 tipp:"Oberarme bleiben am Körper. Nach unten drücken, bis die Arme gestreckt sind.",
 a:{p:[88,84],t:84,ua:-96,la:30,f:[88,133]},b:{p:[88,84],t:84,ua:-96,la:-76,f:[88,133]},
 fest:()=>strich(112,14,172,14,"r"),bew:(j,t)=>{const h=j.arm[1];return strich(n(h[0]-6),n(h[1]),n(h[0]+6),n(h[1]),"d")+`<path class="k" d="M${pt(h)}L114 16L163 16"/>`+stapel(172,t)}},
{id:"kreuzheben-rum",name:"Rumänisches Kreuzheben",muskel:"Beine",typ:"gewicht",schritt:2,start:10,akt:["rumpf","bein"],
 tipp:"Hüfte nach hinten schieben, Rücken bleibt gerade, Hanteln nah an den Beinen. Nur so tief, wie der Rücken gerade bleibt.",
 a:{p:[92,84],t:88,h:[97,82],f:[96,133]},b:{p:[78,86],t:16,h:[112,110],f:[96,133]},fest:()=>"",bew:j=>hantel(j.arm[1])},
{id:"ausfallschritt",name:"Ausfallschritte",muskel:"Beine",typ:"gewicht",schritt:1,start:4,akt:["bein","bein2"],
 tipp:"Großer Schritt nach vorn, Oberkörper aufrecht. Das hintere Knie geht Richtung Boden.",
 a:{p:[92,88],t:90,h:[94,86],f:[111,133],f2:[72,130],z2:-60},b:{p:[92,104],t:90,h:[94,102],f:[111,133],f2:[66,130],z2:-60},fest:()=>"",bew:j=>hantel(j.arm[1])},
{id:"rudern-kh",name:"Rudern mit Hantel",muskel:"Rücken",typ:"gewicht",schritt:1,start:8,akt:["arm"],
 tipp:"Mit einer Hand abstützen, Rücken gerade. Hantel zur Hüfte ziehen.",
 a:{p:[72,86],t:14,h:[110,113],es:1,h2:[132,106],f:[76,133]},b:{p:[72,86],t:14,h:[100,90],es:1,h2:[132,106],f:[76,133]},
 fest:()=>strich(118,111,166,111,"p")+strich(128,111,128,BODEN,"r")+strich(156,111,156,BODEN,"r"),bew:j=>hantel(j.arm[1])},
{id:"crunch",name:"Crunches",muskel:"Bauch",typ:"koerper",schritt:2.5,start:0,akt:["rumpf"],
 tipp:"Unterer Rücken bleibt am Boden. Schultern anheben und nicht am Kopf ziehen.",
 a:{p:[104,130],t:178,hr:[33,9],f:[138,133],ks:-1},b:{p:[104,130],t:149,hr:[33,9],f:[138,133],ks:-1},fest:()=>"",bew:()=>""},
{id:"beinheben",name:"Beinheben im Hang",muskel:"Bauch",typ:"koerper",schritt:2.5,start:0,akt:["bein"],
 tipp:"Ohne Schwung heben. Leichter geht es mit angewinkelten Knien.",
 a:{p:[92,98],t:90,h:[96,21],ka:-86,fa:-160},b:{p:[92,98],t:93,h:[96,21],ka:2,fa:-6},
 fest:()=>strich(96,20,154,20,"g")+strich(154,20,154,BODEN,"r")+strich(132,BODEN,174,BODEN,"r")+`<circle class="s" cx="96" cy="20" r="4"/>`,bew:()=>""},
{id:"wadenheben",name:"Wadenheben",muskel:"Beine",typ:"gewicht",schritt:2,start:8,akt:["unterschenkel"],
 tipp:"Auf die Zehenspitzen, oben eine Sekunde halten, langsam ab.",
 a:{p:[95,84],t:90,h:[98,82],f:[95,133],z:0},b:{p:[96,76],t:90,h:[99,74],f:[96,125.5],z:-52},fest:()=>"",bew:j=>hantel(j.arm[1])},
{id:"hipthrust",name:"Hip Thrust",muskel:"Beine",typ:"gewicht",schritt:2.5,start:20,akt:["bein","rumpf"],
 tipp:"Schultern auf die Bank. Hüfte hochdrücken, bis Rumpf und Oberschenkel gerade sind.",
 a:{p:[84,122],t:141,hr:[4,11],f:[116,133]},b:{p:[92,100],t:176,hr:[4,11],f:[116,133]},
 fest:()=>strich(26,109,62,109,"p")+strich(34,109,34,BODEN,"r")+strich(54,109,54,BODEN,"r"),bew:j=>scheibe([j.hueft[0]+3,j.hueft[1]-11],9)},
{id:"kniebeuge-lh",name:"Kniebeugen mit Langhantel",muskel:"Beine",typ:"gewicht",schritt:2.5,start:20,akt:["bein"],
 tipp:"Stange liegt auf dem oberen Rücken, nicht auf dem Nacken. Bauch fest, Po nach hinten unten, Knie zeigen zu den Zehen.",
 a:{p:[92,84],t:86,hr:[37,-6],es:-1,f:[96,133]},b:{p:[73,107],t:56,hr:[37,-6],es:-1,f:[96,133]},fest:()=>"",bew:j=>scheibe(j.arm[1],13)},
{id:"split-kniebeuge",name:"Bulgarische Kniebeugen",muskel:"Beine",typ:"gewicht",schritt:1,start:4,akt:["bein","bein2"],
 tipp:"Hinteren Fuß auf die Bank legen und gerade nach unten gehen. Das Gewicht bleibt auf dem vorderen Fuß.",
 a:{p:[90,87],t:86,h:[95,85],f:[108,133],f2:[54,105],z2:200},b:{p:[84,106],t:80,h:[93,104],f:[108,133],f2:[54,105],z2:200},
 fest:()=>bank(28,62,113),bew:()=>"",vor:j=>hantel(j.arm[1])},
{id:"glute-bridge",name:"Glute Bridge am Boden",muskel:"Beine",typ:"koerper",schritt:2.5,start:0,akt:["bein","rumpf"],
 tipp:"Füße nah am Po aufstellen. Hüfte hochdrücken, Po oben kurz anspannen, langsam ab.",
 a:{p:[98,128],t:180,kn:178,es:-1,h:[97,134],f:[122,133]},b:{p:[94,111],t:207,kn:178,es:-1,h:[97,134],f:[122,133]},fest:()=>"",bew:()=>""},
{id:"wandsitz",name:"Wandsitzen",muskel:"Beine",typ:"zeit",schritt:5,start:20,akt:["bein"],
 tipp:"Rücken flach an die Wand, Knie im rechten Winkel über den Füßen. Ruhig weiteratmen.",
 a:{p:[73,107],t:90,hr:[7,18],f:[98,133]},b:{p:[73,109],t:90,hr:[7,18],f:[98,133]},fest:()=>strich(61,24,61,BODEN-2,"p"),bew:()=>""},
{id:"abduktoren",name:"Abduktoren-Maschine",muskel:"Beine",typ:"gewicht",schritt:2.5,start:20,front:true,sitz:true,akt:["bein"],
 tipp:"Rücken an die Lehne. Knie langsam nach außen drücken, kurz halten und kontrolliert zurück.",
 a:{y:102,ua:-72,la:-84,kx:9,fx:9},b:{y:102,ua:-72,la:-84,kx:27,fx:23},fest:sitzVorn,
 bew:(j,t)=>j.knie.map((k,i)=>{const v=i?1:-1;return strich(100,122,n(k[0]+v*11),122,"g")+strich(n(k[0]+v*11),n(k[1]-7),n(k[0]+v*11),n(k[1]+9),"p")}).join("")+stapel(174,t)},
{id:"adduktoren",name:"Adduktoren-Maschine",muskel:"Beine",typ:"gewicht",schritt:2.5,start:20,front:true,sitz:true,akt:["bein"],
 tipp:"Nur so weit öffnen, wie es ohne Ziehen geht. Knie zusammendrücken, langsam wieder öffnen.",
 a:{y:102,ua:-72,la:-84,kx:27,fx:23},b:{y:102,ua:-72,la:-84,kx:12,fx:11},fest:sitzVorn,
 bew:(j,t)=>stapel(174,t),vor:j=>j.knie.map((k,i)=>{const v=i?1:-1;return strich(n(k[0]-v*8.5),n(k[1]-2),n(k[0]-v*8.5),n(k[1]+11),"d")}).join("")},
{id:"bankdruecken",name:"Bankdrücken",muskel:"Brust",typ:"gewicht",schritt:2.5,start:20,akt:["arm"],
 tipp:"Schulterblätter zusammen, Füße fest am Boden. Stange zur unteren Brust senken, dann hochdrücken. Schwere Sätze nur mit Hilfe.",
 a:{p:[108,106],t:180,h:[78,93],ol:11,ul:17,es:1,f:[134,133]},b:{p:[108,106],t:180,h:[69,67.4],ol:20,ul:19,es:1,f:[134,133]},
 fest:()=>bank(46,116,117)+strich(58,BODEN,58,64,"r")+strich(58,72,64,72,"r"),bew:j=>scheibe(j.arm[1],12)},
{id:"bankdruecken-kh",name:"Bankdrücken mit Kurzhanteln",muskel:"Brust",typ:"gewicht",schritt:1,start:6,akt:["arm"],
 tipp:"Hanteln neben der Brust absenken, Handgelenke gerade. Ohne Bank geht es auch auf dem Boden.",
 a:{p:[108,106],t:180,h:[77,93],ol:11,ul:17,es:1,f:[134,133]},b:{p:[108,106],t:180,h:[69,67.4],ol:20,ul:19,es:1,f:[134,133]},
 fest:()=>bank(46,116,117),bew:()=>"",vor:j=>hantel(j.arm[1])},
{id:"butterfly",name:"Butterfly",muskel:"Brust",typ:"gewicht",schritt:2.5,start:15,front:true,sitz:true,akt:["arm"],
 tipp:"Ellbogen leicht gebeugt auf Schulterhöhe. Griffe vor der Brust zusammenführen, langsam wieder öffnen.",
 a:{y:102,ua:-10,la:4,ol:20,ul:18,kx:10,fx:10},b:{y:102,ua:-50,la:172,ol:9,ul:14,kx:10,fx:10},fest:()=>strich(74,22,126,22,"g")+strich(100,22,100,60,"r")+sitzVorn(),
 bew:(j,t)=>stapel(174,t),vor:j=>j.haende.map((h,i)=>{const v=i?1:-1,x=h[0]+v*2;return `<path class="g" d="M${100+v*20} 22L${n(x)} ${n(h[1]-22)}V${n(h[1]-7)}"/>`+strich(n(x),n(h[1]-7),n(x),n(h[1]+7),"d")}).join("")},
{id:"kreuzheben",name:"Kreuzheben",muskel:"Rücken",typ:"gewicht",schritt:2.5,start:30,akt:["rumpf","bein"],
 tipp:"Stange nah am Schienbein, Rücken gerade, Bauch fest. Mit den Beinen hochdrücken und die Hüfte nach vorn bringen.",
 a:{p:[66,99],t:23,kn:40,h:[100,122.5],f:[92,133]},b:{p:[92,84],t:88,kn:88,h:[98,82],f:[92,133]},fest:()=>"",bew:j=>scheibe(j.arm[1],15)},
{id:"klimmzug-hilfe",hilfe:true,name:"Klimmzüge mit Unterstützung",muskel:"Rücken",typ:"koerper",schritt:2.5,start:0,akt:["arm"],
 tipp:"Knie auf das Polster, Brust zur Stange ziehen. Mehr Gegengewicht macht es leichter, schreib es dir als Notiz auf.",
 a:{p:[96,99],t:90,h:[100,21],es:1,ka:-85,fa:180,z:185},b:{p:[93,71],t:92,h:[100,21],es:1,ka:-85,fa:180,z:185},
 fest:()=>strich(100,20,163,20,"g")+`<circle class="s" cx="100" cy="20" r="4"/>`,
 bew:(j,t)=>{const k=j.bein[0],y=n(k[1]+8.5);return strich(n(k[0]-20),y,n(k[0]+7),y,"p")+strich(n(k[0]+7),y,163,y,"g")+stapel(172,1-t)}},
{id:"superman",name:"Superman",muskel:"Rücken",typ:"koerper",schritt:2.5,start:0,akt:["rumpf","arm","bein"],
 tipp:"Arme und Beine gleichzeitig ein Stück vom Boden heben, kurz halten. Blick bleibt zum Boden.",
 a:{p:[92,128],t:0,ua:-7,la:-3,ka:181,fa:183,z:183},b:{p:[92,128],t:13,kn:8,ua:20,la:22,ka:167,fa:165,z:172},fest:()=>"",bew:()=>""},
{id:"bird-dog",name:"Bird Dog",muskel:"Rücken",typ:"koerper",schritt:2.5,start:0,akt:["arm2","bein"],
 tipp:"Einen Arm und das andere Bein strecken, bis beide waagerecht sind. Hüfte ruhig halten, dann die Seite wechseln.",
 a:{p:[80,106],t:15,h:[120,133],h2:[122,132],ka:270,fa:180,z:182,ka2:272,fa2:180,z2:182},b:{p:[80,106],t:15,h:[120,133],h2:[157,94],ka:177,fa:177,z:235,ka2:272,fa2:180,z2:182},fest:()=>"",bew:()=>""},
{id:"schulterdruecken-kh",name:"Schulterdrücken mit Hanteln",muskel:"Schultern",typ:"gewicht",schritt:1,start:4,front:true,akt:["arm"],
 tipp:"Hanteln neben den Ohren starten und nach oben drücken. Bauch und Po fest, kein Hohlkreuz.",
 a:{y:86,ua:-28,la:86},b:{y:86,ua:64,la:98},fest:()=>"",bew:()=>""},
{id:"frontheben",name:"Frontheben",muskel:"Schultern",typ:"gewicht",schritt:1,start:3,akt:["arm"],
 tipp:"Leichte Hanteln nach vorn bis Schulterhöhe heben. Oberkörper bleibt ruhig, langsam ab.",
 a:{p:[88,84],t:90,ua:-88,la:-80,f:[88,133]},b:{p:[88,84],t:91,ua:-4,la:4,f:[88,133]},fest:()=>"",bew:()=>"",vor:j=>quer(j.arm)},
{id:"face-pulls",name:"Face Pulls am Kabel",muskel:"Schultern",typ:"gewicht",schritt:2.5,start:10,akt:["arm"],
 tipp:"Seil auf Gesichtshöhe zu den Ohren ziehen, Ellbogen hoch und nach außen. Leichtes Gewicht reicht.",
 a:{p:[84,84],t:92,h:[121,42],ol:20,ul:19,es:-1,f:[84,133]},b:{p:[84,84],t:94,h:[92,31],ol:7,ul:18,es:-1,f:[84,133]},
 fest:()=>"",bew:(j,t)=>{const h=j.arm[1];return `<path class="g" d="M${pt(h)}L${n(h[0]+15)} ${n(h[1]+.5)}"/><path class="k" d="M${n(h[0]+15)} ${n(h[1]+.5)}L160 34"/><circle class="g" cx="160" cy="34" r="4"/>`+stapel(174,t)}},
{id:"hammercurls",name:"Hammercurls",muskel:"Arme",typ:"gewicht",schritt:1,start:6,akt:["unterarm"],
 tipp:"Handflächen zeigen zueinander, Ellbogen bleiben am Körper. Abwechselnd und ohne Schwung heben.",
 a:{p:[95,84],t:90,ua:-88,la:-78,ua2:-80,la2:58,f:[95,133]},b:{p:[95,84],t:90,ua:-84,la:58,ua2:-82,la2:-78,f:[95,133]},fest:()=>"",bew:j=>quer(j.arm2),vor:j=>quer(j.arm)},
{id:"trizeps-ueberkopf",name:"Trizepsstrecken über Kopf",muskel:"Arme",typ:"gewicht",schritt:1,start:6,akt:["unterarm"],
 tipp:"Eine Hantel mit beiden Händen halten. Ellbogen zeigen nach oben und bleiben ruhig, nur die Unterarme bewegen sich.",
 a:{p:[92,104],t:90,ua:82,la:222,f:[117,133]},b:{p:[92,104],t:90,ua:86,la:92,f:[117,133]},
 fest:()=>sitz(77,115),bew:j=>gedreht([j.arm[1][0],j.arm[1][1]+5],90)},
{id:"liegestuetz-eng",name:"Enge Liegestütze",muskel:"Arme",typ:"koerper",schritt:2.5,start:0,akt:["arm"],
 tipp:"Hände schulterbreit, Ellbogen nah am Körper nach hinten führen. Zu schwer? Auf die Knie gehen.",
 a:{p:[100,109],t:22,h:[135,133],f:[53,128],z:-70},b:{p:[101,121],t:9,h:[135,133],f:[53,129],z:-70},fest:()=>"",bew:()=>""},
{id:"dips",name:"Dips",muskel:"Arme",typ:"koerper",schritt:2.5,start:0,akt:["arm"],
 tipp:"Schultern tief halten und nur absenken, bis die Oberarme waagerecht sind. Als Einstieg die Maschine mit Unterstützung nehmen.",
 a:{p:[92,80],t:84,h:[97,79],ka:-84,fa:-160},b:{p:[87,97],t:70,h:[97,79],ka:-76,fa:-176},
 fest:()=>strich(82,82,146,82,"g")+strich(140,82,140,BODEN,"r")+strich(118,BODEN,162,BODEN,"r"),bew:()=>""},
{id:"mountain-climbers",name:"Mountain Climbers",muskel:"Bauch",typ:"zeit",schritt:5,start:20,akt:["bein","bein2"],
 tipp:"Hände unter den Schultern, Hüfte bleibt tief. Knie abwechselnd zur Brust ziehen und gleichmäßig atmen.",
 a:{p:[98,101],t:11.5,h:[138,133],f:[51,127],z:-70,f2:[110,126],z2:-50},b:{p:[98,101],t:11.5,h:[138,133],f:[110,126],z:-50,f2:[51,127],z2:-70},fest:()=>"",bew:()=>""},
{id:"dead-bug",name:"Dead Bug",muskel:"Bauch",typ:"koerper",schritt:2.5,start:0,akt:["arm2","bein"],
 tipp:"Unterer Rücken bleibt fest am Boden. Einen Arm und das andere Bein langsam strecken, dann die Seite wechseln.",
 a:{p:[104,129],t:180,ua:90,la:90,ua2:86,la2:88,ka:88,fa:2,ka2:82,fa2:0},b:{p:[104,129],t:180,ua:90,la:90,ua2:170,la2:174,ka:10,fa:4,ka2:82,fa2:0},fest:()=>"",bew:()=>""},
{id:"laufen",name:"Laufband",muskel:"Ausdauer",typ:"lauf",akt:["bein","bein2"],tempo:.62,
 tipp:"So langsam, dass du noch in ganzen Sätzen reden könntest.",
 a:{p:[86,78],t:84,ua:-140,la:-48,ua2:-52,la2:40,ka:-42,fa:-92,ka2:-112,fa2:-168},b:{p:[86,78],t:84,ua:-52,la:40,ua2:-140,la2:-48,ka:-112,fa:-168,ka2:-42,fa2:-92},
 fest:()=>strich(44,131,142,131,"p")+strich(138,130,150,58,"r")+strich(150,58,134,62,"g")+strich(44,BODEN,150,BODEN,"r"),bew:()=>""}
];
/* Gerät und mitarbeitende Muskeln, für Baukasten und Körperkarte */
const G={maschine:"beinpresse brustpresse rudern-kabel beinbeuger schulterpresse beinstrecker schraegbank latzug rueckenstrecker bauchmaschine trizeps abduktoren adduktoren butterfly klimmzug-hilfe face-pulls dips",hantel:"seitheben kniebeuge bizepscurls kreuzheben-rum ausfallschritt rudern-kh wadenheben split-kniebeuge bankdruecken-kh schulterdruecken-kh frontheben hammercurls trizeps-ueberkopf",langhantel:"hipthrust kniebeuge-lh bankdruecken kreuzheben",stange:"klimmzug beinheben",koerper:"plank liegestuetz crunch glute-bridge wandsitz superman bird-dog liegestuetz-eng mountain-climbers dead-bug"};
const NEBEN={brustpresse:["Arme","Schultern"],schraegbank:["Arme","Schultern"],liegestuetz:["Arme","Schultern","Bauch"],"rudern-kabel":["Arme"],latzug:["Arme"],klimmzug:["Arme"],"rudern-kh":["Arme"],schulterpresse:["Arme"],"kreuzheben-rum":["Rücken"],kniebeuge:["Bauch"],plank:["Schultern"],rueckenstrecker:["Beine"],"kniebeuge-lh":["Bauch","Rücken"],bankdruecken:["Arme","Schultern"],"bankdruecken-kh":["Arme","Schultern"],butterfly:["Schultern"],kreuzheben:["Beine"],"klimmzug-hilfe":["Arme"],superman:["Beine"],"bird-dog":["Bauch","Beine"],"schulterdruecken-kh":["Arme"],"face-pulls":["Rücken"],"liegestuetz-eng":["Brust","Schultern"],dips:["Brust","Schultern"],"mountain-climbers":["Schultern","Beine"]};
Object.entries(G).forEach(([g,l])=>l.split(" ").forEach(id=>{const u=U.find(x=>x.id===id);u.geraet=g;u.neben=NEBEN[id]||[]}));
const NACH_ID=Object.fromEntries(U.map(u=>[u.id,u]));

/* ---------- Der Körper: Haut, Kleidung, Schatten und die arbeitenden Muskeln ---------- */
const M={beinpresse:"quad po",brustpresse:"brust trizeps","rudern-kabel":"lat bizeps",beinbeuger:"ham",schulterpresse:"delt trizeps",plank:"bauch",klimmzug:"lat bizeps",beinstrecker:"quad",schraegbank:"brust delt",latzug:"lat bizeps",rueckenstrecker:"kreuz po",seitheben:"delt",bauchmaschine:"bauch",kniebeuge:"quad po",liegestuetz:"brust trizeps",bizepscurls:"bizeps",trizeps:"trizeps","kreuzheben-rum":"ham kreuz",ausfallschritt:"quad po","rudern-kh":"lat bizeps",crunch:"bauch",beinheben:"bauch",wadenheben:"wade",hipthrust:"po ham",laufen:"quad wade","kniebeuge-lh":"quad po","split-kniebeuge":"quad po","glute-bridge":"po ham",wandsitz:"quad",abduktoren:"aussen",adduktoren:"innen",bankdruecken:"brust trizeps","bankdruecken-kh":"brust trizeps",butterfly:"brust",kreuzheben:"kreuz po ham","klimmzug-hilfe":"lat bizeps",superman:"kreuz po","bird-dog":"kreuz po","schulterdruecken-kh":"delt",frontheben:"delt","face-pulls":"delt",hammercurls:"bizeps","trizeps-ueberkopf":"trizeps","liegestuetz-eng":"trizeps",dips:"trizeps","mountain-climbers":"bauch","dead-bug":"bauch"};
const plus=(p,q,f=1)=>[p[0]+q[0]*f,p[1]+q[1]*f],zw=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
const richt=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/d,(b[1]-a[1])/d]};
/* verjüngtes Glied: Hülle um zwei Kreise */
function huelle(a,b,ra,rb){const u=richt(a,b),w=Math.atan2(u[1],u[0]),k=Math.acos(Math.max(-1,Math.min(1,(ra-rb)/(Math.hypot(b[0]-a[0],b[1]-a[1])||1)))),q=(p,r,x)=>[p[0]+Math.cos(x)*r,p[1]+Math.sin(x)*r];
  return `M${pt(q(a,ra,w+k))}A${n(ra)} ${n(ra)} 0 1 1 ${pt(q(a,ra,w-k))}L${pt(q(b,rb,w-k))}A${n(rb)} ${n(rb)} 0 ${k>Math.PI/2?1:0} 1 ${pt(q(b,rb,w+k))}Z`}
/* weiche geschlossene Form durch Punkte */
function weich(p){const l=p.length;let d="M"+pt(p[0]);for(let i=0;i<l;i++){const a=p[(i-1+l)%l],b=p[i],c=p[(i+1)%l],e=p[(i+2)%l];d+=`C${pt([b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6])} ${pt([c[0]-(e[0]-b[0])/6,c[1]-(e[1]-b[1])/6])} ${pt(c)}`}return d+"Z"}
const form=(k,d)=>`<path class="${k}" d="${d}"/>`;
/* Glied mit Schattenseite; seite: +1 Vorderseite, -1 Rückseite */
function glied(a,b,ra,rb,k){const u=richt(a,b),h=[-u[1],u[0]],o=h[1]>0||(h[1]===0&&h[0]<0)?h:[-h[0],-h[1]];
  return form(k,huelle(a,b,ra,rb))+form(k+"s",huelle(plus(a,o,ra*.42),plus(b,o,rb*.42),ra*.56,rb*.56))}
function bauch(a,b,f,g,ab,r,sei,k){const u=richt(a,b),v=[u[1],-u[0]];return form(k,huelle(plus(zw(a,b,f),v,ab*sei),plus(zw(a,b,g),v,ab*sei*.8),r,r*.62))}
function fuss(f,z){const d=richt(f,z),s=[-d[1],d[0]],h=plus(plus(f,d,-2.6),s,.6),v=plus(plus(z,d,1.6),s,1.3);return form("schuh",huelle(h,v,3.9,2.5))+form("schuhs",huelle(plus(h,s,2.2),plus(v,s,1),1.7,1.5))+`<path class="sohle" d="M${pt(plus(h,s,4))}L${pt(plus(v,s,2.8))}"/>`}
function beinBild(h,b,m){const [k,f,z]=b;
  return glied(k,f,4.9,2.9,"haut")+bauch(k,f,.2,.55,-1.5,3.3,1,m.includes("wade")?"glut":"haut")+fuss(f,z)
   +glied(h,k,7.4,5,"haut")+glied(h,zw(h,k,.56),8,6.9,"hose")+(m.includes("quad")?bauch(h,k,.3,.86,2.2,3.7,1,"glut"):"")+(m.includes("ham")?bauch(h,k,.3,.86,-2.4,3.6,1,"glut"):"")}
function armBild(s,a,m){const [e,h]=a;
  return glied(e,h,3.7,2.5,"haut")+glied(s,e,4.7,3.6,"haut")+(m.includes("bizeps")?bauch(s,e,.42,.84,1.2,2.9,1,"glut"):"")+(m.includes("trizeps")?bauch(s,e,.42,.86,-1.2,2.9,1,"glut"):"")
   +glied(s,zw(s,e,.4),5.7,5,"hemd")+(m.includes("delt")?form("glut",huelle(plus(s,richt(s,e),-1.2),zw(s,e,.26),4.1,3.4)):"")+form("haut",huelle(h,plus(h,richt(e,h),2.6),2.9,2.5))}
function kopfBild(s,g){const a=[Math.cos(rad(g)),-Math.sin(rad(g))],v=[Math.sin(rad(g)),Math.cos(rad(g))],c=plus(plus(s,a,15.5),v,1.2),P=(o,f)=>plus(plus(c,a,o),v,f);
  return glied(plus(s,a,1),P(-5,-1.4),4,3.5,"haut")
   +form("haut",weich([P(-8,4.4),P(-5.2,6.2),P(-3.4,6.2),P(-1.3,8),P(.8,6.6),P(5,6.5),P(8.4,3),P(8.8,-2),P(6,-6.4),P(0,-7),P(-4.6,-4.6),P(-7.4,.4)]))
   +form("hauts",weich([P(-8,4.2),P(-6,3.4),P(-4,-1),P(-1,-4),P(-1,-6.6),P(-4.8,-4.6),P(-7.4,.4)]))
   +form("haar",weich([P(5,6.8),P(9.2,4),P(10,-1.4),P(7.4,-7),P(1,-8),P(-3.8,-6),P(-1.6,-3.4),P(2.4,-2.4),P(5,1.8)]))
   +`<circle class="hauts" cx="${n(P(-.6,-2.2)[0])}" cy="${n(P(-.6,-2.2)[1])}" r="1.7"/><circle class="auge" cx="${n(P(1.2,4.7)[0])}" cy="${n(P(1.2,4.7)[1])}" r=".8"/>`}
function rumpfBild(h,t,m){const a=[Math.cos(rad(t)),-Math.sin(rad(t))],v=[Math.sin(rad(t)),Math.cos(rad(t))],P=(o,f)=>plus(plus(h,a,o),v,f);
  return form("hemd",weich([P(42,-2.8),P(36,-7.6),P(24,-7.6),P(11,-5.6),P(0,-7.6),P(-3,-3),P(-3,4),P(2,6.8),P(12,6.2),P(27,8.8),P(35,7.4),P(41,3)]))
   +form("hemds",weich([P(41,-3),P(36,-7.4),P(24,-7.4),P(11,-5.4),P(0,-7.4),P(-2,-3),P(10,-1.8),P(24,-3),P(36,-3)]))
   +(m.includes("brust")?form("glut",weich([P(36,2.4),P(35.4,6.6),P(28,8.2),P(23.4,6.6),P(25,2.4)])):"")
   +(m.includes("lat")?form("glut",weich([P(35,-6.4),P(26,-7),P(14,-5),P(15,-1.6),P(27,-.6),P(35,-2)])):"")
   +(m.includes("bauch")?form("glut",weich([P(24,4.4),P(23,7.2),P(12,5.7),P(4,6),P(4,2.4),P(13,2)])):"")
   +(m.includes("kreuz")?form("glut",weich([P(23,-7),P(12,-5.2),P(3,-6.4),P(3,-2.6),P(13,-1.4),P(23,-3)])):"")}
const poBild=(h,k,m)=>{if(!m.includes("po"))return "";const u=richt(h,k),v=[u[1],-u[0]];return form("glut",huelle(plus(h,v,-3.4),plus(plus(h,u,6),v,-3.4),4,3.2))};

function zeichne(id,t){
  const u=NACH_ID[id];if(!u)return "";
  const m=(M[id]||"").split(" "),h={};for(const k of new Set([...Object.keys(u.a),...Object.keys(u.b)]))h[k]=mix(u.a[k],u.b[k],t);
  if(id==="laufen"){const lauf=f=>{const o=-86+36*Math.sin(f);return [o,o-14-72*Math.max(0,Math.cos(f))]},f=t*2*Math.PI,g=f+Math.PI;
    [h.ka,h.fa]=lauf(f);[h.ka2,h.fa2]=lauf(g);h.ua=-92+42*Math.sin(g);h.la=h.ua+88;h.ua2=-92+42*Math.sin(f);h.la2=h.ua2+88;h.p=[86,79-2.5*Math.abs(Math.cos(f))]}
  let s=`<path class="b" d="M14 ${BODEN+2}H190"/>`+u.fest();
  if(u.front){
    const cx=100,y=h.y,sy=y-RUMPF+3,X=(v,x)=>cx+v*x,knie=[],haende=[];let b="",arm="";
    for(const v of [-1,1]){const hu=[X(v,5.5),y],kn=u.sitz?[X(v,h.kx),y+8]:[X(v,8),y+25],fu=u.sitz?[X(v,h.fx),131]:[X(v,9),131];knie.push(kn);
      /* im Sitzen zeigt der Oberschenkel nach vorn und wirkt kürzer */
      b+=u.sitz?glied(kn,fu,5.6,2.9,"haut")+form("schuh",huelle([fu[0],133],[fu[0]+v*1.6,134.2],3.6,3.2))+`<path class="sohle" d="M${n(fu[0]-3.4)} 137.4H${n(fu[0]+3.4)}"/>`+glied(hu,kn,8.4,6.4,"haut")+glied(hu,zw(hu,kn,.72),8.8,7.4,"hose")+(m.includes("aussen")?form("glut",huelle([hu[0]+v*4.6,hu[1]-1],[zw(hu,kn,.8)[0]+v*4,zw(hu,kn,.8)[1]-2],3,2.6)):"")+(m.includes("innen")?form("glut",huelle([hu[0]+v*.5,hu[1]+4.5],[zw(hu,kn,.85)[0]-v*1.5,zw(hu,kn,.85)[1]+3],2.6,2.6)):""):
        glied(kn,fu,4.9,2.9,"haut")+form("schuh",huelle([X(v,9.4),133],[X(v,12),134.4],3.4,2.7))+`<path class="sohle" d="M${n(X(v,7))} 137.4H${n(X(v,14.4))}"/>`+glied(hu,kn,7.2,5,"haut")+glied(hu,zw(hu,kn,.56),7.8,6.8,"hose");
      const sp=(a,l,p)=>{const q=pol([0,0],a,l);return [p[0]+v*q[0],p[1]+q[1]]},sc=[X(v,12.5),sy+2],e=sp(h.ua,h.ol??OARM,sc),ha=sp(h.la,h.ul??UARM,e);haende.push(ha);
      arm+=glied(e,ha,3.7,2.5,"haut")+glied(sc,e,4.8,3.7,"haut")+glied(sc,zw(sc,e,.4),5.8,5,"hemd")+(m.includes("delt")?form("glut",huelle(plus(sc,richt(sc,e),-1),zw(sc,e,.3),4.3,3.5)):"")+(u.sitz?"":hantel(ha))+`<circle class="haut" cx="${n(ha[0])}" cy="${n(ha[1])}" r="3"/>`}
    const T=[[cx-5,sy-4],[cx-13,sy],[cx-14,sy+9],[cx-10.5,sy+22],[cx-10,y-1],[cx-8,y+3],[cx+8,y+3],[cx+10,y-1],[cx+10.500,sy+22],[cx+14,sy+9],[cx+13,sy],[cx+5,sy-4]];
    const j={knie,haende},vorm=u.vor?u.vor(j,t):"",brust=m.includes("brust")?[-1,1].map(v=>form("glut",weich([[X(v,.4),sy+3.5],[X(v,5),sy+2.5],[X(v,11),sy+3.5],[X(v,12),sy+9],[X(v,8.5),sy+13.5],[X(v,3.5),sy+14.5],[X(v,.4),sy+13]]))).join(""):"";
    return s+u.bew(j,t)+(u.sitz?"":b)+form("hemd",weich(T))+form("hemds",weich([[cx+4,sy-1],[cx+13,sy+1],[cx+13.500,sy+9],[cx+10,sy+22],[cx+9.500,y],[cx+3,y+1],[cx+5,sy+20]]))+brust+(u.sitz?b:"")+glied([cx,sy-3],[cx,sy-9],4,3.6,"haut")
      +form("haut",weich([[cx,sy-6],[cx-5,sy-9],[cx-6.6,sy-16],[cx-5.6,sy-22],[cx,sy-24.500],[cx+5.600,sy-22],[cx+6.600,sy-16],[cx+5,sy-9]]))
      +form("haar",weich([[cx-6.800,sy-15],[cx-7.600,sy-21],[cx-4,sy-26],[cx+3,sy-26.500],[cx+7.600,sy-22],[cx+6.800,sy-15],[cx+5,sy-20],[cx-2,sy-21.500],[cx-5.400,sy-19.500]]))
      +`<circle class="auge" cx="${cx-2.5}" cy="${n(sy-15.5)}" r=".8"/><circle class="auge" cx="${cx+2.5}" cy="${n(sy-15.5)}" r=".8"/>`+vorm+arm;
  }
  const j=koerper(h),z=[3.6,-1.8],v=l=>l&&l.map(p=>plus(p,z));
  /* die hintere Körperseite leicht versetzt und dunkler gibt Tiefe */
  s+=`<g class="fern">${beinBild(j.bein2?j.hueft:plus(j.hueft,z),j.bein2||v(j.bein),[])}${armBild(j.arm2?j.sch:plus(j.sch,z),j.arm2||v(j.arm),[])}</g>`;
  const griffVorn=u.bew(j,t);
  return s+griffVorn+rumpfBild(j.hueft,h.t,m)+form("hose",huelle(j.hueft,plus(j.hueft,[Math.cos(rad(h.t)),-Math.sin(rad(h.t))],3.500),7.900,7.200))+beinBild(j.hueft,j.bein,m)+poBild(j.hueft,j.bein[0],m)+kopfBild(j.sch,h.kn??h.t)+(u.vor?u.vor(j,t):"")+armBild(j.sch,j.arm,m);
}

const satz=(id,saetze,von,bis)=>({id,saetze,von,bis});
const VORLAGEN=[
{id:"gym-a",name:"Gym-Tag A",art:"gym",plan:true,ort:"Gym",uebungen:[satz("beinpresse",3,8,12),satz("brustpresse",3,8,12),satz("rudern-kabel",3,8,12),satz("beinbeuger",3,10,12),satz("schulterpresse",2,8,12),satz("plank",3,30,45)]},
{id:"laufband",name:"Laufband",art:"lauf",plan:true,ort:"Keller",uebungen:[]},
{id:"gym-b",name:"Gym-Tag B",art:"gym",plan:true,ort:"Gym",uebungen:[satz("klimmzug",3,5,6),satz("beinstrecker",3,10,12),satz("schraegbank",3,8,12),satz("latzug",2,8,12),satz("rueckenstrecker",3,10,12),satz("seitheben",2,12,15),satz("bauchmaschine",3,10,15)]}
];
const STUFEN=[{wochen:"1–2",runden:8,joggen:2},{wochen:"3–4",runden:7,joggen:3},{wochen:"5–6",runden:5,joggen:5},{wochen:"7–8",runden:3,joggen:10},{wochen:"9–10",runden:2,joggen:15},{wochen:"11–12",runden:1,joggen:20},{wochen:"13–14",runden:1,joggen:30}];
/* Körperkarte: vorne und hinten, Farbe je Muskelgruppe von außen */
const T=(m,d)=>[m,d],KOERPER=[
 ["Vorne",[T(0,"M42 4h16q6 0 6 8v8q0 10-14 14Q36 30 36 20v-8q0-8 6-8Z"),T("Schultern","M34 39q-14 0-16 15l9 3q3-9 13-13ZM66 39q14 0 16 15l-9 3q-3-9-13-13Z"),T("Brust","M49 44v20q-12 6-20-3 0-14 11-16ZM51 44v20q12 6 20-3 0-14-11-16Z"),T("Arme","M17 57l9 3-5 30-9-2ZM83 57l-9 3 5 30 9-2ZM12 91l8 2-5 27-7-2ZM88 91l-8 2 5 27 7-2Z"),T("Bauch","M32 67q8 4 17 1v41q-12-3-15-12ZM68 67q-8 4-17 1v41q12-3 15-12Z"),T("Beine","M33 104q6 9 15 9l-2 45-13-2q-5-26 0-52ZM67 104q-6 9-15 9l2 45 13-2q5-26 0-52ZM34 162l11 1-3 34h-7ZM66 162l-11 1 3 34h7Z")]],
 ["Hinten",[T(0,"M42 4h16q6 0 6 8v8q0 10-14 14Q36 30 36 20v-8q0-8 6-8Z"),T("Schultern","M34 39q-14 0-16 15l9 3q3-9 11-15ZM66 39q14 0 16 15l-9 3q-3-9-11-15Z"),T("Rücken","M49 37v61l-13-6q-6-16-7-34 4-14 20-21ZM51 37v61l13-6q6-16 7-34-4-14-20-21Z"),T("Arme","M17 57l9 3-5 30-9-2ZM83 57l-9 3 5 30 9-2ZM12 91l8 2-5 27-7-2ZM88 91l-8 2 5 27 7-2Z"),T("Beine","M35 96l14 5v18q-10 4-17-3ZM65 96l-14 5v18q10 4 17-3ZM32 121q8 5 16 2l-3 35-12-2ZM68 121q-8 5-16 2l3 35 12-2ZM34 162l11 1-3 34h-7ZM66 162l-11 1 3 34h7Z")]]];
window.FORGE_DATEN={KOERPER,UEBUNGEN:U,NACH_ID,VORLAGEN,STUFEN,zeichne};
})();
