# La Crónica de Sion en papel

El periódico diario de Caballeros de Sion (CDSN), escuadrón de Elite Dangerous, con aspecto de periódico impreso. Se lee en el móvil o en el ordenador, se imprime en A4 y se guarda en PDF.

- **De lunes a viernes:** portada clásica. **Sábados y domingos:** edición fin de semana. **SITREP FLASH y balances:** edición especial.
- Los datos se leen de `cdsn-datos`, sin modificarlo. Las ediciones hechas quedan en `ediciones/` y salen en la hemeroteca.

## Ajustes (`config.json`)

- `diaria_hasta` (opcional): último día con edición diaria. Si no está, la diaria sale de domingo a viernes.
- `prueba`: aviso de «edición de prueba» para las ediciones entre `desde` y `hasta`.
- `hora`: a partir de qué hora de Madrid sale la edición del día. Si no hay parte nuevo, espera a que llegue.
- `pliegues`: con `true` se ven las marcas de doblez en pantalla. Al imprimir no salen.
- `ia.activa`: con `false` el periódico sale igual, con los textos del parte.
- `ia.tope_usd_mes`: gasto máximo al mes en dólares. Al llegar, sigue sin IA hasta el mes siguiente. Lo gastado se apunta en `gasto.json`.
- `ia.espera_min`: minutos que espera a la IA. Se envía por lotes, que cuesta la mitad; si no llega a tiempo, sale sin IA.

La IA escribe titulares, entradilla, pies y el reportaje del sábado. Necesita el secreto `ANTHROPIC_API_KEY` en Settings › Secrets and variables › Actions. Un texto con una cifra o un sistema que no esté en los datos se descarta.

## Probar

```
cd tools && npm ci && cd ..
node tools/generar.mjs
python3 -m http.server
```

## Edición semanal

Desde `semanal_desde` (2 de enero de 2027) sale los sábados a la hora de `hora`. Ese día sustituye a la diaria, que sigue saliendo de domingo a viernes. Los SITREP FLASH van aparte.

- `tools/semana.mjs` calcula las cifras de los siete días con el historial de `cdsn-datos` y recoge GalNet y las noticias oficiales de Frontier en español.
- `tools/redactor.mjs` pide a la IA los textos, en una sola petición por lotes (unos 0,07 $). Las cifras y las gráficas las pone el programa.
- `semanal.js` y `semanal.css` montan las páginas y la lectura en el móvil.

Para probar otro día: `node tools/generar.mjs --semana AAAA-MM-DD` (escribe en `ediciones/`; no subas la prueba).

## El año entero (`anual/`)

`anual/2026.json` resume un año de datos de EDDN: influencia de CDSN por sistema, sus dos grandes rivales y los conflictos. Se hace una vez con `node tools/anual.mjs CARPETA 2026`. De ahí salen «Tal día como hoy» (diaria y semanal) y «La biografía de un sistema» (un sistema distinto cada sábado). Los conflictos y su final son los del historial original; del 27 al 30 de diciembre se completó con `cdsn-datos`. Los textos los escribe el programa, sin IA. Si falta el archivo o ese día no hay datos, la sección no sale.

## Créditos

Periódico de aficionados, no oficial y sin ánimo de lucro, creado con material de Elite Dangerous con permiso de Frontier Developments plc, que no lo respalda. Detalle en [creditos.html](creditos.html).

## Noticias al día («Al cierre»)
Al hacer la edición, `alDia` (tools/generar.mjs) compara el `faccion.json` que había al escribirse el parte (historial de cdsn-datos) con el de ahora, para cada sistema marcado con `[[ ]]` en el parte. Si cambia un conflicto, el marcador, el control o la influencia (1 punto o más), o si llega un dato nuevo donde el parte avisaba de que era viejo, añade una línea «Al cierre» en esa noticia. El texto del parte no se toca. Si el historial no se puede leer, la edición sale sin esas líneas.

## Archivo en MEGA

`.github/workflows/mega.yml` guarda el periódico en una cuenta de MEGA con MEGAcmd, en la carpeta `Cronica de Sion`:

- `Hemeroteca/AÑO/MES`: un PDF por edición, el mismo que da «Imprimir o PDF» (`tools/pdf/pdf.mjs`).
- `Copia completa`: por cada edición semanal, un zip de este repositorio, otro de `cdsn-web` y otro de `cdsn-datos`.
- `Datos diarios` (`tools/archivo.sh`): `cdsn-datos` como estaba al acabar cada día, desde el 8 de noviembre de 2026, y en `Contribuciones` el resumen diario de esa pestaña de la web.
- `Datos anuales` (`tools/archivo.sh`): el año entero sacado de EDDN (`anual/original`).
- `Imagenes en grande` (`tools/archivo.sh`): todas las versiones de las imágenes de `cdsn-web`, y las fotos de las excursiones como están en el catálogo GEC de EDAstro.
- `Copia completa/Historial`: los cambios de `cdsn-web` y `cdsn-datos` semana a semana (`tools/copias.sh`). Para recuperar el historial entero, con los archivos en una carpeta: `git clone -b main "cdsn-datos historial hasta 2026-12-26.bundle" datos` y, dentro de `datos`, `git pull "../ARCHIVO" main` con los demás, por orden de fecha.

Se lanza al salir cada edición y en un repaso diario. Sube solo lo que falta y no borra nada de MEGA.

Los números de más de un año se retiran de la web (`tools/retirar.mjs`) si su PDF ya está en MEGA. Siguen en el historial de git. Si falla, el periódico sale igual. Necesita los secretos `MEGA_EMAIL` y `MEGA_PASSWORD`, y la cuenta sin verificación en dos pasos. Para volver a subir una edición corregida: Actions › mega › Run workflow, con su fecha en `rehacer`.
