'use strict';
const $=s=>document.querySelector(s),HOJAS=$('#hojas'),LECT=$('#lectura'),HEM=$('#hem');let INDICE=[],ACT=null,turno=0;
const guarda=(k,v)=>{try{localStorage.setItem('papel_'+k,v)}catch{}},lee=k=>{try{return localStorage.getItem('papel_'+k)}catch{return null}};
async function trae(u){const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw Error(r.status);return r.json()}
function escala(){const w=document.documentElement.clientWidth,A=210*96/25.4,H=297*96/25.4,k=Math.min(1,(w-16)/A);for(const x of HOJAS.children){x.style.width=A*k+'px';x.style.height=H*k+'px';x.firstElementChild.style.transform=k<1?`scale(${k})`:''}}
function vista(v){document.body.classList.toggle('lee',v=='lee');$('#bVista').textContent=v=='lee'?'Ver hojas':'Leer';guarda('vista',v)}
async function imagenes(){await document.fonts.ready;await Promise.all([...HOJAS.querySelectorAll('img')].map(i=>i.decode().catch(()=>{})))}
const antigua=id=>/^\d{4}-\d\d-\d\d/.test(id)&&id<INDICE[0].id;
async function abre(id){const mio=++turno,i=INDICE.findIndex(x=>x.id==id);if(i<0){aviso(antigua(id)?'Este número tiene más de un año y ya no está en la web. Búscalo en la ':'Esa edición no está en la hemeroteca. Mira en la ');$('#aviso').insertAdjacentHTML('beforeend',`<a href="${PDFS}" target="_blank" rel="noopener">hemeroteca en PDF</a>.`);return}
  try{const e=await trae(`ediciones/${encodeURIComponent(id)}.json`);if(mio!=turno)return;$('#aviso').hidden=true;
    await Promise.all(['51pt Chomsky','700 20pt Old','8pt Old','italic 8pt Old','700 20pt Play','900 40pt Play','8pt Frank','700 8pt Frank','8pt PTS','700 8pt PTS','20pt League','40pt Anton'].map(f=>document.fonts.load(f,'Aáñ1')));if(mio!=turno)return;
    ACT=id;if(e.tipo=='S'){window.AVISOS=SEM.monta(e,HOJAS);SEM.lectura(e,LECT)}else{window.AVISOS=monta(e,HOJAS);lectura(e,LECT)}escala();$('#bAnt').disabled=i==0;$('#bSig').disabled=i==INDICE.length-1;$('#num').textContent=(e.rotulo||(e.tipo=='C'?'Flash':'N.º '+e.numero))+' · '+CORTA(e.fecha);
    document.title=`La Crónica de Sion, ${DIA(e.fecha)}`;if(location.hash.slice(1)!=id)history.replaceState(null,'','#'+id);scrollTo(0,0);await imagenes();if(e.tipo=='S'&&mio==turno)window.AVISOS=SEM.ajusta(HOJAS,true);window.LISTO=id}catch(x){console.error(x);aviso('No se ha podido abrir la edición. Comprueba la conexión y vuelve a cargar la página.')}}
function aviso(t){$('#aviso').textContent=t;$('#aviso').hidden=false}
function mueve(d){const i=INDICE.findIndex(x=>x.id==ACT)+d;if(INDICE[i])location.hash=INDICE[i].id}
function hemeroteca(){let mes='',h='';for(const x of[...INDICE].reverse()){const m=new Date(x.fecha+'T12:00:00Z').toLocaleDateString('es-ES',{month:'long',timeZone:'UTC'})+' de '+(Number(x.fecha.slice(0,4))+1286);if(m!=mes){h+=`<h3>${mayus(mes=m)}</h3>`}
  h+=`<a href="#${esc(x.id)}"${x.id==ACT?' aria-current="page"':''}><small>${CORTA(x.fecha)}, n.º ${esc(x.numero)}${x.tipo=='S'?'<i>Semanal</i>':x.tipo=='B'?'<i>Fin de semana</i>':x.tipo=='C'?`<i class="C">${esc(x.rotulo||'Flash')}</i>`:''}</small><span>${T(x.titular,false)}</span></a>`}
  $('#hemL').innerHTML=h;HEM.showModal()}
$('#bAnt').onclick=()=>mueve(-1);$('#bSig').onclick=()=>mueve(1);$('#bHem').onclick=hemeroteca;$('#hemX').onclick=()=>HEM.close();HEM.onclick=e=>{if(e.target==HEM||e.target.closest('a'))HEM.close()};
$('#bVista').onclick=()=>{vista(document.body.classList.contains('lee')?'hojas':'lee');scrollTo(0,0)};
$('#bImp').onclick=async()=>{const b=$('#bImp');b.disabled=true;await imagenes();b.disabled=false;print()};
addEventListener('resize',escala);addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(id&&id!=ACT)abre(id)});
trae('config.json').then(c=>document.body.classList.toggle('pliegues',!!c.pliegues)).catch(()=>{});
(async()=>{vista(lee('vista')||(innerWidth<700?'lee':'hojas'));try{INDICE=await trae('ediciones/indice.json')}catch{return aviso('No se ha podido cargar el periódico. Comprueba la conexión y vuelve a cargar la página.')}
  if(!INDICE.length)return aviso('El primer número está en la imprenta.');const id=location.hash.slice(1);abre(INDICE.some(x=>x.id==id)||antigua(id)?id:INDICE.at(-1).id)})();
