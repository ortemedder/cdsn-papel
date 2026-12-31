// El año entero, sacado de EDDN: «Tal día como hoy» (diaria y semanal) y la biografía de un sistema (semanal).
// Lee anual/AAAA.json, que se hace una sola vez a partir del historial original:
//   node tools/anual.mjs CARPETA 2026     CARPETA: con historial-eddn-2026.json y los cdsn-AAAA-MM-DD.json
// Solo hay dato los días en que algún piloto pasó por el sistema: los textos nunca dicen que un primer dato sea una llegada.
import fs from 'node:fs';import path from 'node:path';import{fileURLToPath}from'node:url';
const YO='Caballeros de Sion',RAIZ=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const r1=x=>Math.round(x*10)/10,r2=x=>Math.round(x*100)/100,dias=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
const TIPO={war:'guerra',civilwar:'guerra civil',election:'elecciones'},tipo=t=>TIPO[String(t||'').toLowerCase().replace(/\W/g,'')]||'conflicto';

// ---- del historial original a un archivo pequeño ----
export function resume(historial,porDia,anio){   // porDia: {fecha: {visitas}}
  const S={},act={},de=f=>f.startsWith(anio+'-');
  for(const[k,s]of Object.entries(historial.sistemas||{})){const serie=(s.serie||[]).filter(x=>de(x[0])&&x[1]!=null).map(x=>[x[0].slice(5,10),r2(x[1]),x[2]?1:0]).sort((a,b)=>a[0]<b[0]?-1:1);if(serie.length)S[k]={serie,riv:{},conf:[]}}
  for(const f of Object.keys(porDia).filter(de).sort())for(const v of[...(porDia[f].visitas||[])].sort((a,b)=>String(a.hasta||a.desde)<String(b.hasta||b.desde)?-1:1)){const o=S[v.sys],d=f.slice(5);if(!o)continue;
    for(const x of v.facciones||[])if(x.n!=YO&&x.inf!=null){const L=o.riv[x.n]||(o.riv[x.n]=[]);if(L.at(-1)?.[0]==d)L.pop();L.push([d,r2(x.inf)])}
    for(const c of v.conflictos||[]){const yo=[c.f1,c.f2].find(x=>x?.Name==YO),ot=[c.f1,c.f2].find(x=>x&&x.Name!=YO);if(!yo||!ot||c.estado!='active')continue;   // ni pendientes ni ya terminados
      const k=v.sys+'|'+ot.Name;(act[k]||(act[k]=[])).push([d,tipo(c.tipo),yo.WonDays||0,ot.WonDays||0])}}
  // los conflictos y su final son los del historial; las fechas, las de los días en que se vio en marcha
  let fin='';for(const c of historial.conflictos||[]){const o=S[c.sys],a=(c.visto_desde||'').slice(0,10),b=(c.visto_hasta||'').slice(0,10);if(b>fin)fin=b;if(!o||!de(b))continue;
    const L=(act[c.sys+'|'+c.contra]||[]).filter(x=>x[0]>=(a<anio?'':a.slice(5))&&x[0]<=b.slice(5));if(L.length)o.conf.push([tipo(c.tipo),c.contra,L[0][0],L.at(-1)[0],c.g||0,c.p||0,/^(ganado|perdido|empate)$/.test(c.res)?c.res:''])}
  for(const[k,L]of Object.entries(act)){const[s,r]=k.split('|');for(const[d,ti,g,p]of L.filter(x=>`${anio}-${x[0]}`>fin)){const u=S[s].conf.filter(x=>x[1]==r).at(-1);   // los días añadidos después
    if(u&&!u[6]&&dias(`${anio}-${u[3]}`,`${anio}-${d}`)<=5){u[3]=d;u[4]=g;u[5]=p}else S[s].conf.push([ti,r,d,d,g,p,''])}}
  for(const o of Object.values(S))o.conf.sort((a,b)=>a[2]<b[2]?-1:1);
  for(const o of Object.values(S))o.riv=Object.fromEntries(Object.entries(o.riv).sort((a,b)=>Math.max(...b[1].map(x=>x[1]))-Math.max(...a[1].map(x=>x[1]))).slice(0,2));   // las dos que más altas han llegado
  return{anio:Number(anio),fuente:'EDDN',sistemas:S}}
export const leeAnual=anio=>{const f=path.join(RAIZ,`anual/${anio}.json`);return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):null};
const antes=f=>`${Number(f.slice(0,4))-1}${f.slice(4)}`;

// ---- tal día como hoy ----
export function talDia(fecha,F,A=leeAnual(Number(fecha.slice(0,4))-1)){
  if(!A)return null;const d=fecha.slice(5),C=[],L=[],K=[];let n=0;
  for(const[s,o]of Object.entries(A.sistemas)){const i=o.serie.findIndex(x=>x[0]==d);if(i<0)continue;n++;const[,inf,ct]=o.serie[i],h=F.sistemas?.[s];
    const a=o.serie[i-1],z=o.serie[i+1];if(a&&a[2]!=ct&&z&&z[2]==ct&&dias(`${A.anio}-${a[0]}`,`${A.anio}-${d}`)<=3)K.push([s,ct]);   // cambio de control visto ese día y confirmado con el dato siguiente
    for(const c of o.conf)if(c[2]<=d&&c[3]>=d)C.push([s,c[0],c[1]]);
    if(h?.inf!=null)L.push([s,r1(inf),r1(h.inf)])}
  if(!n)return null;L.sort((a,b)=>Math.abs(b[2]-b[1])-Math.abs(a[2]-a[1]));L.length=Math.min(L.length,12);const giro=dias('2027-01-01',fecha)*5;   // de los 12 que más han cambiado salen 5 por turno, para no repetir
  return{fecha:antes(fecha),n,control:K.slice(0,2),conflictos:C.slice(0,2),lista:L.length>5?[0,1,2,3,4].map(i=>L[(giro+i)%L.length]):L}}

// ---- la biografía de un sistema: uno distinto cada sábado, empezando por los de más historia ----
export function turnos(A){return Object.entries(A.sistemas).filter(([,o])=>o.serie.length>=60&&dias(`${A.anio}-${o.serie[0][0]}`,`${A.anio}-${o.serie.at(-1)[0]}`)>=240).map(([s,o])=>{const v=o.serie.map(x=>x[1]);
  return[s,Math.max(...v)-Math.min(...v)+4*Math.min(10,o.conf.length)+30*o.serie.filter(x=>x[2]).length/o.serie.length]}).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).map(x=>x[0])}
export function biografia(sabado,A=leeAnual(2026),desde='2027-01-02'){
  if(!A)return null;const T=turnos(A),n=Math.round(dias(desde,sabado)/7);if(!T.length||n<0||n>=T.length)return null;const s=T[n],o=A.sistemas[s],v=o.serie,ext=f=>v.reduce((a,b)=>f(b[1],a[1])?b:a);
  const ctrl=[];let ya=v[0][2];for(let i=1;i<v.length-1;i++)if(v[i][2]!=ya&&v[i+1][2]==v[i][2])ctrl.push([v[i][0],ya=v[i][2]]);   // un cambio cuenta si lo confirma el dato siguiente
  const mes=[...Array(12)].map((_,m)=>{const L=v.filter(x=>Number(x[0].slice(0,2))==m+1).map(x=>x[1]);return L.length?[m+1,L.length,r1(Math.min(...L)),r1(Math.max(...L)),r1(L.at(-1))]:[m+1,0]});
  const rv=Object.entries(o.riv)[0];return{s,anio:A.anio,serie:v,rival:rv?rv[0]:'',riv:rv?rv[1]:[],max:ext((a,b)=>a>b),min:ext((a,b)=>a<b),ctrl,mes,conf:o.conf}}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const[dir,anio='2026']=process.argv.slice(2),J=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')),P={};
  for(const f of fs.readdirSync(dir)){const m=f.match(/^cdsn-(\d{4}-\d\d-\d\d)\.json$/);if(m)P[m[1]]=J(f)}
  const o=resume(J(`historial-eddn-${anio}.json`),P,anio);fs.mkdirSync(path.join(RAIZ,'anual'),{recursive:true});const t=JSON.stringify(o);fs.writeFileSync(path.join(RAIZ,`anual/${anio}.json`),t);
  console.log(Object.keys(P).length,'días,',Object.keys(o.sistemas).length,'sistemas,',(t.length/1024|0)+' KB. Turno de biografías:',turnos(o).slice(0,10).join(', '))}
