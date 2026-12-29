import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import{redacta}from'./redactor.mjs';
const e=JSON.parse(fs.readFileSync('ediciones/2026-12-29.json','utf8')),K=['titular','entradilla','puntos','hacer','riesgo'];
const dib=fs.readFileSync('tools/generar.mjs','utf8').match(new RegExp(`\\['${e.dibujo}',\\s*'[^']*',\\s*'([^']*)'`));if(!dib)throw Error('no encuentro el dibujo');
const raiz=fs.mkdtempSync(path.join(os.tmpdir(),'p-')),t=Date.now();
const r=await redacta({cfg:{ia:{activa:true,modelo:process.argv[2],tope_usd_mes:1,espera_min:30}},raiz,mes:'2026-12',parte:Object.fromEntries(K.filter(k=>e.parte[k]!==undefined).map(k=>[k,e.parte[k]])),cierre:e.cierre,raxxla:e.raxxla,dibujo:dib[1],semana:null});
console.log('RESULTADO '+JSON.stringify({modelo:process.argv[2],seg:Math.round((Date.now()-t)/1000),gasto:JSON.parse(fs.readFileSync(path.join(raiz,'gasto.json'),'utf8')),ia:r}));
