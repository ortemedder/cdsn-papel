// Hace en PDF las ediciones que faltan en MEGA.
// Uso: node tools/pdf/pdf.mjs CARPETA [lista.txt] [id ...]
// lista.txt: los archivos que ya hay en MEGA, uno por línea. Los id sueltos se rehacen aunque ya estén.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const RAIZ = path.resolve(import.meta.dirname, '../..');
const [SAL, LISTA, ...REHACER] = process.argv.slice(2);
const ya = new Set((LISTA && fs.existsSync(LISTA) ? fs.readFileSync(LISTA, 'utf8') : '').split('\n').map(x => x.trim().split('/').pop()));
const nombre = id => `La Cronica de Sion ${id}.pdf`;
const indice = JSON.parse(fs.readFileSync(path.join(RAIZ, 'ediciones/indice.json'), 'utf8'));
const malos = REHACER.filter(id => !indice.some(x => x.id == id));
if (malos.length) { console.error('No existe la edición: ' + malos.join(', ')); process.exit(1); }
const faltan = indice.filter(x => /^[\w-]+$/.test(x.id) && (REHACER.includes(x.id) || !ya.has(nombre(x.id))));
console.log(`${indice.length} ediciones, ${faltan.length} por hacer`);
if (!faltan.length) process.exit(0);

const TIPOS = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => {
  const f = path.join(RAIZ, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPOS[f.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : b); });
});
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${srv.address().port}/`;
const nav = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
let fallos = 0;
for (const x of faltan) {
  const p = await nav.newPage({ viewport: { width: 900, height: 1200 } });
  try {
    p.on('response', r => { if (r.status() > 399) console.log(`  ${x.id}: falta ${new URL(r.url()).pathname}`); });
    await p.goto(url + '#' + x.id);
    await p.waitForFunction(id => window.LISTO === id, x.id, { timeout: 60000 });
    const dir = path.join(SAL, x.fecha.slice(0, 4), x.fecha.slice(5, 7)), f = path.join(dir, nombre(x.id));
    fs.mkdirSync(dir, { recursive: true });
    await p.pdf({ path: f, preferCSSPageSize: true, printBackground: true });
    console.log(`  ${x.id}: ${(fs.statSync(f).size / 1e6).toFixed(1)} MB, ${await p.locator('.hoja').count()} páginas`);
  } catch (e) { fallos++; console.log(`  ${x.id}: NO se ha podido hacer (${String(e.message).split('\n')[0]})`); }
  await p.close();
}
await nav.close(); srv.close();
if (fallos == faltan.length) process.exit(1);   // si solo falla alguna, se sube el resto y se reintenta en la próxima
