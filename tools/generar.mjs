// Genera la edición del día de La Crónica de Sion en papel con los datos de cdsn-datos (solo lectura).
// Datos y cifras los pone este programa; la IA (tools/redactor.mjs) solo escribe titulares y pies, y se puede apagar en config.json.
//   node tools/generar.mjs                      -> lee cdsn-datos por internet y escribe en ediciones/
//   node tools/generar.mjs --fuente DIR --ahora 2026-12-28T23:55:00+01:00   -> con una copia local (pruebas y ediciones antiguas)
import fs from 'node:fs';import path from 'node:path';import{fileURLToPath}from'node:url';import{redacta,redactaSemana}from'./redactor.mjs';import{semana}from'./semana.mjs';import{talDia,biografia}from'./anual.mjs';
const RAIZ=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const arg=n=>{const i=process.argv.indexOf('--'+n);return i<0?null:process.argv[i+1]};
const DATOS='https://raw.githubusercontent.com/ortemedder/cdsn-datos/main/',WEB='https://raw.githubusercontent.com/ortemedder/cdsn-web/main/';
const FUENTE=arg('fuente'),WEBDIR=arg('web'),AHORA=arg('ahora')?Date.parse(arg('ahora'))/1000:Date.now()/1000;
if(Number.isNaN(AHORA))throw Error('--ahora no es una fecha válida');

async function baja(url){for(let i=0;;i++){try{const r=await fetch(url);if(r.status==404)return null;if(!r.ok)throw Error(r.status+' '+url);return Buffer.from(await r.arrayBuffer())}catch(e){if(i>=3)throw e;await new Promise(s=>setTimeout(s,2000*2**i))}}}
async function lee(f){if(FUENTE){const p=path.join(FUENTE,f);return fs.existsSync(p)?fs.readFileSync(p,'utf8'):''}const b=await baja(DATOS+f);return b?b.toString('utf8'):''}
const json=t=>{try{return JSON.parse(t)}catch{return null}};
const madrid=t=>new Date(t*1000).toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'});
const hora=t=>new Date(t*1000).toLocaleTimeString('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit'});
const anios=(a,b)=>a?Number(b.slice(0,4))-Number(a.slice(0,4))+(b.slice(5)>=a.slice(5)?1:0):1;   // año de publicación: cambia en el aniversario del primer número
const dias=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
const limpia=s=>String(s||'').replace(/\*\*/g,'').replace(/[\p{Extended_Pictographic}\uFE0F\u200D▲▼➖]/gu,'').replace(/\s+/g,' ').trim();
const escribe=(f,o)=>{const t=JSON.stringify(o,null,1)+'\n',p=path.join(RAIZ,f);if(fs.existsSync(p)&&fs.readFileSync(p,'utf8')===t)return false;fs.writeFileSync(p,t);return true};

// ---- archivos de texto de cdsn-datos: # comentario, --- separa, [off] apaga ----
const bloques=t=>String(t||'').split(/^---\s*$/m).map(b=>b.split('\n').filter(l=>!l.trimStart().startsWith('#')).map(l=>l.trim())).filter(L=>L.some(Boolean));
const apagado=L=>L.some(l=>/^\[off\]$/i.test(l));
const imagenOk=f=>/^[\w./-]+\.(jpe?g|png|webp)$/i.test(f)&&!f.includes('..')&&!f.startsWith('/');
function campos(L,claves){const o={texto:[]};for(const l of L){const m=l.match(/^(\w+):\s*(.*)$/);if(m&&claves.includes(m[1].toLowerCase()))o[m[1].toLowerCase()]=m[2];else if(l&&!/^\[\w+\]$/.test(l))o.texto.push(l)}return o}
function comunicados(t){return bloques(t).filter(L=>!apagado(L)).map(L=>{const fijo=L.some(l=>/^\[fijo\]$/i.test(l));let img='';const T=[],mas=[];for(const l of L){const m=l.match(/^img:\s*(\S+)$/i);if(m){if(imagenOk(m[1])){if(!img)img=m[1];else mas.push(m[1])}}else if(l&&!/^\[\w+\]$/.test(l))T.push(l)}const f=img.match(/-(20\d\d)(\d\d)(\d\d)(?!\d)/);return{titulo:T[0]||'',texto:T.slice(1),img,fijo,...(mas.length?{mas}:{}),...(f?{fecha:f.slice(1).join('-')}:{})}}).filter(c=>c.titulo)}
function anuncios(t){return bloques(t).filter(L=>!apagado(L)).map(L=>{const a={titulo:'',sub:'',texto:[],pie:'',img:''};for(const l of L){if(!l||/^\[\w+\]$/.test(l))continue;if(!a.titulo)a.titulo=l;else if(l.startsWith('~'))a.sub=l.slice(1).trim();else if(/^pie:/i.test(l))a.pie=l.slice(4).trim();else if(/^img:/i.test(l)){const f=l.slice(4).trim();if(imagenOk(f))a.img=f}else if(!/^cmdrs?:/i.test(l))a.texto.push(l)}return a}).filter(a=>a.titulo)}
function semanal(t,claves,fecha){const ini=(String(t).match(/^inicio:\s*(\d{4}-\d\d-\d\d)/m)||[])[1];if(!ini||fecha<ini)return null;
  const B=bloques(String(t).replace(/^inicio:.*$/m,'')).filter(L=>!apagado(L));if(!B.length)return null;const L=B[Math.floor(dias(ini,fecha)/7)%B.length].filter(Boolean);return{nombre:L[0],...campos(L.slice(1),claves)}}
function bitacora(t){return bloques(t).filter(L=>!apagado(L)).map(L=>campos(L.filter(Boolean),['fecha','icono','titulo','sistema','quien','id'])).filter(b=>b.titulo&&b.fecha)}

function cargos(t){   // cargos.txt: «cargo: plural | singular» y debajo «Nombre | lo que se cuenta»
  const C=[];let g='',u='';for(const b of String(t||'').split('\n')){const l=b.trim();if(!l||l.startsWith('#'))continue;const m=l.match(/^cargo:\s*(.+)$/i),[a,...r]=(m?m[1]:l).split('|').map(x=>x.trim());
    if(m){g=a;u=r[0]||a}else if(g&&a)C.push({nombre:a,cargo:u,grupo:g,frase:r.join(' | ')})}return C}
const slug=n=>n.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');

// ---- parte ----
const roto=p=>!!(p.roto||p.perdido||/^\s*\{/.test(p.entradilla||'')||(!(p.puntos||[]).length&&!(p.hacer||[]).length));
const nombreNave={cobramkiii:'Cobra Mk III',panthermkii:'Panther Clipper Mk II',ferdelance:'Fer-de-Lance'};

function resumen(F,fecha){   // sube y baja, del resumen diario del escucha
  const n=(F.noticias||[]).filter(n=>n[2]=='resumen'&&madrid(n[0])<=fecha&&dias(madrid(n[0]),fecha)<=1).pop();if(!n)return null;
  const saca=(re)=>{const m=String(n[5]||'').match(re);return m?m[1].split(' · ').map(x=>x.match(/^(.*) ([+-][\d,]+)$/)).filter(Boolean).map(m=>[m[1],m[2].replace('-','−')]):[]};
  return{hora:hora(n[0]),dia:{suben:saca(/▲ Suben: (.*)/),bajan:saca(/▼ Bajan: (.*)/)},semana:{suben:saca(/En 7 días suben: (.*)/),bajan:saca(/En 7 días bajan: (.*)/)},
    conflictos:((String(n[5]||'').match(/⚔ Conflictos: (.*)/)||[])[1]||'').split(/;\s*/).map(x=>x.match(/^(.*?) \((.*)\)$/)).filter(Boolean).map(m=>[m[1],m[2][0].toUpperCase()+m[2].slice(1)])}}
function conflictos(A,R){   // las alertas ya calculadas; si no las hay, las del resumen del día
  const L=Object.entries((A&&A.sistemas)||{}).filter(([,v])=>v.niv>0&&/^(Guerra|Elecciones|Guerra civil)\b/i.test(v.txt||'')).sort((a,b)=>b[1].niv-a[1].niv).map(([s,v])=>[s,limpia(v.txt)]);
  return L.length?L:(R?R.conflictos:[])}
const COMO={salto:' (deducido)',marcador:' (sin confirmar)'},RES={ganado:'Ganado',perdido:'Perdido',empate:'Empate'};
const resultados=(F,hasta)=>(F.conflictos_hist||[]).filter(c=>RES[c.res]&&c.fin<=hasta).sort((a,b)=>b.fin-a.fin).slice(0,9).map(c=>[madrid(c.fin),c.sys,c.contra,`${c.g}-${c.p}`,RES[c.res]+(COMO[c.como]||'')]);
function obras(F){const M=new Map();for(const n of F.noticias||[]){if(n[2]!='obras'||n[0]<AHORA-86400||n[0]>AHORA)continue;const m=limpia(n[1]).match(/^(.*?): nueva obra (.*?)(?: \((\w+)\))?$/);if(m){if(!M.has(m[1]))M.set(m[1],[]);const L=M.get(m[1]);if(!L.includes(m[2]))L.push(m[2])}}return[...M].slice(0,6)}
function cierre(F,p){   // conflictos posteriores al parte
  const peso=t=>/🏁|🎉/u.test(t)?0:/✅|❌|ganado|perdido/.test(t)?1:/🔻|POSIBLE ATAQUE|DÍA DECISIVO/.test(t)?2:9,V=new Set();
  return(F.noticias||[]).filter(n=>n[0]>p.publicar_t&&n[0]<=AHORA&&(n[2]=='conflictos'||/nuevo sistema para/.test(n[1]))&&peso(n[1])<9).sort((a,b)=>peso(a[1])-peso(b[1])||b[0]-a[0]).filter(n=>{const k=n[4]||n[1];if(V.has(k))return false;V.add(k);return true}).slice(0,2)
    .map(n=>{const s=n[4]||'',t=n[1];return{hora:hora(n[0]),titulo:/🏁/u.test(t)?`Termina el conflicto en ${s}`:/nuevo sistema/.test(t)?`Llegamos a ${s}`:/🔻/u.test(t)?`Ventaja mínima en ${s}`:/POSIBLE ATAQUE/.test(t)?`Posible ataque en ${s}`:/DÍA DECISIVO/.test(t)?`Día decisivo en ${s}`:`Nuevo marcador en ${s}`,texto:limpia(t).replace(/POSIBLE ATAQUE/,'Posible ataque').replace(/DÍA DECISIVO/,'día decisivo').replace(/EMPATE/,'empate').replace(/VICTORIA/,'victoria').replace(/DERROTA/,'derrota').replace(/([^.])$/,'$1.')}})}

// ---- lo que ha cambiado desde que se escribió el parte ----
// Compara los datos que había entonces (historial de cdsn-datos) con los de ahora, sistema a sistema. El texto del parte no se toca.
async function datosDeEntonces(t){
  if(FUENTE){const f=arg('base');return f&&fs.existsSync(f)?json(fs.readFileSync(f,'utf8')):null}
  try{const u=`https://api.github.com/repos/ortemedder/cdsn-datos/commits?path=faccion.json&per_page=1&until=${new Date((t-600)*1000).toISOString()}`;   // 10 minutos antes: lo que tarda en escribirse
    const r=await fetch(u,{headers:{accept:'application/vnd.github+json','user-agent':'cdsn-papel',...(process.env.GITHUB_TOKEN?{authorization:'Bearer '+process.env.GITHUB_TOKEN}:{})}});if(!r.ok)throw Error(r.status);
    const c=await r.json();if(!c[0])return null;const b=await baja(`https://raw.githubusercontent.com/ortemedder/cdsn-datos/${c[0].sha}/faccion.json`);return b?json(b.toString('utf8')):null
  }catch(e){console.log('No se puede comparar con los datos del parte:',e.message);return null}}
const pct=x=>Number(x).toFixed(1).replace('.',',')+' %',TIPO={war:'la guerra',civilwar:'la guerra civil',election:'las elecciones'};
export function cambios(F0,F1,s,texto=''){
  const a=(F0.sistemas||{})[s],b=(F1.sistemas||{})[s];if(!a||!b||a.inf==null||b.inf==null)return null;const L=[],vivo=c=>c&&!c.terminado;
  const A=(a.conflictos||[]).filter(vivo),B=(b.conflictos||[]).filter(vivo),que=c=>`${TIPO[String(c.tipo).replace(/\W/g,'')]||'el conflicto'} contra ${c.contra}`,son=c=>c.tipo=='election';
  for(const c of A){const d=B.find(x=>x.contra==c.contra);
    if(!d){const h=(F1.conflictos_hist||[]).filter(h=>h.sys==s&&h.contra==c.contra&&h.fin>=(c.desde||0)&&!(F0.conflictos_hist||[]).some(o=>o.sys==s&&o.contra==h.contra&&o.fin==h.fin)).pop();
      if(h)L.push([0,`${son(c)?'han terminado':'ha terminado'} ${que(c)}`+(RES[h.res]?`, con ${{ganado:'victoria',perdido:'derrota',empate:'empate'}[h.res]} ${h.g}-${h.p}${COMO[h.como]||''}`:', con resultado desconocido')]);continue}
    if(c.estado!='active'&&d.estado=='active')L.push([1,`${son(d)?'han empezado':'ha empezado'} ${que(d)}`+(d.ganados+d.perdidos?`, y CDSN va ${d.ganados}-${d.perdidos}`:'')]);
    else if(c.ganados!=d.ganados||c.perdidos!=d.perdidos)L.push([1,`CDSN va ${d.ganados}-${d.perdidos} en ${que(d)}`])}
  for(const d of B)if(!A.some(c=>c.contra==d.contra)&&(d.estado=='active'||d.estado=='pending'))L.push([1,d.estado=='active'?`${son(d)?'han empezado':'ha empezado'} ${que(d)}`:`${son(d)?'quedan pendientes':'queda pendiente'} ${que(d)}`]);
  if(typeof a.ctrl=='boolean'&&typeof b.ctrl=='boolean'&&a.ctrl!=b.ctrl&&b.t>a.t)L.push([0,b.ctrl?'CDSN ya controla el sistema':`CDSN ya no controla el sistema${b.ctrl_n&&b.ctrl_n!=F1.faccion?`: lo controla ${b.ctrl_n}`:''}`]);
  if(b.t>a.t&&Math.abs(b.inf-a.inf)>=1)L.push([2,`la influencia pasa del ${pct(a.inf)} al ${pct(b.inf)}`]);
  if(!L.length&&b.t>a.t&&(F0.t||0)-a.t>86400&&/sin datos|datos? (de hace|viejos?|obsoletos?)|DATO OBSOLETO|sin confirmar|escáner|visita/i.test(texto))L.push([3,`ya hay datos nuevos, con la influencia en el ${pct(b.inf)}`]);
  return L.length?{s,t:b.t,n:Math.min(...L.map(x=>x[0])),x:L.sort((x,y)=>x[0]-y[0]).map(x=>x[1]).join('; ')}:null}
const nombres=t=>[...new Set([...String(t||'').matchAll(/\[\[(.+?)\]\]/g)].map(m=>m[1]))];
export function alDia(F0,F1,p){
  if(!F0)return null;const linea=(S,texto,max=3)=>{const C=S.map(s=>cambios(F0,F1,s,texto)).filter(Boolean).sort((a,b)=>a.n-b.n).slice(0,max);return C.length?C.map(c=>`en [[${c.s}]], ${c.x} (${hora(c.t)})`).join('. ').replace(/(^|\. )en /g,'$1En ')+'.':''};
  const P=(p.puntos||[]).map(x=>`${x.titulo||''} ${x.texto||''}`),en=new Set(P.flatMap(nombres)),ent=`${p.titular||''} ${p.entradilla||''}`;
  const o={entradilla:linea(nombres(ent).filter(s=>!en.has(s)),ent),puntos:P.map(t=>linea(nombres(t),t)),hacer:(p.hacer||[]).map(h=>linea(nombres(h.split(' · ')[0]),h,2))};
  return o.entradilla||o.puntos.some(Boolean)||o.hacer.some(Boolean)?o:null}

async function copiaImagen(f){   // las imágenes de la web se copian aquí para que las ediciones antiguas no se rompan
  const d=path.join(RAIZ,'img/web',f);if(fs.existsSync(d))return`img/web/${f}`;
  const p=WEBDIR&&path.join(WEBDIR,f),b=WEBDIR?(fs.existsSync(p)?fs.readFileSync(p):null):await baja(WEB+f);if(!b)return'';
  fs.mkdirSync(path.dirname(d),{recursive:true});fs.writeFileSync(d,b);return`img/web/${f}`}

const indice=()=>fs.readdirSync(path.join(RAIZ,'ediciones')).filter(f=>/^\d{4}-\d\d-\d\d(-[\w-]+)?\.json$/.test(f)).map(f=>json(fs.readFileSync(path.join(RAIZ,'ediciones',f),'utf8'))).filter(Boolean);
// dibujos de portada: archivo, pie por defecto y descripción para la IA
const DIBUJOS=[['mesa','Oficiales ante el mapa del sector.','Tres oficiales con traje espacial alrededor de una mesa con un mapa estelar holográfico, en un puente de mando'],['nave','Salida de una patrulla.','Una nave de combate sale de una estación con anillo giratorio; al fondo, un planeta con anillos'],['vigia','Un observador sigue el paso de la flota.','Un astronauta con prismáticos en una luna mira pasar una nave ante un planeta con anillos'],['bandera','La bandera de la facción, sobre el cañón.','Un astronauta planta una bandera que dice Territorio CDSN al borde de un cañón con una ciudad al fondo'],['piloto','Un piloto, pendiente de las alertas.','Un piloto con casco a los mandos de su cabina, con avisos y un mapa estelar holográfico']];

async function main(){
  const[ia,al,fa,aj,tn,ta,tb,tr,te,tv,tc]=await Promise.all(['cronica_ia.json','alertas.json','faccion.json','ajustes.json','noticia_fija.txt','anuncios.txt','bitacora.txt','raxxla_parte.json','excursiones.txt','nave_semana.txt','cargos.txt'].map(lee));
  const P=json(ia),F=json(fa)||{},A=json(al);if(!P||!Array.isArray(P.partes))throw Error('cronica_ia.json no se puede leer');
  const AJ=json(aj)||{},on=k=>AJ[k]!==false;
  const partes=P.partes.filter(p=>!roto(p)&&(p.publicar_t||p.t||0)<=AHORA).map(p=>({...p,publicar_t:p.publicar_t||p.t}));
  if(!partes.length){console.log('No hay ningún parte publicado.');return}
  const existe=id=>fs.existsSync(path.join(RAIZ,`ediciones/${id}.json`)),cfg=json(fs.readFileSync(path.join(RAIZ,'config.json'),'utf8'))||{},hoy=madrid(AHORA);
  const flash=p=>p.edicion=='FLASH',hacer=[],normal=partes.filter(p=>!flash(p)).pop(),fl=partes.filter(flash).pop();
  const ya=indice().filter(e=>e.tipo!='C').map(e=>e.parte.publicar_t),ultimo=Math.max(0,...ya);
  const esSab=new Date(hoy+'T12:00:00Z').getUTCDay()==6,semanal_=arg('semana')||(cfg.semanal_desde&&hoy>=cfg.semanal_desde&&esSab?hoy:null);let sem=null;   // --semana AAAA-MM-DD: prueba de la semanal con cualquier día
  if(semanal_&&existe(semanal_))console.log('La edición semanal ya está hecha.');
  else if(semanal_&&!arg('semana')&&hora(AHORA)<(cfg.hora||'07:00'))console.log('Aún no son las',cfg.hora||'07:00','en Madrid.');
  else if(semanal_){sem=await semana({dir:arg('git'),sabado:semanal_,ahora:AHORA,partes,lee});hacer.push([normal||partes.at(-1),semanal_,false])}
  else if(existe(hoy))console.log('La edición de hoy ya está hecha.');
  else if(cfg.diaria_hasta&&hoy>cfg.diaria_hasta)console.log('La edición diaria terminó el',cfg.diaria_hasta+'.');
  else if(hora(AHORA)<(cfg.hora||'07:00'))console.log('Aún no son las',cfg.hora||'07:00','en Madrid.');
  else if(!normal||normal.publicar_t<=ultimo||AHORA-normal.publicar_t>36*3600)console.log('No hay parte nuevo desde la última edición: se espera al siguiente.');
  else hacer.push([normal,hoy,false]);
  if(fl&&AHORA-fl.publicar_t<2*86400&&!existe(madrid(fl.publicar_t)+'-flash'))hacer.push([fl,madrid(fl.publicar_t),true]);
  for(const[p,fecha,esp]of hacer){
    const id=fecha+(esp?'-flash':''),f=`ediciones/${id}.json`;
    const dia=new Date(fecha+'T12:00:00Z').getUTCDay(),R=resumen(F,fecha),tipo=esp?'C':sem?'S':dia==0||dia==6?'B':'A';
    const C=on('comunicados')?comunicados(tn):[],AN=on('anuncios')?anuncios(ta):[],giro=dias('2026-11-27',fecha);
    const ex=semanal(te,['orig','sis','cuerpo','pos','tipo','dibujo','foto','llevar','autor','url'],fecha),nv=semanal(tv,['url','historia','sirve'],fecha);
    let exc=null;if(ex){const[ff,aut,gec]=(ex.foto||'').split('|').map(x=>x.trim());exc={nombre:ex.nombre,sis:ex.sis||'',cuerpo:ex.cuerpo||'',llevar:ex.llevar||'',autor:ex.autor||'',url:ex.url||'',texto:ex.texto,foto:ff&&aut&&imagenOk(ff)?{img:await copiaImagen('excursiones/'+ff),autor:aut,gec:/^gec$/i.test(gec||'')}:null};if(exc.foto&&!exc.foto.img)exc.foto=null}
    const RX=on('parte_sonda')?((json(tr)||{}).partes||[]).filter(r=>!r.roto&&(r.t?madrid(r.t):r.fecha)<=fecha).sort((a,b)=>b.n-a.n)[0]:null;
    // láminas: las demás imágenes de un comunicado reciente salen a página entera, una sola vez
    const vistas=new Set(indice().flatMap(x=>(x.comunicados||[]).flatMap(c=>(c.laminas||[]).map(l=>l.img))));
    let portada=null;for(const c of C){if(c.img)c.img=await copiaImagen(c.img);
      if(!esp&&!sem&&c.mas&&c.fecha&&dias(c.fecha,fecha)<=7){const L=[];for(const m of c.mas.slice(0,4)){const img=await copiaImagen(m),t=(cfg.laminas||{})[path.basename(m)]||{};if(img&&!vistas.has(img))L.push({img,titulo:t.titulo||'',pie:t.pie||''})}if(L.length){c.laminas=L;const t=(cfg.laminas||{})[path.basename(c.img)];if(t&&!portada)portada={img:c.img,pie:t.pie||''}}}
      delete c.mas}
    const conImg=AN.filter(a=>a.img),sel=[];for(let i=0;i<Math.min(4,conImg.length);i++)sel.push(conImg[(giro+i)%conImg.length]);
    for(const a of sel)a.img=await copiaImagen(a.img);
    const CG=!esp&&on('cargos')?cargos(tc):[];for(const c of CG)c.img=await copiaImagen(`miembros/${slug(c.nombre)}.jpg`);   // los mandos, y una persona por turno para «Conoce a tus mandos»
    const GE=CG.filter(c=>c.frase),con=GE.length?GE[(sem?Math.floor(giro/7):giro)%GE.length]:null;
    const q=(o,K)=>Object.fromEntries(K.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
    const e={id,tipo,fecha,anio:anios(P.inicio,fecha),numero:cfg.diaria_hasta&&fecha>cfg.diaria_hasta?Math.max(0,...indice().map(x=>x.numero||0))+1:P.inicio?dias(P.inicio,fecha)+1:null,giro,
      parte:q(p,['titular','entradilla','puntos','hacer','oportunidad','riesgo','edicion','numero','ctrl','publicar_t']),hora:hora(p.publicar_t),cerrada:hora(AHORA),diaParte:madrid(p.publicar_t),dibujo:DIBUJOS[giro%DIBUJOS.length][0],pie:DIBUJOS[giro%DIBUJOS.length][1],
      cierre:esp?[]:cierre(F,p),influencia:R,conflictos:conflictos(A,R),resultados:resultados(F,AHORA),obras:obras(F),
      ...(portada?{portada}:{}),comunicados:C,raxxla:RX?q(RX,['n','desde','hasta','senal','abiertas','cerradas','frase']):null,excursion:exc,
      nave:nv?{nombre:nombreNave[nv.nombre]||nv.nombre[0].toUpperCase()+nv.nombre.slice(1),historia:nv.historia||'',sirve:nv.sirve||''}:null,
      bitacora:on('bitacora')?bitacora(tb).filter(b=>b.fecha<=fecha).sort((a,b)=>a.fecha<b.fecha?1:-1).slice(0,3).map(b=>q(b,['fecha','titulo','quien','texto'])):[],anuncios:sel,...(CG.length?{cargos:CG.map(c=>q(c,['nombre','cargo','grupo','img',...(sem?['frase']:[])])),conoce:con}:{})};
    const pb=cfg.prueba;if(pb?.texto&&!esp&&fecha>=pb.desde&&fecha<=pb.hasta)e.prueba=pb.texto;
    const av=cfg.aviso;if(av?.titulo&&!esp&&fecha>=av.desde&&fecha<=av.hasta)e.aviso=q(av,['titulo','sub','texto']);
    try{if(!esp){const td=talDia(fecha,F);if(td)e.taldia=td;const bi=sem&&biografia(fecha);if(bi)e.biografia=bi}}catch(x){console.log('Sin las secciones del año:',x.message)}   // son un extra: nunca paran la edición
    if(tipo=='S'){
      const pil=partes.filter(x=>x.publicar_t>=AHORA-7*86400).flatMap(x=>x.puntos||[]).filter(x=>/piloto/i.test(x.titulo||'')&&/acciones|misiones/.test(x.texto||'')).pop();e.pilotos=pil?pil.texto:'';
      e.textos=await redactaSemana({cfg,raiz:RAIZ,mes:hoy.slice(0,7),S:sem,raxxla:e.raxxla,pilotos:e.pilotos,partes:partes.filter(x=>madrid(x.publicar_t)>=sem.desde&&madrid(x.publicar_t)<=sem.hasta).map(x=>({fecha:madrid(x.publicar_t),...q(x,['titular','entradilla'])}))});e.ia=e.textos?{}:null;
      for(const n of[...sem.galnet,...sem.novedades])delete n.texto;e.sem=sem;e.titular=e.textos?.portada?.titular||'';   // de Frontier se guarda el titular y el enlace, no el texto
      if(escribe(f,e))console.log('Edición semanal',id);continue}
    if(!esp)e.aldia=alDia(await datosDeEntonces(p.publicar_t),F,e.parte);
    if(e.aldia)console.log('Al cierre:',[e.aldia.entradilla,...e.aldia.puntos,...e.aldia.hacer].filter(Boolean).length,'líneas');
    const mio=q(p,['titular','entradilla','puntos','hacer','riesgo']);
    e.ia=await redacta({cfg,raiz:RAIZ,mes:hoy.slice(0,7),parte:mio,cierre:e.aldia?{avisos:e.cierre,...e.aldia}:e.cierre,raxxla:e.raxxla,dibujo:DIBUJOS[giro%DIBUJOS.length][2],semana:tipo=='B'&&dia==6?partes.filter(x=>x.publicar_t>AHORA-7*86400).map(x=>({fecha:madrid(x.publicar_t),...q(x,['titular','entradilla','puntos'])})):null});
    if(escribe(f,e))console.log('Edición',id,'· tipo',tipo,'· parte n.º',p.numero)}
  // índice de la hemeroteca
  const I=indice()
    .sort((a,b)=>a.fecha===b.fecha?(a.parte.publicar_t||0)-(b.parte.publicar_t||0):a.fecha<b.fecha?-1:1).map(e=>({id:e.id,tipo:e.tipo,fecha:e.fecha,numero:e.numero,titular:limpia(e.titular||(e.tipo=='S'?'La semana de Caballeros de Sion':e.parte.titular)).replace(/\[\[|\]\]/g,''),...(e.rotulo?{rotulo:e.rotulo}:{})}));
  if(escribe('ediciones/indice.json',I))console.log('Hemeroteca:',I.length,'ediciones');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
