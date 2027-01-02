// Datos de la edición semanal: siete días completos, de sábado a viernes, sacados del historial de cdsn-datos (solo lectura).
// Todas las cifras del periódico semanal salen de aquí. La IA (redactaSemana en redactor.mjs) solo escribe los textos.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import{execFileSync,spawnSync}from'node:child_process';
const REPO='https://github.com/ortemedder/cdsn-datos',YO='Caballeros de Sion',ALIADAS=['Beasts of Bestia'];
const P2=(o)=>Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(o*1000)).map(p=>[p.type,p.value]));
const dia=t=>{const p=P2(t);return`${p.year}-${p.month}-${p.day}`},horaN=t=>Number(P2(t).hour);
const mas=(f,n)=>new Date(Date.parse(f+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
const r1=x=>Math.round(x*10)/10,suma=L=>L.reduce((a,b)=>a+b,0),pob=s=>(s&&s.sis&&s.sis.pob)||0;
const limpia=s=>String(s||'').replace(/\*\*/g,'').replace(/[\p{Extended_Pictographic}\uFE0F\u200D▲▼➖]/gu,'').replace(/\s+/g,' ').trim();

export function clona(desde){const d=fs.mkdtempSync(path.join(os.tmpdir(),'datos-'));execFileSync('git',['clone','-q',`--shallow-since=${mas(desde,-2)}T00:00:00Z`,'--single-branch','--no-checkout',REPO,d],{stdio:['ignore','ignore','inherit']});return d}
function historial(dir,hasta){return execFileSync('git',['-C',dir,'log','--format=%H %ct','--','faccion.json'],{maxBuffer:1e8}).toString().trim().split('\n').map(l=>{const[h,t]=l.split(' ');return[h,Number(t)]}).filter(x=>x[1]<=hasta).sort((a,b)=>a[1]-b[1])}
function*versiones(dir,H){for(let i=0;i<H.length;i+=20){const r=spawnSync('git',['-C',dir,'cat-file','--batch'],{input:H.slice(i,i+20).map(h=>h+':faccion.json\n').join(''),maxBuffer:2e8});if(r.status)throw Error('git cat-file');
  let b=r.stdout,k=0;for(const h of H.slice(i,i+20)){const n=b.indexOf(10,k),len=Number(b.subarray(k,n).toString().split(' ')[2]);if(!len){k=n+1;continue}let o=null;try{o=JSON.parse(b.subarray(n+1,n+1+len))}catch{}k=n+len+2;if(o&&o.sistemas)yield[h,o]}}}

// noticias oficiales de Frontier: GalNet en español y novedades del juego. Si no responden, la página sale sin ellas.
async function frontier(ahora){const pide=async(l,n,c)=>{try{const r=await fetch(`https://cms.zaonce.net/${l}/jsonapi/node/${n}?sort=-published_at&page[limit]=${c}`,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(r.status);return(await r.json()).data.map(a=>a.attributes)}catch(e){console.log('Frontier no responde:',n,e.message);return[]}};
  const tx=h=>String(h||'').replace(/<(script|style|figure|drupal-media)[\s\S]*?<\/\1>/g,' ').replace(/<\/(p|h\d|li)>/g,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#0?39;|&rsquo;/g,"'").replace(/&quot;/g,'"').replace(/[ \t]+/g,' ').replace(/\s*\n\s*/g,'\n').trim();
  const sel=(L,d,m)=>L.map(a=>({t:Date.parse(a.published_at)/1000,titulo:tx(a.title),texto:tx(a.body&&a.body.value).slice(0,m),slug:a.field_slug||''})).filter(a=>a.t<=ahora&&a.t>ahora-d*86400).sort((a,b)=>b.t-a.t).map(a=>({fecha:dia(a.t),...a,t:undefined}));
  const[g,n]=await Promise.all([pide('es-ES','galnet_article',12),pide('es-ES','news_article',40)]);
  return{galnet:sel(g,31,3500).slice(0,6),novedades:sel(n.filter(a=>/elite dangerous|commanders|comandantes?\b/i.test(a.title+' '+(a.body&&a.body.value))&&!/planet (zoo|coaster)|jurassic|warhammer/i.test(a.title)),31,4000).slice(0,4)}}

// Powerplay va por ciclos: los puntos vuelven a empezar los jueves, tras la parada del juego. Entre las 9 y las 12 UTC del jueves un dato puede ser de cualquiera de los dos, así que no se usa.
const JUE=Date.UTC(2026,10,19,10)/1000,SEM=7*86400,cicloDe=t=>Math.floor((t-JUE)/SEM);
function ciclosPP(dir,H,ahora){const n=cicloDe(ahora),L=[];for(let i=n-5;i<=n;i++){const a=JUE+i*SEM,fin=Math.min(a+SEM-3600,ahora),h=H.filter(x=>x[1]>a+7200&&x[1]<=fin).pop();if(h)L.push([a,h[0],i==n])}
  const R=[],V=new Map(versiones(dir,L.map(x=>x[1])));for(const[a,h,curso]of L){const o=V.get(h);if(!o)continue;const C=Object.entries(o.sistemas).filter(([,s])=>s.ctrl),P=C.filter(([,s])=>s.t>=a+7200);
    const sis=P.filter(([,s])=>s.pp?.pot).map(([k,s])=>[k,s.pp.pot,s.pp.est,s.pp.ref||0,s.pp.soc||0]).filter(x=>x[3]||x[4]).sort((x,y)=>y[3]+y[4]-x[3]-x[4]);
    R.push({desde:dia(a),hasta:dia(a+SEM),curso,ref:suma(sis.map(x=>x[3])),soc:suma(sis.map(x=>x[4])),vistos:P.length,total:C.length,sis})}return R}

export async function semana({dir,sabado,ahora,partes,lee,on}){
  const D=Array.from({length:7},(_,i)=>mas(sabado,i-7)),N=[mas(sabado,-8),...D],propio=!dir;if(propio)dir=clona(mas(sabado,-46));   // seis semanas: la gráfica de Powerplay compara ciclos
  const H=historial(dir,ahora),fin=N.map(d=>H.filter(h=>dia(h[1])<=d).pop());if(fin.some((f,i)=>!f||dia(f[1])<mas(N[i],-1)))throw Error('al historial le faltan días de la semana');
  const horas=[];let u='';for(const h of H){const k=dia(h[1])+horaN(h[1]);if(dia(h[1])>=N[0]&&k!=u){horas.push(h);u=k}}
  const pideV=[...new Map([...fin,...horas,H.at(-1)].map(h=>[h[0],h])).values()].sort((a,b)=>a[1]-b[1]),quiero=new Set(fin.map(f=>f[0])),t=new Map(pideV),F0={},calor=Object.fromEntries(D.map(d=>[d,Array(24).fill(0)])),nuevos=Object.fromEntries(D.map(d=>[d,new Set()]));let ant=null,F;
  const gana={};let antP={};   // puntos de Powerplay sumados cada día, por sistema
  for(const[h,o]of versiones(dir,pideV.map(x=>x[0]))){if(quiero.has(h))F0[h]=o;F=o;let n=0;
    for(const[k,s]of Object.entries(o.sistemas)){const p=s.pp;if(!p?.pot||!s.t)continue;const x=antP[k],v=[p.ref||0,p.soc||0];if(x&&s.t>x[2]){const nuevo=cicloDe(s.t)>cicloDe(x[2]),d=dia(s.t),z=(gana[k]??={})[d]??=[0,0];for(const i of[0,1])z[i]+=nuevo&&v[i]<=x[i]?v[i]:Math.max(0,v[i]-x[i])}antP[k]=[...v,s.t]}
    for(const[k,s]of Object.entries(o.sistemas)){for(const[d,v]of Object.entries(s.trafico||{}))if(d>=N[0])n+=v||0;const d=s.t&&dia(s.t);if(nuevos[d])nuevos[d].add(k)}
    if(ant){const d=dia(ant[0]);if(calor[d])calor[d][horaN(ant[0])]+=Math.max(0,n-ant[1])}ant=[t.get(h),n]}
  let CI=[];try{CI=ciclosPP(dir,H,ahora)}catch(e){console.log('Powerplay: sin historial de ciclos:',e.message)}
  if(propio)fs.rmSync(dir,{recursive:true,force:true});
  const V=fin.map(f=>F0[f[0]]);if(V.some(v=>!v))throw Error('no se puede leer el historial');
  const a=V[0].sistemas,b=V[7].sistemas,K=Object.keys(b),S={desde:D[0],hasta:D[6],noches:N,dias:D};
  const inf=(i,k)=>V[i].sistemas[k]?.inf,ctrl=s=>!!(s&&s.ctrl),de=t=>Math.floor((ahora-t)/86400);
  S.ctrl=V.map(v=>Object.values(v.sistemas).filter(ctrl).length);S.nsis=V.map(v=>Object.values(v.sistemas).filter(s=>s.inf).length);S.pob=V.map(v=>suma(Object.values(v.sistemas).filter(ctrl).map(pob)));
  S.ganados=K.filter(k=>ctrl(b[k])&&!ctrl(a[k]));S.perdidos=Object.keys(a).filter(k=>ctrl(a[k])&&b[k]&&!ctrl(b[k]));S.llegadas=K.filter(k=>b[k].inf&&!(a[k]&&a[k].inf)).map(k=>[k,r1(b[k].inf)]);S.salidas=Object.keys(a).filter(k=>a[k].inf&&!(b[k]&&b[k].inf));
  // visitas
  const pd={},sv={};for(const k of K)for(const[d,n]of Object.entries(b[k].trafico||{})){if(d>=mas(D[0],-14)&&d<=D[6])pd[d]=(pd[d]||0)+n;if(d>=D[0]&&d<=D[6])sv[k]=(sv[k]||0)+n}
  S.dia=Array.from({length:21},(_,i)=>mas(D[0],i-14)).map(d=>[d,pd[d]||0]);S.vis=suma(Object.values(sv));S.visprev=suma(S.dia.slice(7,14).map(x=>x[1]));S.topvis=Object.entries(sv).sort((x,y)=>y[1]-x[1]).slice(0,10).map(([k,n])=>[k,n]);S.conv=Object.values(sv).filter(Boolean).length;S.sinv=K.filter(k=>b[k].inf&&!sv[k]).length;
  S.calor=D.map(d=>[d,calor[d]]);const hs=Array.from({length:24},(_,h)=>suma(D.map(d=>calor[d][h]))),tot=suma(hs)||1,fr=(x,y)=>Math.round(suma(hs.slice(x,y))/tot*100);S.franjas={'0-8':fr(0,8),'8-14':fr(8,14),'14-19':fr(14,19),'19-24':fr(19,24)};S.updia=D.map(d=>nuevos[d].size);
  // influencia
  const dl=K.filter(k=>a[k]?.inf&&b[k].inf).map(k=>[k,r1(b[k].inf-a[k].inf),r1(a[k].inf),r1(b[k].inf),ctrl(b[k])]).sort((x,y)=>x[1]-y[1]);S.baja=dl.filter(x=>x[1]<0).slice(0,8);S.sube=dl.filter(x=>x[1]>0).reverse().slice(0,8);S.mov=dl.filter(x=>Math.abs(x[1])>=1).length;
  S.cambios=K.filter(k=>N.every((_,i)=>inf(i,k)!=null)).map(k=>[k,D.map((_,i)=>r1(inf(i+1,k)-inf(i,k))),r1(inf(0,k)),r1(inf(7,k))]).sort((x,y)=>suma(y[1].map(Math.abs))-suma(x[1].map(Math.abs))).slice(0,16);
  // bastiones
  let niv=0;const B=[];for(const l of(await lee('imprescindibles.txt')).split('\n').map(x=>x.replace(/#.*/,'').trim()).filter(Boolean)){const m=l.match(/^\[nivel (\d)\]/i);if(m)niv=Number(m[1]);else if(b[l]&&niv)B.push([l,niv])}
  S.bas=B.map(([k,n])=>({s:k,n,ctrl:ctrl(b[k]),inf:V.map(v=>{const x=v.sistemas[k]?.inf;return x==null?null:r1(x)}),seg:b[k].segunda||'',segi:r1(b[k].segunda_inf||0),vis:sv[k]||0,t:b[k].t})).filter(x=>x.inf.every(v=>v!=null));
  // el frente de la semana: el sistema controlado que más cae (3 puntos o más); si no lo hay, el que más se mueve
  const arq={};for(const l of(await lee('arquitectos.txt')).split('\n')){const m=l.match(/^([^#=]+?)\s*=\s*(.*?)\s*$/);if(m)arq[m[1]]=m[2]}
  const nomA=v=>!v||/heredado/i.test(v)?'Heredado':/oculto/i.test(v)?'Oculto':v===v.toUpperCase()?v.toLowerCase().replace(/(^|[\s-])(\p{L})/gu,(m,x,y)=>x+y.toUpperCase()).replace(/Xplorer$/i,'Xplorer'):v;
  const fk=(S.baja.find(x=>x[4]&&x[1]<=-3)||[...S.baja,...S.sube].sort((x,y)=>Math.abs(y[1])-Math.abs(x[1]))[0]||[])[0];
  if(fk){const s=b[fk],t0=Date.parse(N[0])/1000-86400,riv=(s.todas||[]).filter(x=>x.n!=YO).sort((x,y)=>y.inf-x.inf)[0]?.n,hr=JSON.parse(await lee('historial.json')||'{}').rivales?.[fk]||{},cor=L=>{L=(L||[]).filter(x=>x[0]<=ahora);const i=L.findIndex(x=>x[0]>=t0);return i<0?L.slice(-1):L.slice(Math.max(0,i-1))};
    S.foco={s:fk,rival:riv||'',arq:nomA(arq[fk]),cdsn:cor(F.sistemas[fk].hinf),riv:cor(hr[riv]),vis:[N[0],...D].map(d=>[d,(b[fk].trafico||{})[d]||0]),todas:(s.todas||[]).map(x=>[x.n,r1((a[fk]?.todas||[]).find(y=>y.n==x.n)?.inf??0),r1(x.inf)]),obras:0};}
  // conflictos: los abiertos ahora y los terminados en la semana
  const TI={war:'Guerra',civilwar:'Guerra civil',election:'Elecciones'},RE={ganado:'Ganado',perdido:'Perdido',empate:'Empate'},CO={salto:', deducido',marcador:', sin confirmar'},ti=c=>TI[String(c.tipo).replace(/\W/g,'')]||'Conflicto',t0=Date.parse(D[0])/1000-7200;
  S.conflictos=[];for(const[k,s]of Object.entries(F.sistemas))for(const c of s.conflictos||[])if(!c.terminado&&(c.estado=='active'||c.estado=='pending'))S.conflictos.push([k,c.contra,ti(c),c.estado=='active'?`${c.ganados}-${c.perdidos}`:'',(c.estado=='active'?(c.dia?`Día ${c.dia}${c.dia_exacto?'':', aproximado'}`:'En curso'):'Pendiente')+(de(s.t)>=3?`, dato de hace ${de(s.t)} días`:'')]);
  S.terminados=(F.conflictos_hist||[]).filter(c=>c.fin>=t0&&c.fin<=ahora).sort((x,y)=>y.fin-x.fin).map(c=>[c.sys,c.contra,ti(c),`${c.g}-${c.p}`,(RE[c.res]||'Resultado desconocido')+(RE[c.res]?CO[c.como]||'':'')+`, ${Number(dia(c.fin).slice(8))}/${Number(dia(c.fin).slice(5,7))}`]);
  // rivales
  const tod=s=>Object.fromEntries((s?.todas||[]).filter(x=>x.inf!=null).map(x=>[x.n,x.inf])),RV=[];for(const k of K){const x=tod(a[k]),y=tod(b[k]);for(const n in y)if(n!=YO&&n in x)RV.push([n,k,r1(y[n]-x[n]),r1(y[n]),ALIADAS.includes(n)])}S.rivales=RV.sort((x,y)=>y[2]-x[2]).filter(x=>x[2]>0).slice(0,10);
  S.justos=K.filter(k=>ctrl(b[k])&&b[k].inf&&b[k].segunda_inf&&de(b[k].t)<=14).map(k=>[k,r1(b[k].inf-b[k].segunda_inf),b[k].segunda]).filter(x=>x[1]>=0).sort((x,y)=>x[1]-y[1]).slice(0,7);
  S.cerca=K.filter(k=>!ctrl(b[k])&&b[k].inf&&de(b[k].t)<=14).map(k=>[k,r1(Math.max(...Object.values(tod(b[k])),0)-b[k].inf),b[k].ctrl_n||'']).filter(x=>x[1]>0&&x[1]<16).sort((x,y)=>x[1]-y[1]).slice(0,5);
  // población, obras y arquitectos
  S.pobsube=K.filter(k=>pob(a[k])&&pob(b[k])>pob(a[k])).map(k=>[k,pob(a[k]),pob(b[k]),ctrl(b[k]),nomA(arq[k])]).sort((x,y)=>(y[2]-y[1])-(x[2]-x[1])).slice(0,8);S.pobtop=K.filter(k=>ctrl(b[k])).map(k=>[k,pob(b[k])]).sort((x,y)=>y[1]-x[1]).slice(0,5);
  if(S.pobsube[0]){const k=(S.pobsube.find(x=>x[3])||S.pobsube[0])[0];S.crece={s:k,v:V.map(v=>pob(v.sistemas[k]))}}
  const NO=new Map();for(const v of V)for(const n of v.noticias||[])NO.set(n[0]+n[1],n);const nov=[...NO.values()].filter(n=>dia(n[0])>=D[0]&&dia(n[0])<=D[6]).sort((x,y)=>x[0]-y[0]);
  const OB={};for(const n of nov)if(n[2]=='obras'){const m=[...n[1].matchAll(/\*\*(.*?)\*\*/g)].map(x=>x[1]);if(m[1]){const o=OB[m[0]]||(OB[m[0]]=[new Set(),new Set(),[]]);const ac=!/nueva obra/.test(n[1]);if(!o[ac?1:0].has(m[1])&&ac)o[2].push(limpia(n[1]));o[ac?1:0].add(m[1])}}
  S.obras=Object.entries(OB).map(([k,o])=>[k,nomA(arq[k]),o[0].size,o[1].size]).sort((x,y)=>y[2]-x[2]||y[3]-x[3]);S.acabadas=Object.values(OB).flatMap(o=>o[2]).slice(0,14);if(S.foco)S.foco.obras=OB[S.foco.s]?OB[S.foco.s][0].size:0;
  S.seguridad=nov.filter(n=>n[2]=='poblacion'&&/seguridad/.test(n[1])).map(n=>limpia(n[1])).slice(-4);
  const AR={},cu={h:0,o:0,c:0};for(const[k,v]of Object.entries(arq)){if(!b[k])continue;const n=nomA(v);if(n=='Heredado')cu.h++;else if(n=='Oculto')cu.o++;else{cu.c++;AR[n]=(AR[n]||0)+1}}S.arq=Object.entries(AR).sort((x,y)=>y[1]-x[1]||x[0].localeCompare(y[0])).slice(0,7);S.arqn=cu;
  // powerplay
  const PP={};for(const k of K)if(ctrl(b[k])){const p=b[k].pp?.pot||'Sin potencia';PP[p]=(PP[p]||0)+1}S.pp=Object.entries(PP).sort((x,y)=>y[1]-x[1]);const ES={Exploited:'Explotado',Fortified:'Fortificado',Stronghold:'Bastión'};
  const cer=CI.filter(c=>!c.curso).at(-1);S.ppd=cer?[cer.desde,cer.hasta]:null;   // el último ciclo terminado: el que está en curso lleva solo un par de días
  S.pps=(cer?cer.sis:[]).slice(0,5).map(x=>[x[0],x[1],ES[x[2]]||'',x[3],x[4]]);S.ppci=CI.map(c=>({desde:c.desde,hasta:c.hasta,curso:c.curso,ref:c.ref,soc:c.soc,vistos:c.vistos,total:c.total,primero:c.sis[0]?[c.sis[0][0],c.sis[0][3],c.sis[0][4]]:null}));
  const gt=Object.entries(gana).filter(([k])=>ctrl(b[k])).map(([k,g])=>[k,D.map(d=>[d,...(g[d]||[0,0])])]).map(x=>[...x,suma(x[1].map(y=>y[1]+y[2]))]).sort((x,y)=>y[2]-x[2])[0];
  S.ppf=gt&&gt[2]>0?{s:gt[0],pot:b[gt[0]].pp.pot,dias:gt[1]}:null;
  S.ppc=K.filter(k=>ctrl(b[k])&&a[k]?.pp?.est&&b[k].pp?.est&&a[k].pp.est!=b[k].pp.est).map(k=>[k,b[k].pp.pot,ES[a[k].pp.est]||a[k].pp.est,ES[b[k].pp.est]||b[k].pp.est]);
  S.exp=['pendientes','activos'].map(q=>K.filter(k=>(b[k][q]||[]).includes('Expansion')).length);
  S.porv=(F.por_visitar||[]).slice(0,10).map(p=>[p[0],nomA(arq[p[0]]||p[3]),Math.floor(p[2]/24)]).sort((a,b)=>b[2]-a[2]);
  // códice y nombres de Raxxla (dato público del escucha; no es el archivo de la red)
  const C=(JSON.parse(await lee('codice.json')||'{}').hallazgos||[]).filter(x=>dia(x.t)>=D[0]&&dia(x.t)<=D[6]),cta=(f,n,L=C)=>Object.entries(L.reduce((o,x)=>{const k=f(x);if(k)o[k]=(o[k]||0)+1;return o},{})).sort((x,y)=>y[1]-x[1]).slice(0,n),GE={Bacterial:'Bacterium','Standard Giant With Ammonia Life':'Gigante con vida de amoniaco',Tussocks:'Tussock',Fungoids:'Fungoida',Cactoid:'Cactoida',Fonticulus:'Fonticulua'};
  S.cod={n:C.length,bio:C.filter(x=>x.cat=='Biology').length,cuerpos:C.filter(x=>x.cat=='StellarBodies').length,clases:cta(x=>{const k=x.n.replace(/ \d.*/,'');return GE[k]||k},7),sis:cta(x=>x.sys,4),casa:cta(x=>x.junto,4,C.filter(x=>x.ly===0))};
  S.rx=D.map(d=>[d,F.raxxla?.dias?.[d]||0]);S.rxl=(F.raxxla?.lista||[]).filter(x=>dia(x.t)>=D[0]&&x.nombre.length>7).slice(0,12).map(x=>[x.nombre.replace(/ [A-Z0-9]{3}-[A-Z0-9]{3}$/,''),x.tipo=='estacion'?'estación':x.tipo,x.sys]);
  S.mapa=K.filter(k=>b[k].inf&&b[k].pos).map(k=>[k,Math.round(b[k].pos[0]),Math.round(b[k].pos[2]),ctrl(b[k])?1:0,a[k]?.inf?r1(b[k].inf-a[k].inf):null]);
  S.sitrep=partes.filter(p=>dia(p.publicar_t)>=D[0]&&dia(p.publicar_t)<=D[6]).map(p=>[dia(p.publicar_t),p.numero,p.titular,p.edicion]);
  S.sucesos=nov.filter(n=>n[2]=='conflictos'||/nuevo sistema|perdido el control|ya controla/i.test(n[1])).map(n=>[dia(n[0]),limpia(n[1])]);
  Object.assign(S,await frontier(ahora));return S}
