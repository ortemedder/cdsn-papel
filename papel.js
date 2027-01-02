// La Crónica de Sion en papel: monta cada edición (ediciones/AAAA-MM-DD.json) en hojas A4 y en una columna para leer en el móvil.
'use strict';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// ---- guiones: separación silábica del español, solo en palabras en minúscula ----
const VOC='aeiouáéíóúü',esV=c=>VOC.includes(c),GRUPO=/^(?:[bcfgkp][lr]|[dt]r|ch|ll|rr)$/;
function silabas(w){if(w.length<6)return w;let o='',i=0;const n=w.length,corte=[];
  while(i<n){while(i<n&&esV(w[i]))i++;let j=i;while(j<n&&!esV(w[j]))j++;if(j>=n)break;const k=j-i;if(i>0&&k>0)corte.push(k==1?i:GRUPO.test(w.slice(j-2,j))?j-2:j-1);i=j}
  let a=0;for(const c of corte)if(c>=2&&n-c>=3&&c>a){o+=w.slice(a,c)+'\u00ad';a=c}return o+w.slice(a)}
const guiones=t=>t.replace(/(?<![\p{L}\p{N}_/.@-])[a-záéíóúüñ]{6,}(?![\p{L}\p{N}_/@-])/gu,silabas);
function T(s,g=true){let t=esc(s).replace(/\[\[(.+?)\]\]/g,'$1').replace(/\[([^\]]+)\]\(#[\w-]+\)/g,'$1').replace(/(\d) %/g,'$1\u00a0%').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/[\p{Extended_Pictographic}\uFE0F]/gu,'').trim();
  if(g)t=guiones(t);return t.replace(/[A-Z]{2}-[A-Z] [a-z]\d+(?:-\d+)?/g,m=>'<nobr>'+m.replace(' ','</nobr> <nobr>')+'</nobr>').replace(/(?<![\d>-])\d{1,2}-\d{1,2}(?![\d-])/g,'<nobr>$&</nobr>')}
const mayus=s=>{s=String(s||'').trim();return s.replace(/^(\[\[)?(\p{L})/u,(m,a,b)=>(a||'')+b.toUpperCase())},punto=s=>/[.!?…»]$/.test(s)?s:s+'.';
const parrafos=a=>(Array.isArray(a)?a:String(a||'').split('\n')).map(l=>l.trim()).filter(Boolean).map(l=>l.length<70&&l===l.toUpperCase()&&/[A-ZÁÉÍÓÚ]{3}/.test(l)?`<h4>${T(l)}</h4>`:`<p>${T(l)}</p>`).join('');
const plano=s=>String(s||'').replace(/\[\[|\]\]|\*\*/g,'');
const romano=n=>{let o='';for(const[v,r]of[[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']])while(n>=v){o+=r;n-=v}return o};
const DIA=f=>{const d=new Date(f+'T12:00:00Z'),t=d.toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});return mayus(t)+' de '+(d.getUTCFullYear()+1286)};
const CORTA=f=>new Date(f+'T12:00:00Z').toLocaleDateString('es-ES',{day:'numeric',month:'short',timeZone:'UTC'}).replace('.','');
const horaH=e=>e.cerrada?` <small class="hc">${esc(e.cerrada)} h</small>`:'';   // hora a la que se cerró la edición
const LARGA=f=>new Date(f+'T12:00:00Z').toLocaleDateString('es-ES',{day:'numeric',month:'long',timeZone:'UTC'});
const img=(u,c='g',st='')=>u?`<img class="${c}" src="${esc(u)}" alt=""${st?` style="${st}"`:''}>`:'';
const foto=(u,c='g',min=28,x='')=>`<div class="foto ${x}" style="--min:${min}mm">${img(u,c)}</div>`;
const LEGAL='Periódico de aficionados, no oficial y sin ánimo de lucro. Creado con material e imágenes de <i>Elite Dangerous</i>, con permiso de Frontier Developments plc, que no lo respalda. Datos: EDDN y EDSM. Dibujos hechos con Gemini.';
const credIA=e=>e.ia?' Titulares y pies redactados con Claude (IA de Anthropic).':'';
const CRED=e=>LEGAL+credIA(e)+' Excursiones: catálogo GEC de EDAstro, CC BY-NC-SA 3.0, con su autor al pie. Edita: Cmdr Ortem Ed Der.';

// ---- lo que ha cambiado desde que se escribió el parte: va delante del texto, para que el corte de portada no lo esconda ----
const acP=t=>t?`<p class="ac"><b>Al cierre.</b> ${T(t)}</p>`:'',cu=x=>(x.ac||'')+parrafos(x.x);

const prueba=e=>e.prueba?`<div class="prueba"><b>Edición de prueba</b> ${esc(e.prueba)}</div>`:'';
// ---- piezas comunes: salen de la edición y las usan las hojas y la lectura ----
function piezas(e){
  const p=e.parte,ia=e.ia||{},al=e.aldia||{},z={e,p,ac:acP(al.entradilla)};
  z.titular=ia.titular||p.titular;z.puntos=(p.puntos||[]).map((x,i)=>({t:mayus((ia.puntos||[])[i]||x.titulo||''),x:x.texto||'',ac:acP(al.puntos&&al.puntos[i])}));
  const fr=String(p.entradilla||'').match(/^(.{40,190}?[^\d][.;:])\s+(?=[\p{Lu}«])/u);
  z.dk=ia.entradilla||(fr?fr[1].replace(/[.;:]$/,''):'');z.entr=ia.entradilla||!fr?p.entradilla||'':String(p.entradilla).slice(fr[0].length);
  z.pie=ia.pie||e.pie||'';z.hacer=(p.hacer||[]).map((h,i)=>{const[a,b,...c]=h.split(' · ').map(s=>s.trim());return{s:a,q:b?mayus(b):'',m:c.map(mayus).join('. '),ac:al.hacer&&al.hacer[i]||''}});
  z.com=(e.comunicados||[]).slice().sort((a,b)=>(b.fijo?1:0)-(a.fijo?1:0));   // el fijo primero; de los demás, los últimos del archivo son los nuevos
  const fi=z.com.filter(c=>c.fijo),no=z.com.filter(c=>!c.fijo).reverse();z.com=[...fi,...no];
  const R=e.raxxla;z.rx=R&&R.senal?R:null;const s1=R&&String(R.senal||'').match(/^(.{12,58}?)\.\s/);z.rxT=ia.raxxla||(s1?s1[1]:R?`Parte n.º ${R.n} de la sonda`:'');
  z.fotoB=e.excursion&&e.excursion.foto?{u:e.excursion.foto.img,t:`<b>La excursión de la semana.</b> ${T(e.excursion.nombre,false)}, en ${T(e.excursion.sis,false)}.`,c:`Foto: ${esc(e.excursion.foto.autor)}${e.excursion.foto.gec?' / GEC de EDAstro, CC BY-NC-SA 3.0':''}.`,s:'ocio'}
    :e.giro%2||!z.rx?{u:'img/color-arranque.jpg',t:'<b>Tierra firme.</b> Un piloto, al pie de su nave.',c:'Captura de Ortem Ed Der.'}:{u:'img/color-sonda.jpg',t:'<b>A la escucha de Raxxla.</b> La sala de control, el día del lanzamiento de la sonda.',c:'Dibujo de La Crónica.',s:'ocio'};
  return z}
const hacerL=(z,n,mot)=>`<ol class="hacer">${z.hacer.slice(0,n).map(h=>`<li><b>${T(h.s,false)}.</b> ${h.q?T(punto(h.q)):''}${mot&&h.m?` <i>${T(punto(h.m))}</i>`:''}${h.ac?` <span class="ac"><b>Al cierre:</b> ${T(h.ac)}</span>`:''}</li>`).join('')}</ol>`;
const cierreH=e=>(e.cierre||[]).map(c=>{   // si «Al cierre» trae un marcador más nuevo del mismo sistema, manda ese
  const s=(c.titulo.match(/^Nuevo marcador en (.+)$/)||[])[1];if(!s||!e.aldia)return c;
  const k=`[[${s}]], `,t=[e.aldia.entradilla,...e.aldia.puntos,...e.aldia.hacer].filter(Boolean).find(x=>x.includes(k));if(!t)return c;
  const x=t.slice(t.indexOf(k)+k.length).split(/(?<=\(\d\d:\d\d\))\./)[0];return/\d-\d/.test(x)?{...c,texto:x+'.'}:c});
function bolsa(o,n){if(!o||!(o.suben.length+o.bajan.length))return'';const f=(t,L)=>L.length?`<tr><th colspan="2">${t}</th></tr>`+L.slice(0,n).map(([a,b])=>`<tr><td>${T(a,false)}</td><td>${esc(b)}</td></tr>`).join(''):'';return`<table class="bolsa">${f('Suben',o.suben)}${f('Bajan',o.bajan)}</table>`}
const tabla=(cab,F)=>`<table class="tb">${cab.length?`<tr>${cab.map(c=>`<th>${c}</th>`).join('')}</tr>`:''}${F.map(f=>`<tr>${f.map(c=>`<td>${T(c,false)}</td>`).join('')}</tr>`).join('')}</table>`;
const conflT=(e,n)=>e.conflictos&&e.conflictos.length?tabla(['Sistema','Estado'],e.conflictos.slice(0,n)):'';
const resT=(e,n)=>e.resultados&&e.resultados.length?tabla(['Fecha','Sistema','Rival','Días','Resultado'],e.resultados.slice(0,n).map(r=>[CORTA(r[0]),...r.slice(1)])):'';
const rxH=R=>parrafos(R.senal)+(R.abiertas&&R.abiertas.length?`<h4>Pistas abiertas</h4><ul class="ls">${R.abiertas.map(x=>`<li>${T(x)}</li>`).join('')}</ul>`:'')+(R.cerradas&&R.cerradas.length?`<h4>Pistas cerradas</h4><ul class="ls">${R.cerradas.map(x=>`<li>${T(x)}</li>`).join('')}</ul>`:'')+(R.frase?`<p class="fr2">«${T(R.frase)}»</p>`:'');
const rxP=R=>`Parte n.º ${esc(R.n)} de la sonda${R.desde&&R.hasta?`, del ${LARGA(R.desde)} al ${LARGA(R.hasta)}`:''}.`;
const ficha=x=>`<h4>Ficha</h4><p>Sistema ${T(x.sis,false)}${x.cuerpo?`, cuerpo ${esc(x.cuerpo)}`:''}. ${x.llevar?'Llevar: '+T(punto(x.llevar)):''} Enviado al catálogo por ${T(x.autor,false)} (${esc(x.url.replace(/^https?:\/\//,''))}). Texto resumido, CC BY-NC-SA 3.0.${x.foto?'':' ¿Has estado allí? Manda tu captura al Almirantazgo.'}</p>`;
const fotoEx=x=>x.foto?`Foto: ${esc(x.foto.autor)}${x.foto.gec?' / GEC de EDAstro, CC BY-NC-SA 3.0':''}.`:'';
const bitH=e=>(e.bitacora||[]).map(b=>`<p class="bi"><b>${T(b.titulo,false)} (${LARGA(b.fecha)}).</b> ${T((b.texto||[]).join(' '))}${b.quien?` <i>${T(b.quien,false)}</i>`:''}</p>`).join('');
const obrasH=e=>(e.obras||[]).map(([s,L])=>`<p class="bi"><b>${T(s,false)}:</b> ${T(L.slice(0,4).join(', '),false)}${L.length>4?` y ${L.length-4} más`:''}.</p>`).join('');
const firma='<div class="firma"><div><img src="img/firma.png" alt="Ortem Ed Der"><img src="img/pie-firma.png" alt="Almirante, Caballeros de Sion"></div><img src="img/sello-tinta.png" alt=""></div>';
const firmaSi=c=>/almirante/i.test(c.titulo)?firma:'';
const primera=t=>{t=(t||[]).join(' ');if(t.length<=108)return t;const c=t.slice(0,112),i=Math.max(...['. ','? ','! '].map(x=>c.lastIndexOf(x)));return i>50?c.slice(0,i+1):t.slice(0,104).replace(/\s+\S*$/,'')+'…'};
const anun=(a,todo)=>a?`<div class="ad"><small>PUBLICIDAD</small>${foto(a.img,'g',0,'cont')}<div><b>${T(a.titulo,false)}</b><i>${T(a.sub)}</i>${todo?parrafos(a.texto):`<p>${T(primera(a.texto))}</p>`}</div></div>`:'';
const corto=t=>{t=String(t||'');if(plano(t).length>60&&t.indexOf(': ')>12)t=t.slice(0,t.indexOf(': '));return plano(t).length>64?plano(t).slice(0,60).replace(/\s+\S*$/,'')+'…':t};
const tamT=t=>{const n=plano(t).length;return n>150?'xl':n>105?'lg':''};
const h1=(t,c='')=>`<h1 class="${c} ${tamT(t)}">${T(t,false)}</h1>`;

function sopa(e){   // sopa de letras con sistemas del parte: siempre igual para la misma edición
  let s=0;for(const c of e.id)s=Math.imul(s^c.charCodeAt(0),16777619)>>>0;const r=()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},al=n=>Math.floor(r()*n);
  const limpio=x=>x.normalize('NFD').replace(/[^A-Za-z]/g,'').toUpperCase(),V=new Set(['RAXXLA','BENAPUS']);
  for(const m of JSON.stringify([e.parte,e.influencia]).matchAll(/\[\[([A-Z][a-z]{3,10})\]\]|"([A-Z][a-z]{3,10})"/g)){const w=limpio(m[1]||m[2]);if(w.length>3&&w.length<12&&V.size<8)V.add(w)}for(const w of['CATUN','PHILLIPS','SIDEWINDER','ANACONDA','ELITE','COBRA'])if(V.size<8)V.add(w);
  const W=[...V],N=12,G=Array.from({length:N},()=>Array(N).fill('')),puestas=[];
  for(const w of[...W].sort((a,b)=>b.length-a.length))for(let i=0;i<500;i++){const[dx,dy]=[[1,0],[0,1],[1,1],[-1,0],[1,-1]][al(5)],x=al(N),y=al(N),fx=x+dx*(w.length-1),fy=y+dy*(w.length-1);if(fx<0||fx>=N||fy<0||fy>=N||[...w].some((c,k)=>G[y+dy*k][x+dx*k]&&G[y+dy*k][x+dx*k]!==c))continue;[...w].forEach((c,k)=>G[y+dy*k][x+dx*k]=c);puestas.push(w);break}
  const n=puestas.sort().map(w=>w[0]+w.slice(1).toLowerCase());
  return{h:`<table class="sopa" aria-label="Sopa de letras">${G.map(f=>`<tr>${f.map(c=>`<td>${c||'AEIOULNRSTDMGBC'[al(15)]}</td>`).join('')}</tr>`).join('')}</table>`,n:n.slice(0,-1).join(', ')+' y '+n.at(-1)}}

// ---- detalles de periódico: código QR que abre la edición, el tiempo, sumario y mancheta ----
const WEB='https://ortemedder.github.io/cdsn-papel/';
const PDFS='https://mega.nz/folder/BO9kVLwZ#ahae4t_EZxDf5sBBwjwegQ';   // hemeroteca en PDF: carpeta de MEGA de solo lectura; lo que va tras # es la clave del enlace
function codigo(e,t='Esta edición, en tu móvil',u=WEB+'#'+e.id){const q=qrcode(0,'M');q.addData(u);q.make();const n=q.getModuleCount();let d='';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x)){let k=1;while(x+k<n&&q.isDark(y,x+k))k++;d+=`M${x} ${y}h${k}v1h-${k}z`;x+=k-1}
  return`<div class="qr"><svg viewBox="-3 -3 ${n+6} ${n+6}" shape-rendering="crispEdges" role="img" aria-label="Código QR: ${esc(t)}"><path d="${d}"/></svg><span>${t}</span></div>`}
// aviso propio del periódico (config.json, «aviso»): en las hojas ocupa el sitio de un anuncio, con un QR a la hemeroteca en PDF
const avisoH=(e,c='ad')=>`<div class="${c} avi">${codigo(e,'Ábrela en el móvil',PDFS)}<div><b>${T(e.aviso.titulo,false)}</b><i>${T(e.aviso.sub,false)}</i>${parrafos(e.aviso.texto)}</div></div>`;
const pdfsL=()=>`<section class="pdfs"><h2>La hemeroteca, en PDF</h2><p>Todos los números, por año y mes, para leer, descargar o imprimir. Los de más de un año de antigüedad solo están ahí.</p><a href="${PDFS}" target="_blank" rel="noopener">Hemeroteca en PDF</a></section>`;
const ICO={sol:'<circle cx="12" cy="12" r="4.6" fill="currentColor"/><path d="M12 1.5v3.6M12 18.9v3.6M1.5 12h3.6M18.9 12h3.6M4.6 4.6l2.5 2.5M16.9 16.9l2.5 2.5M4.6 19.4l2.5-2.5M16.9 7.1l2.5-2.5"/>',lluvia:'<path d="M6.5 13.5a4 4 0 0 1 .4-8 5.4 5.4 0 0 1 10.2 1.1 3.5 3.5 0 0 1 .4 6.9z"/><path d="M8 16.5l-1.4 4M12.4 16.5l-1.4 4M16.8 16.5l-1.4 4"/>',rayo:'<path d="M6.5 12.5a4 4 0 0 1 .4-8 5.4 5.4 0 0 1 10.2 1.1 3.5 3.5 0 0 1 .4 6.9z" fill="currentColor"/><path d="M13 13.5l-3.4 4.6h4l-2.6 4.6"/>',viento:'<path d="M2 8.5h12a3 3 0 1 0-3-3M2 13h17a3 3 0 1 1-3 3M2 17.5h9a2.3 2.3 0 1 1-2.3 2.3"/>'};
const ico=k=>`<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;
function tiempo(e,n){const S=e.influencia&&e.influencia.semana;if(!S||!(S.suben.length+S.bajan.length))return'';const v=new Set(),F=[];
  for(const[s,t]of(e.conflictos||[]).filter(c=>!/terminad/i.test(c[1]))){if(F.length>=n)break;const g=/^guerra/i.test(t),l=/^eleccion/i.test(t);if(!g&&!l)continue;v.add(plano(s));F.push([g?'rayo':'viento',s,g?'Tormenta':'Viento fuerte',g?'guerra':'elecciones'])}
  const m=(L,k,t)=>L.filter(x=>!v.has(plano(x[0]))).slice(0,n).forEach(([a,b])=>F.push([k,a,t,b]));m(S.suben,'sol','Despejado');m(S.bajan,'lluvia','Lluvia');
  return`<table class="tiempo">${F.map(([k,s,t,x])=>`<tr><td>${ico(k)}</td><td>${T(s,false)}</td><td>${t}</td><td>${esc(x)}</td></tr>`).join('')}</table><div class="pie">Sol: sube en siete días. Lluvia: baja. Tormenta: guerra. Viento: elecciones.</div>`}
function sumario(z,pg){const{e}=z,x=e.excursion,ult=[z.rx&&z.rxT,x&&x.nombre,e.nave&&'La '+e.nave.nombre].filter(Boolean);
  return`<div class="ad sum"><div><b>En páginas interiores</b><table>${[[pg.n('frentes'),'Los frentes',z.puntos[0]&&corto(z.puntos[0].t)],z.com[0]&&[pg.n('comunicados'),'Comunicados',laminas(e)[0]?'Comunicado del Almirantazgo':corto(z.com[0].titulo)],laminas(e)[0]&&[pg.n('lamina0'),'Láminas','Láminas: '+laminas(e).map(a=>a.titulo).filter(Boolean).join(' y ')],[pg.n('raxxla'),'Contraportada',corto(ult[0]||'')]].filter(Boolean).map(([n,k,t])=>`<tr><td>${n}</td><td>${t?T(t,false):`<b>${k}</b>`}</td></tr>`).join('')}</table></div>${codigo(e)}</div>`}
const porCargo=e=>{const M=new Map();for(const p of e.cargos||[]){const g=p.grupo||p.cargo;if(!M.has(g))M.set(g,[]);M.get(g).push(p)}return[...M]};
const mancheta=e=>{const M=porCargo(e).slice(0,4),f=([a,b])=>`<tr><th>${a}</th><td>${b}</td></tr>`;   // los cuatro primeros cargos de cargos.txt
  return`<div class="ad manch${M.length?' mand':''}"><div class="fm">La Crónica de Sion</div><p>Diario de Caballeros de Sion (CDSN)<br>Primer número: 27 de noviembre de 3312</p><table>${M.map(([g,L],i)=>f([T(L.length>1?g:L[0].cargo,false)+(i?'':' y director'),L.map(p=>T(p.nombre,false).replace(/ /g,'\u00a0')).join(', ')])).join('')}${[...(M.length?[]:[['Director','Cmdr Ortem Ed Der']]),['Redacción','Almirantazgo de CDSN, con Claude (IA)'],...(M.length?[]:[['Ilustración','Gemini (IA) y capturas de pilotos'],['Datos','EDDN y EDSM']]),['Hemeroteca','ortemedder.github.io/cdsn-papel']].map(f).join('')}</table></div>`};
// ---- «Conoce a tus mandos»: relleno, solo si a la página le sobra sitio (las fotos se habían estirado) ----
const conoceH=p=>`<div class="conoce"><span class="retr">${p.img?`<img src="${esc(p.img)}" alt="">`:''}</span><div><h2>${T(p.nombre,false)}</h2><div class="dk">${T(p.cargo,false)}</div><p>${T(p.frase)}</p></div></div>`;
const relleno=e=>e.conoce?`<div class="col p u b3 bnd" style="grid-column:1/-1"><h3>Conoce a tus mandos</h3>${conoceH(e.conoce)}</div>`:'';

// ---- «Tal día como hoy»: lo que se vio en EDDN hace un año (tools/anual.mjs) ----
const p1=n=>Number(n).toFixed(1).replace('.',',');
const UN={guerra:'una guerra','guerra civil':'una guerra civil',elecciones:'unas elecciones',conflicto:'un conflicto'};
function talDiaT(t){const L=t.lista.slice(0,3),g=L.filter(x=>x[2]>x[1])[0],c=t.conflictos[0],k=t.control[0];return k?`${k[0]}, ${k[1]?'bajo nuestro control':'fuera de nuestro control'}`:c?`Había ${UN[c[1]]} en ${c[0]}`:g?`${g[0]} estaba en el ${p1(g[1])} %`:L[0]?`${L[0][0]} estaba en el ${p1(L[0][1])} %`:'Hace un año'}
function talDiaH(e,n=5){const t=e.taldia;if(!t)return'';const L=t.lista.slice(0,n),fr=[...t.control.map(([s,c])=>`Los datos de ese día muestran que CDSN ${c?'pasó a controlar':'dejó de controlar'} [[${s}]].`),...t.conflictos.map(([s,q,r])=>`En [[${s}]] había ${UN[q]} contra ${r}.`)].slice(0,2);
  return`${fr.length?`<p>${T(fr.join(' '))}</p>`:''}${L.length?`<table class="tb" style="margin-top:.4em"><tr><th>Influencia de CDSN, en %</th><th>Entonces</th><th>Ahora</th></tr>${L.map(([s,a,b])=>`<tr><td>${T(s,false)}</td><td>${p1(a)}</td><td>${p1(b)}</td></tr>`).join('')}</table>`:''}<div class="pie cr">${LARGA(t.fecha)} de ${Number(t.fecha.slice(0,4))+1286}. ${t.n==1?'Un sistema con dato':`${t.n} sistemas con datos`} ese día en EDDN.</div>`}
const talDiaB=(e,n)=>e.taldia?`<h3>Tal día como hoy, hace un año</h3><h2>${T(talDiaT(e.taldia),false)}</h2>${talDiaH(e,n)}`:'';
// ---- hojas ---- cada página recibe un nivel: 0 = todo; si no cabe, se prueba con menos cosas y letra algo menor
const Z=n=>n>=5?.86:n>=4?.91:n>=3?.95:1;
const folio=(n,s,e)=>`<div class="folio"><b>${n}</b><span>${s}</span><span class="fm">${e.tipo=='C'?'LA CRÓNICA DE SION':'La Crónica de Sion'}</span><span>${DIA(e.fecha)}</span></div>`;
// láminas: imágenes de un comunicado a página entera, antes de la contraportada
const laminas=e=>(e.comunicados||[]).flatMap(c=>c.laminas||[]);
const conLaminas=(L,z,pg)=>{const e=z.e,A=laminas(e);if(A.length&&e.tipo!='C')L.splice(-1,0,...A.map((a,i)=>['lamina'+i,()=>`${folio(pg.n('lamina'+i),'Lámina',e)}${a.titulo?`<h2 class="lamT">${T(a.titulo,false)}</h2>`:''}<div class="foto cont lam">${img(a.img,'n')}</div><div class="pie">${T(a.pie,false)} Dibujo de La Crónica.</div>`]));return L};
function paginasA(z,pg){const{e,p}=z,ANU=e.anuncios||[],c0=z.com[0],P=z.puntos,L=[];
  const parteDe=`Parte n.º ${esc(p.numero)}<br>${e.diaParte==e.fecha?'de hoy':'de anoche'}, ${esc(e.hora)}<br>Riesgo: ${esc(p.riesgo||'sin dato')}`;
  const huecos=P.slice(1).slice(-3),ult=z.rx?{t:z.rxT,h:parrafos(z.rx.senal),s:'raxxla'}:P[1]&&{t:P[1].t,h:parrafos(P[1].x),s:'frentes'};
  const caja=(t,h,s,c='',st='')=>`<div class="col bnd ${c}"${st}><h2>${T(corto(t),false)}</h2><div class="txt f1" data-sig="${pg(s)}">${h}</div></div>`;
  L.push(['portada',()=>`<div class="cab"><div class="oreja"><b>${p.edicion=='ESP'?'Especial':'Diario'}</b>${parteDe}</div><div><div class="man">La Crónica de Sion</div><div class="lema">Veritas est vita</div></div><div class="oreja"><b>${esc(p.ctrl??'')} sistemas</b>bajo control de<br>Caballeros de Sion</div></div>
<div class="fecha"><span>Año ${romano(e.anio)} · Número ${e.numero}</span><span>Phillips Hub, Benapus. ${DIA(e.fecha)}${horaH(e)}</span><span>Ejemplar gratuito</span></div><hr>${prueba(e)}
<div class="g" style="grid-template-rows:minmax(0,1fr) 45mm auto"><div class="col p"><h3>Órdenes del día</h3><h2>Qué hacer hoy</h2><div class="txt f1" data-items>${hacerL(z,6)}</div>${cierreH(e).slice(0,1).map(c=>`<div class="fl"></div><h3>Al cierre</h3><h2>${T(c.titulo,false)}</h2><p>${T(c.texto)}</p>`).join('')}</div>
<div class="col lead" style="grid-column:2/5">${h1(z.titular)}${z.dk?`<div class="dk">${T(z.dk,false)}</div>`:''}${e.portada?foto(e.portada.img,'n',36,'cont'):foto(`img/${e.dibujo}.jpg`,'',36)}<div class="pie">${T(e.portada?e.portada.pie:z.pie,false)} Dibujo de La Crónica.</div><div class="txt kk" style="height:33mm" data-sig="${pg('frentes')}">${z.ac+parrafos(z.entr)}${P[0]?`<h4>${T(P[0].t,false)}</h4>${cu(P[0])}`:''}</div></div>
<div class="col u">${c0?`<h3>Comunicado</h3>${c0.img&&!e.portada?img(c0.img):''}<h2 style="margin-top:1.5mm">${T(c0.titulo,false)}</h2><div class="txt f1" data-sig="${pg('comunicados')}">${parrafos(c0.texto)}</div>`:`<h3>Bitácora</h3><div class="txt f1">${bitH(e)||parrafos(p.oportunidad)}</div>`}</div>
${huecos.map((x,i)=>caja(x.t,cu(x),'frentes',i?'':'p',huecos.length==3&&i==1||huecos.length<3&&!i?` style="grid-column:span ${huecos.length==3?2:4-huecos.length+1}"`:'')).join('')}${ult?caja(ult.t,ult.h,ult.s,'u',huecos.length?'':' style="grid-column:1/6"'):''}
<div class="ads">${ANU.length?anun(ANU[0]):''}${sumario(z,pg)}</div></div><div class="legal">${LEGAL}${credIA(e)}</div>`]);
  L.push(['frentes',n=>`${folio(pg.n('frentes'),'Los frentes',e)}<div class="g" style="grid-template-rows:minmax(0,1fr) auto ${n<1&&ANU[2]?'auto':''}">
<div class="col p" style="grid-column:1/4">${h1(P[0]?P[0].t:'El parte del día')}<div class="pie">Viene de la portada</div>${n<6?foto(`img/${DIB[(DIB.indexOf(e.dibujo)+2)%DIB.length]}.jpg`,'',n<2?34:18)+'<div class="pie">Dibujo de La Crónica.</div>':''}<div class="txt kk">${n<2?z.ac+parrafos(p.entradilla):''}${P.map((x,i)=>(i?`<h4>${T(x.t,false)}</h4>`:'')+cu(x)).join('')}</div></div>
<div class="col u" style="grid-column:4/6">${e.conflictos.length?`<h3>Cuadro de conflictos</h3>${conflT(e,n<2?8:5)}<div style="height:3mm"></div>`:''}${e.influencia&&bolsa(e.influencia.semana,1)?`<h3>El tiempo en los sistemas</h3>${tiempo(e,n<2?4:3)}`:''}${n<6&&e.taldia?`<div>${talDiaB(e,n<2?5:3)}</div>`:''}${n<(e.taldia?1:2)&&e.resultados.length?`<h3>Últimos resultados</h3>${tabla([],e.resultados.slice(0,4).map(r=>[r[1],r[2],r[4]]))}`:''}</div>
<div class="col p bnd" style="grid-column:1/${p.oportunidad||obrasH(e)?5:6}"><h2 class="g2">Órdenes del día, con sus motivos</h2><div class="kk" style="--k:${p.oportunidad||obrasH(e)?3:4}">${hacerL(z,n<4?12:7,true)}</div></div>
${p.oportunidad?`<div class="col u bnd"><h2>La oportunidad</h2><div>${parrafos(p.oportunidad)}</div></div>`:obrasH(e)?`<div class="col u bnd"><h2>Obras nuevas</h2><div>${obrasH(e)}</div></div>`:''}${n<1&&ANU[2]?`<div class="ads">${anun(ANU[2])}${ANU[3]?anun(ANU[3]):''}</div>`:''}</div>`]);
  if(c0)L.push(['comunicados',n=>{const c1=n<3?z.com[1]:null,c2=n<1?z.com[2]:null,seg=(c,k)=>`<div class="col p u bnd" style="grid-column:1/6"><h2 class="g2">${T(c.titulo,false)}</h2><div class="txt kk" style="--k:5">${parrafos(c.texto)}</div></div>`;
    return`${folio(pg.n('comunicados'),'Comunicados',e)}<div class="g" style="grid-template-rows:minmax(0,1fr) auto auto"><div class="col p u" style="grid-column:1/6"><h3>Comunicado del Almirantazgo</h3>${h1(c0.titulo)}${foto(c0.img||`img/${DIB[(DIB.indexOf(e.dibujo)+3)%DIB.length]}.jpg`,'g',n<6?40:22)}<div class="pie">Dibujo de La Crónica.</div><div class="txt kk" style="--k:5" data-web>${parrafos(c0.texto)}${firmaSi(c0)}</div></div>${c1?seg(c1):''}${c2?seg(c2):''}${z.rell||''}</div>`}]);
  L.push(['raxxla',n=>contraA(z,pg,n)]);return L}
function contraA(z,pg,n){const{e}=z,x=e.excursion,A=(e.anuncios||[]),bit=bitH(e),ob=n<2&&z.p.oportunidad?obrasH(e):'',nv=e.nave;
  const izq=z.rx?`<h3>¿Dónde está Raxxla?</h3>${h1(z.rxT)}<div class="pie">${rxP(z.rx)}</div>${foto('img/sonda.jpg','',n<3?36:22)}<div class="pie">La sonda, a la escucha. Dibujo de La Crónica.</div><div class="txt kk">${rxH(z.rx)}</div>`:`<h3>Resultados</h3>${h1('Los últimos conflictos')}${foto('img/nave.jpg','',36)}<div class="pie">Dibujo de La Crónica.</div>${resT(e,9)}`;
  const der=x?`<h3>La excursión de la semana</h3><h2 class="g2">${T(x.nombre,false)}</h2>${x.foto?foto(x.foto.img,'g',26)+`<div class="pie">${fotoEx(x)}</div>`:''}<div>${parrafos(x.texto)}${ficha(x)}</div>`:'';
  const nav=nv?`<h3>La nave de la semana</h3><h2>${T(nv.nombre,false)}</h2><div>${parrafos(nv.historia)}${parrafos(nv.sirve)}</div>`:'';
  const nD=der||nav;return`${folio(pg.n('raxxla'),'Contraportada',e)}<div class="g" style="grid-template-rows:minmax(0,1fr) ${bit||ob?'auto':''} auto"><div class="col p ${nD?'':'u'}" style="grid-column:1/${nD?4:6}">${izq}</div>${nD?`<div class="col u" style="grid-column:4/6">${der}${der&&nav?'<div class="fl"></div>':''}${nav}</div>`:''}
${bit?`<div class="col p bnd ${ob?'':'u'}" style="grid-column:1/${ob?4:6}"><h2>Bitácora del escuadrón</h2><div class="${ob?'':'kk'}">${bit}</div></div>`:''}${ob?`<div class="col u bnd ${bit?'':'p'}" style="grid-column:${bit?4:1}/6"><h2>Obras nuevas</h2><div>${ob}</div></div>`:''}${z.rell||''}<div class="ads">${e.aviso?avisoH(e):A.length?anun(A[2]||A[0]):''}${mancheta(e)}</div></div><div class="legal">${CRED(e)}</div>`}

function reporta(z){   // página 3 del fin de semana: el reportaje de la semana (sábado, con IA) o el último comunicado con dibujo
  const r=z.e.ia&&z.e.ia.reportaje;if(r)return{t:r.titulo,dk:r.entradilla,x:r.parrafos,img:`img/${DIB[(DIB.indexOf(z.e.dibujo)+3)%DIB.length]}.jpg`,k:'La semana'};
  const c=z.com.find(c=>!c.fijo&&c.img)||z.com[0];return c?{t:c.titulo,dk:'',x:c.texto,img:c.img,k:'Reportaje',c}:null}
function paginasB(z,pg){const{e,p}=z,P=z.puntos,A=e.anuncios||[],rp=reporta(z),x=e.excursion,f=z.fotoB,L=[],so=sopa(e);
  const tz=[rp&&{k:rp.k,t:rp.t,h:parrafos(rp.dk||rp.x),s:'reportaje'},x&&{k:'Excursión',t:x.nombre,h:parrafos(x.texto),s:'ocio'},z.rx&&{k:'Raxxla',t:z.rxT,h:parrafos(z.rx.senal),s:'ocio'},P[2]&&{k:'Conflictos',t:P[2].t,h:parrafos(P[2].x),s:'semana'},P[3]&&{k:'Conflictos',t:P[3].t,h:parrafos(P[3].x),s:'semana'}].filter(Boolean).slice(0,3);
  const ci=cierreH(e).slice(0,2);
  L.push(['portada',()=>`<div class="fds"><b>Edición fin de semana</b><span>Dentro: los frentes, ${pg.n('semana')} · ${rp?`${rp.k=='La semana'?'la semana':'reportaje'}, ${pg.n('reportaje')} · `:''}${z.rx?'Raxxla y ocio':'ocio y sopa de letras'}, ${pg.n('ocio')}</span></div><div class="man">La Crónica de Sion</div><div class="fecha"><span>${DIA(e.fecha)}${horaH(e)}</span><span>Año ${romano(e.anio)} · Número ${e.numero}</span><span>Phillips Hub, Benapus</span><span>Ejemplar gratuito</span></div>${prueba(e)}
<div class="g" style="grid-template-rows:minmax(0,1fr) 74mm 37mm"><div class="col" style="grid-column:1/7">${foto(f.u,'',50)}<div class="pie" style="margin-bottom:0">${f.t}${f.s?` Página ${pg.n(f.s)}.`:''} <span class="cr">${f.c}</span></div></div>
<div class="col lead" style="grid-column:1/5">${h1(z.titular)}${z.dk?`<div class="dk">${T(z.dk,false)}</div>`:''}<div class="txt kk f1" style="--k:2" data-sig="${pg('semana')}">${z.ac+parrafos(z.entr)}${P.slice(0,2).map(x=>`<h4>${T(x.t,false)}</h4>${cu(x)}`).join('')}</div></div>
<div class="col rail" style="grid-column:5/7">${ci.map((c,i)=>`<div class="bl"${i?' data-op':''}><h3>Al cierre</h3><h2>${T(c.titulo,false)}</h2><div class="ni"><p>${T(c.texto)}</p></div></div>`).join('')}<div class="bl col f1" style="margin:0"><h3>Qué hacer hoy</h3><div class="txt f1" data-items>${hacerL(z,6)}</div></div></div>
<div class="llam" style="--n:${tz.length}">${tz.map(t=>`<div class="col b3"><h3>${t.k}</h3><h2>${T(corto(t.t),false)}</h2><div class="txt f1" data-sig="${pg(t.s)}">${t.h}</div></div>`).join('')}<div class="col b3">${codigo(e,'Ábrela en el móvil')}</div></div></div><div class="legal">${LEGAL}${credIA(e)}</div>`]);
  L.push(['semana',n=>`${folio(pg.n('semana'),'La semana en los frentes',e)}<div class="g" style="grid-template-rows:minmax(0,1fr) auto"><div class="col" style="grid-column:1/5">${h1(P[0]?P[0].t:'El parte del día')}${n<6?foto(`img/${e.dibujo}.jpg`,'',n<2?34:18)+`<div class="pie">${T(z.pie,false)} <span class="cr">Dibujo de La Crónica.</span></div>`:''}<div class="txt kk" style="--k:2">${n<2?z.ac+parrafos(p.entradilla):''}${P.map((x,i)=>(i?`<h4>${T(x.t,false)}</h4>`:'')+cu(x)).join('')}</div></div>
<div class="col rail" style="grid-column:5/7">${e.influencia&&bolsa(e.influencia.semana,1)?`<div class="bl"><h3>El tiempo en los sistemas</h3>${tiempo(e,n<2?4:3)}</div>`:''}${e.conflictos.length?`<div class="bl"><h3>Conflictos en marcha</h3>${conflT(e,n<2?7:4)}</div>`:''}${n<6&&e.taldia?`<div class="bl">${talDiaB(e,n<2?5:3)}</div>`:''}</div>
<div class="col b3" style="grid-column:1/4">${e.resultados.length?`<h3>Resultados</h3><h2>Los últimos conflictos</h2>${resT(e,n<1?9:n<3?6:4)}<div class="pie cr">Días ganados y perdidos.</div>`:''}${p.oportunidad&&(n<4||!e.resultados.length)?`<h3>La oportunidad</h3><div class="ni">${parrafos(p.oportunidad)}</div>`:''}</div><div class="col b3" style="grid-column:4/7"><h3>Para este fin de semana</h3><h2>Encargos para la flota</h2>${hacerL(z,n<4?12:7,true)}</div></div>`]);
  if(rp&&rp.x.join(' ').length<2600)L.push(['reportaje',n=>`${folio(pg.n('reportaje'),rp.k,e)}<div class="g" style="grid-template-rows:minmax(0,1fr) auto"><div class="col" style="grid-column:1/7">${h1(rp.t)}${rp.dk?`<div class="dk">${T(rp.dk,false)}</div>`:'<div style="height:2mm"></div>'}${foto(rp.img||`img/${e.dibujo}.jpg`,'g',60)}<div class="pie">Dibujo de La Crónica.</div></div><div class="col" style="grid-column:1/${A[3]?5:7}"><div class="kk capi" style="--k:2;font-size:1.1em">${parrafos(rp.x)}${rp.c?firmaSi(rp.c):''}</div></div>${A[3]?`<div class="col" style="grid-column:5/7">${anun(A[3])}</div>`:''}</div>`]);
  else if(rp)L.push(['reportaje',n=>{const largo=rp.x.join(' ').length>1500;return`${folio(pg.n('reportaje'),rp.k,e)}<div class="g" style="grid-template-rows:minmax(0,1fr)"><div class="col" style="grid-column:1/7">${h1(rp.t)}${rp.dk?`<div class="dk">${T(rp.dk,false)}</div>`:'<div style="height:2mm"></div>'}<div class="f1" style="display:grid;grid-template-columns:${largo?'88mm':'110mm'} minmax(0,1fr);gap:6mm"><div class="col">${foto(rp.img||`img/${e.dibujo}.jpg`,'g',60)}<div class="pie">Dibujo de La Crónica.</div>${n<2&&A[3]?anun(A[3]).replace('class="ad"','class="ad" style="flex:0 0 58mm"'):''}</div><div class="txt capi" data-web style="font-size:${n<1?1.1:1}em">${parrafos(rp.x)}${rp.c?firmaSi(rp.c):''}</div></div></div></div>`}]);
  L.push(['ocio',n=>{const cols=[x&&`<h3>La excursión de la semana</h3><h2>${T(x.nombre,false)}</h2><div>${x.foto&&f.u!==x.foto.img?img(x.foto.img,'')+`<div class="pie">${fotoEx(x)}</div>`:''}${parrafos(x.texto)}${ficha(x)}</div>`,(bitH(e)||e.nave)&&`${bitH(e)?`<h3>Bitácora</h3><h2>Anécdotas del escuadrón</h2><div>${bitH(e)}</div>`:''}${e.nave&&n<4?`<h3 style="margin-top:2mm">La nave de la semana</h3><h2>${T(e.nave.nombre,false)}</h2><div>${parrafos(e.nave.historia)}${parrafos(e.nave.sirve)}</div>`:''}`,mancheta(e)].filter(Boolean);
    return`${folio(pg.n('ocio'),z.rx?'Ocio y Raxxla':'Ocio',e)}<div class="g" style="grid-template-rows:minmax(0,1fr) auto"><div class="col" style="grid-column:1/5">${z.rx?`<h3>¿Dónde está Raxxla?</h3>${h1(z.rxT)}${foto('img/sonda.jpg','',n<3?36:22)}<div class="pie">${rxP(z.rx)} <span class="cr">Dibujo de La Crónica.</span></div><div class="txt kk" style="--k:2">${rxH(z.rx)}</div>`:`<h3>Galería</h3>${h1('La flota, a vista de pluma')}${foto('img/nave.jpg','',40)}<div class="pie">Salida de una patrulla. <span class="cr">Dibujo de La Crónica.</span></div>${foto('img/bandera.jpg','',30)}<div class="pie">La bandera de la facción. <span class="cr">Dibujo de La Crónica.</span></div>`}</div>
<div class="col rail" style="grid-column:5/7"><div class="bl"><h3>Sopa de letras</h3>${so.h}<div class="pie">Busca ${so.n}.</div></div>${A[2]?`<div class="col f1 alto">${anun(A[2],n<2)}</div>`:''}</div>${cols.map(c=>`<div class="col b3" style="grid-column:span ${6/cols.length}">${c}</div>`).join('')}${z.rell||''}</div><div class="legal">${CRED(e)}</div>`}]);
  return L}

function granTitular(z){const t=plano(z.p.titular),ia=z.e.ia&&z.e.ia.grande;if(z.e.grande)return z.e.grande;if(ia)return plano(ia).toUpperCase();
  const s=(z.p.titular.match(/\[\[(.+?)\]\]/)||[])[1],k=/guerra/i.test(t)?'Guerra':/eleccion/i.test(t)?'Elecciones':/ataque/i.test(t)?'Ataque':'Alerta';return(s?`${k} en ${s.split(/ Sector| [A-Z]{2}-/)[0]}`:k+' en la flota').toUpperCase()}
function paginasC(z,pg){const{e,p}=z,P=z.puntos,L=[],r=e.rotulo||'SITREP FLASH';
  L.push(['portada',()=>`<div class="cab"><div class="man"><img class="n" src="img/escudo.png" alt=""><span>LA CRÓNICA DE SION</span></div><div class="tz"><b>${T(r,false)}</b><span>Edición especial${e.hora?` de las ${esc(e.hora)}`:''}</span></div>${codigo(e,'Ábrela en el móvil')}</div><div class="fecha"><span>${DIA(e.fecha)}${horaH(e)}</span><span>Año ${romano(e.anio)} · Número ${e.numero}</span><span>Ejemplar gratuito</span></div>
<h1 data-ancho>${T(granTitular(z),false)}</h1><div class="dk">${T(z.titular,false)}</div>${foto(`img/${e.dibujo||'piloto'}-trama.png`,'',60)}<div class="pie">${T(z.pie,false)} Dibujo de La Crónica.</div>
<div class="g" style="height:84mm"><div class="col"><h3 class="r">La noticia</h3><h2>${T(P[0]?P[0].t:r,false)}</h2><div class="txt f1" data-sig="${pg('especial')}">${z.ac+parrafos(p.entradilla)}${P[0]?cu(P[0]):''}</div></div><div class="col"><h3 class="r">${z.hacer.length?'Qué hacer ahora':'Las claves'}</h3><div class="txt f1" data-items>${z.hacer.length?hacerL(z,6):P.slice(1,4).map(x=>`<h4>${T(x.t,false)}</h4>${cu(x)}`).join('')}</div></div><div class="col"><h3>${P[1]?'Además':'Conflictos'}</h3>${P[1]?`<h2>${T(P[1].t,false)}</h2><div class="txt f1" data-sig="${pg('especial')}">${parrafos(P[1].x)}</div>`:conflT(e,6)}</div></div><div class="legal">${LEGAL}${credIA(e)}</div>`]);
  L.push(['especial',n=>`${folio(pg.n('especial'),T(r,false),e)}${h1(p.titular,'i')}${foto(`img/${DIB[(Math.max(0,DIB.indexOf(e.dibujo))+1)%DIB.length]}.jpg`,'',n<3?40:20)}<div class="pie">Dibujo de La Crónica.</div><div class="g"><div class="col" style="grid-column:1/${(e.tablas||[]).length||e.conflictos.length||e.influencia?3:4}"><div class="txt kk" style="--k:2">${z.ac+parrafos(p.entradilla)}${P.map(x=>`<h4>${T(x.t,false)}</h4>${cu(x)}`).join('')}${z.hacer.length?`<h4>Qué hacer</h4>${hacerL(z,12,true)}`:''}${p.oportunidad?`<h4>La oportunidad</h4>${parrafos(p.oportunidad)}`:''}</div></div>
${(e.tablas||[]).length||e.conflictos.length||e.influencia?`<div class="col">${(e.tablas||[]).map(t=>`<h3 class="r">${T(t.titulo,false)}</h3>${tabla(t.cabecera||[],t.filas||[])}<div style="height:3mm"></div>`).join('')}${e.conflictos.length?`<h3>Conflictos</h3>${conflT(e,8)}<div style="height:3mm"></div>`:''}${e.influencia&&bolsa(e.influencia.semana,1)?`<h3>La semana en influencia</h3>${bolsa(e.influencia.semana,4)}`:''}</div>`:''}</div><div class="legal">${CRED(e)}</div>`]);return L}
const DIB=['mesa','nave','vigia','bandera','piloto'];

// ---- ajuste: lo que no cabe se quita por niveles; en la portada el texto se corta y dice en qué página sigue ----
const pasa=(el,m=2)=>el.scrollHeight>el.clientHeight+m||el.scrollWidth>el.clientWidth+m;
function corta(el,fin){if(!pasa(el,1))return;const H=[...el.children].map(c=>[c.tagName,c.className,c.innerHTML]),W=[];
  H.forEach(([t,c,h],i)=>{if(t=='P'||t=='LI')h.split(/ (?![^<]*>)/).forEach(w=>W.push([i,w]));else W.push([i,null])});
  const pon=n=>{const o=[];for(const[i,w]of W.slice(0,n)){if(!o[i])o[i]=[];if(w!==null)o[i].push(w)}let u=o.length-1;while(u>0&&H[u][0]=='H4')o.length=u--;
    el.innerHTML=o.map((a,i)=>{const[t,c,h]=H[i],x=a.length?a.join(' '):h;return`<${t}${c?` class="${c}"`:''}>${i==o.length-1&&a.length&&n<W.length?x.replace(/[,;:(]+$/,'').replace(/([^.…])$/,'$1…'):x}</${t}>`}).join('')+(fin&&n<W.length?`<p class="sig">${fin}</p>`:'')};
  let a=1,b=W.length;while(a<b){const m=(a+b+1)>>1;pon(m);pasa(el,1)?b=m-1:a=m}pon(a)}
function ajusta(h){
  for(const t of h.querySelectorAll('[data-ancho]')){let s=76;while(t.scrollWidth>t.clientWidth+1&&s>30)t.style.fontSize=--s+'pt'}
  for(const el of h.querySelectorAll('[data-op]')){const it=el.parentElement.querySelector('[data-items] li');if(it&&it.offsetHeight*2.2>it.closest('[data-items]').clientHeight)el.remove()}
  for(const el of h.querySelectorAll('[data-items]')){const ol=el.querySelector('ol');if(ol)while(pasa(el,1)&&ol.children.length>1)ol.lastElementChild.remove();else while(pasa(el,1)&&el.children.length>2){el.lastElementChild.remove()}}
  for(const el of h.querySelectorAll('.txt[data-sig]'))corta(el,el.dataset.sig)}
const llena=h=>pasa(h)||[...h.querySelectorAll('.g,.col,.f1:not([data-sig]):not(.foto),.txt:not([data-sig])')].some(x=>pasa(x))||[...h.querySelectorAll('.alto .ad,.mand')].some(x=>pasa(x));
function monta(e,cont){
  const z=piezas(e),nombres=[],pg=s=>`Sigue en la página ${pg.n(s)}`;pg.n=s=>nombres.indexOf(s)+1||2;
  const hacer={A:paginasA,B:paginasB,C:paginasC}[e.tipo]||paginasA;conLaminas(hacer(z,pg),z,pg).forEach(([n])=>nombres.push(n));
  cont.className='t'+e.tipo;cont.innerHTML='';const avisos=[];let R=relleno(e);e.puesto=false;const holgada=h=>[...h.querySelectorAll('.g>.col>.foto')].every(x=>x.offsetHeight>=42*96/25.4);
  conLaminas(hacer(z,pg),z,pg).forEach(([nom,f],i)=>{const w=document.createElement('div');w.className='esc';const h=document.createElement('div');h.className='hoja';w.append(h);cont.append(w);
    let n=0;for(;n<=7;n++){h.style.setProperty('--z',i?Z(n):1);h.innerHTML=f(n);ajusta(h);if(!i||!llena(h))break}
    if(n>7)for(const el of h.querySelectorAll('.txt:not([data-sig])'))corta(el,'El texto completo, en la web');
    if(R&&n<=2&&['raxxla','ocio'].includes(nom)){const sin=h.innerHTML;z.rell=R;h.innerHTML=f(n);ajusta(h);z.rell='';   // con el relleno, todo tiene que caber y las fotos quedarse a buen tamaño
      if(!llena(h)&&holgada(h)){R='';e.puesto=true}else h.innerHTML=sin}
    avisos.push([nom,Math.min(n,8),llena(h)])});return avisos}

// ---- lectura: todo en una columna ----
function lectura(e,c){const z=piezas(e),{p}=z,S=[],s=(k,t,h)=>h&&S.push(`<section>${k?`<h3>${k}</h3>`:''}${t?`<h2>${T(t,false)}</h2>`:''}${h}</section>`),x=e.excursion,C=e.tipo=='C';
  const im=(u,pie,cl='g')=>u?img(u,cl)+(pie?`<div class="pie">${pie}</div>`:''):'',rp=e.tipo=='B'?reporta(z):null;
  let h=`${e.tipo=='B'?'<div class="fds">Edición fin de semana</div>':''}<div class="man">${C?'LA CRÓNICA DE SION':'La Crónica de Sion'}</div><div class="fechaL"><span>${DIA(e.fecha)}${horaH(e)}</span><span>Año ${romano(e.anio)} · N.º ${e.numero}</span></div>${prueba(e)}${C?`<h1>${T(granTitular(z),false)}</h1><div class="dk">${T(z.titular,false)}</div>`:`<h1>${T(z.titular,false)}</h1>${z.dk?`<div class="dk">${T(z.dk,false)}</div>`:''}`}
<div>${e.tipo=='B'?im(z.fotoB.u,`${z.fotoB.t} <span class="cr">${z.fotoB.c}</span>`,''):e.portada?im(e.portada.img,T(e.portada.pie,false)+' Dibujo de La Crónica.','n'):im(`img/${e.dibujo}${C?'-trama.png':'.jpg'}`,T(z.pie,false)+' Dibujo de La Crónica.','')}${z.ac+parrafos(z.entr)}</div>`;
  cierreH(e).forEach(k=>s('Al cierre',k.titulo,`<p>${T(k.texto)}</p>`));s('Órdenes del día','Qué hacer hoy',z.hacer.length?hacerL(z,12,true):'');
  z.puntos.forEach((q,i)=>s(i?'':'Los frentes',q.t,cu(q)));s('','La oportunidad',p.oportunidad?parrafos(p.oportunidad):'');
  (e.tablas||[]).forEach(t=>s('',t.titulo,tabla(t.cabecera||[],t.filas||[])));s('','Cuadro de conflictos',conflT(e,12));if(e.influencia)s('','La semana en influencia',bolsa(e.influencia.semana,5));
  if(!C){if(rp&&!rp.c)s(rp.k,rp.t,im(rp.img,'Dibujo de La Crónica.')+(rp.dk?`<div class="dk">${T(rp.dk,false)}</div>`:'')+parrafos(rp.x));z.com.forEach(k=>s('Comunicado',k.titulo,(e.portada&&k.img==e.portada.img?'':im(k.img,'Dibujo de La Crónica.'))+parrafos(k.texto)+firmaSi(k)+(k.laminas||[]).map(a=>`<a href="${esc(a.img)}" target="_blank" rel="noopener">${im(a.img,T([a.titulo,a.pie].filter(Boolean).join('. '),false)+' Toca para ampliar.','n')}</a>`).join('')));
    if(z.rx)s('¿Dónde está Raxxla?',z.rxT,im('img/sonda.jpg',rxP(z.rx)+' Dibujo de La Crónica.','')+rxH(z.rx));if(x)s('La excursión de la semana',x.nombre,(x.foto?im(x.foto.img,fotoEx(x),e.tipo=='B'?'':'g'):'')+parrafos(x.texto)+ficha(x));
    if(e.nave)s('La nave de la semana',e.nave.nombre,parrafos(e.nave.historia)+parrafos(e.nave.sirve));s('','Bitácora del escuadrón',bitH(e));s('','Obras nuevas',obrasH(e));if(e.taldia)s('Tal día como hoy, hace un año',talDiaT(e.taldia),talDiaH(e));s('','Últimos resultados',e.resultados.length?tabla([],e.resultados.slice(0,6).map(r=>[CORTA(r[0]),r[1],r[4]])):'');
    if(e.tipo=='B'){const o=sopa(e);s('Pasatiempo','Sopa de letras',o.h+`<div class="pie" style="margin-top:8px">Busca ${o.n}.</div>`)}(e.anuncios||[]).slice(0,2).forEach(a=>S.push(`<div class="ad">${img(a.img)}<b>${T(a.titulo,false)}</b><i>${T(a.sub)}</i>${parrafos(a.texto)}</div>`))}
  if(e.puesto)s('','Conoce a tus mandos',conoceH(e.conoce));
  c.className='t'+e.tipo;c.innerHTML=h+S.join('')+pdfsL()+`<div class="legal">${CRED(e)} <a href="creditos.html">Créditos y privacidad</a></div>`}
