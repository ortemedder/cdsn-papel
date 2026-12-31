// Retira de la web los números de más de un año cuyo PDF ya está en MEGA. En el historial de git siguen estando.
// node tools/retirar.mjs lista LISTA   -> escribe los que tocan. LISTA: lo que hay en MEGA, un archivo por línea.
// node tools/retirar.mjs borra id ...  -> los quita de ediciones/, del índice y de img/web si ya nadie usa la imagen.
import fs from 'node:fs';import path from 'node:path';
const RAIZ=path.resolve(import.meta.dirname,'..'),ED=path.join(RAIZ,'ediciones'),IDX=path.join(ED,'indice.json'),I=JSON.parse(fs.readFileSync(IDX,'utf8'));
const hoy=process.env.HOY||new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'}),limite=`${hoy.slice(0,4)-1}${hoy.slice(4)}`;   // mismo día del año pasado
const vieja=x=>/^\d{4}-\d\d-\d\d(-[\w-]+)?$/.test(x.id)&&x.fecha<limite,[modo,...A]=process.argv.slice(2);
if(modo=='lista'){const hay=new Set(fs.readFileSync(A[0],'utf8').split('\n').map(l=>l.trim().split('/').pop()));
  console.log(I.filter(x=>vieja(x)&&hay.has(`La Cronica de Sion ${x.id}.pdf`)).map(x=>x.id).join(' '))}
else if(modo=='borra'){
  const fuera=new Set(I.filter(x=>A.includes(x.id)&&vieja(x)).map(x=>x.id)),quedan=I.filter(x=>!fuera.has(x.id));
  if(!quedan.length)throw Error('No se borra: no quedaría ningún número');
  const usa=ids=>new Set(ids.flatMap(id=>fs.readFileSync(path.join(ED,id+'.json'),'utf8').match(/img\/web\/[^"\\]+/g)||[])),antes=usa([...fuera]),ahora=usa(quedan.map(x=>x.id));
  for(const id of fuera)fs.rmSync(path.join(ED,id+'.json'));
  let n=0;for(const f of antes)if(!ahora.has(f)&&!f.includes('..')&&fs.existsSync(path.join(RAIZ,f))){fs.rmSync(path.join(RAIZ,f));n++}
  fs.writeFileSync(IDX,JSON.stringify(quedan,null,1)+'\n');
  console.log(`Retirados: ${[...fuera].join(', ')||'ninguno'}. Imágenes: ${n}`)}
else{console.error('Uso: lista LISTA | borra id ...');process.exit(1)}
