#!/usr/bin/env bash
# Archivo en MEGA de los datos de cada día y de las imágenes en su tamaño mayor. Solo lee; sube lo que falta y no borra nada.
# Uso: tools/archivo.sh RAIZ    RAIZ: la carpeta de MEGA, por ejemplo «/Cronica de Sion». Nada de esto va a Hemeroteca, que la ve el clan.
# - Datos diarios/AÑO/MES/datos FECHA.zip: cdsn-datos como estaba al acabar ese día (hora de Madrid), desde el 8-nov-2026.
# - Datos diarios/Contribuciones/AÑO/contribuciones FECHA.json: el resumen de la pestaña Contribuciones. Solo se puede guardar el mismo día.
# - Datos anuales/historial-eddn-AAAA.zip: el año entero sacado de EDDN (los originales de anual/).
# - Imagenes en grande/...: cada versión de cada imagen de cdsn-web, con la fecha en que se subió, y las fotos de las excursiones
#   como están en el catálogo GEC de EDAstro (CC BY-NC-SA 3.0).
set -euo pipefail
DIA="$1/Datos diarios"; IMG="$1/Imagenes en grande"; ANU="$1/Datos anuales"; PRIMERO=2026-11-08
CTB=${CTB:-https://cdsn.ortemedder-de7.workers.dev/resumen}
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT; SAL=$TMP/sal; mkdir -p "$SAL"
export TZ=Europe/Madrid; HOY=${HOY:-$(date +%F)}
mega-mkdir -p "$DIA" >/dev/null 2>&1 || true; mega-mkdir -p "$IMG" >/dev/null 2>&1 || true; mega-mkdir -p "$ANU" >/dev/null 2>&1 || true
mega-find "$DIA" --type=f > "$TMP/hay"; mega-find "$IMG" --type=f >> "$TMP/hay"; mega-find "$ANU" --type=f >> "$TMP/hay"
hay(){ grep -qF "/$1" "$TMP/hay"; }
trae(){ git clone -q --bare --single-branch --branch main "https://github.com/ortemedder/$1" "$TMP/$1.git"; }

# el año entero, como se sacó de EDDN
for f in anual/original/*.zip; do [ -f "$f" ] || continue; hay "${f##*/}" || { mkdir -p "$SAL/Datos anuales"; cp "$f" "$SAL/Datos anuales/"; }; done

# datos de cada día ya terminado
faltan=(); d=$PRIMERO; while [[ $d < $HOY ]]; do hay "datos $d.zip" || faltan+=("$d"); d=$(date -d "$d 12:00 + 1 day" +%F); done
if [ ${#faltan[@]} -gt 0 ]; then trae cdsn-datos; g=$TMP/cdsn-datos.git
  for d in "${faltan[@]}"; do c=$(git -C "$g" rev-list -1 --first-parent --before="$(date -d "$d 12:00 + 1 day" +%F)T00:00:00$(date -d "$d 23:59" +%:z)" main); [ -n "$c" ] || continue
    o="$SAL/Datos diarios/${d:0:4}/${d:5:2}"; mkdir -p "$o"; git -C "$g" archive --format=zip -o "$o/datos $d.zip" "$c"; done; fi

# contribuciones de hoy
if ! hay "contribuciones $HOY.json"; then o="$SAL/Datos diarios/Contribuciones/${HOY:0:4}"; mkdir -p "$o"; f="$o/contribuciones $HOY.json"
  if ! curl -fsSL --retry 3 --max-time 60 -o "$f" "$CTB" 2>/dev/null || ! node -e 'JSON.parse(fs.readFileSync(process.argv[1],"utf8"))' "$f" 2>/dev/null; then rm -f "$f"; echo "::warning::Hoy no se han podido leer las contribuciones; se vuelve a probar en la próxima pasada"; fi; fi

# imágenes de la web: todas las versiones que ha tenido cada una. Si hay versión -hd, la reducida no se guarda
trae cdsn-web; g=$TMP/cdsn-web.git; fecha=
while IFS= read -r l; do
  if [[ $l == @* ]]; then fecha=${l#@}; continue; fi
  [[ $l == :* ]] || continue
  f=${l#*$'\t'}; b=$(cut -d' ' -f4 <<<"$l"); case "${f,,}" in *.jpg|*.jpeg|*.png|*.webp|*.gif) ;; *) continue;; esac
  case $f in comunicados/*) k=Comunicados;; excursiones/*) k=Excursiones;; miembros/*) k=Miembros;; anuncio-*-hd.*) k=Carteles;;
    anuncio-*) git -C "$g" cat-file -e "main:${f%.*}-hd.${f##*.}" 2>/dev/null && continue; k=Carteles;; *) k=Web;; esac
  n=$(basename "$f"); n="${n%.*} ($fecha).${n##*.}"; o="$SAL/Imagenes en grande/$k"
  hay "$k/$n" && continue
  mkdir -p "$o"; if [ -e "$o/$n" ]; then n="${n%.*} ${b:0:6}.${n##*.}"; hay "$k/$n" && continue; fi
  git -C "$g" cat-file blob "$b" > "$o/$n"
done < <(git -C "$g" -c core.quotePath=false log main --reverse --no-renames --diff-filter=AM --raw --no-abbrev --format='@%cs')

# fotos de las excursiones, del catálogo GEC
curl -fsSL --retry 3 --max-time 60 -o "$TMP/exc" https://raw.githubusercontent.com/ortemedder/cdsn-datos/main/excursiones.txt
o="$SAL/Imagenes en grande/Excursiones del catalogo GEC"
for id in $(grep -oE '^url: *https://edastro\.com/gec/view/[0-9]+' "$TMP/exc" | grep -oE '[0-9]+$' | sort -un); do
  hay "gec-$id." && continue
  u=$(curl -fsSL --retry 2 --max-time 40 "https://edastro.com/gec/view/$id" 2>/dev/null | grep -oE '/poiphotos/poi/[0-9/]+\.(jpe?g|png|webp)' | head -1 || true)
  mkdir -p "$o"; if [ -z "$u" ] || ! curl -fsSL --retry 2 --max-time 60 -o "$o/gec-$id.${u##*.}" "https://edastro.com$u" 2>/dev/null; then rm -f "$o/gec-$id."*; echo "::warning::Sin foto del lugar $id de EDAstro"; fi
  sleep 1
done
if [ -d "$o" ] && ! hay "Excursiones del catalogo GEC/CREDITOS.txt"; then echo "Fotos del catálogo GEC de EDAstro, CC BY-NC-SA 3.0. El número de cada archivo es el del lugar: https://edastro.com/gec/view/NÚMERO (ahí está el autor)." > "$o/CREDITOS.txt"; fi

# subir, carpeta por carpeta, y comprobar
n=0; while IFS= read -r -d '' c; do mapfile -d '' -t F < <(find "$SAL/$c" -maxdepth 1 -type f -print0 | sort -z); [ ${#F[@]} -gt 0 ] || continue
  timeout 900 mega-put -c "${F[@]}" "$1/$c/" >/dev/null 2>&1 || { echo "::error::No se ha podido subir $c"; exit 1; }
  echo "Subido: $c, ${#F[@]} archivos"; n=$((n+${#F[@]})); done < <(cd "$SAL" && find . -mindepth 1 -type d -printf '%P\0' | sort -z)
mega-find "$DIA" --type=f > "$TMP/hay"; mega-find "$IMG" --type=f >> "$TMP/hay"; mega-find "$ANU" --type=f >> "$TMP/hay"; mal=0
while IFS= read -r f; do hay "$f" || { echo "::error::No aparece en MEGA: $f"; mal=1; }; done < <(cd "$SAL" && find . -type f -printf '%P\n')
echo "Archivo: $n subidos hoy; en MEGA hay $(grep -c '/datos ' "$TMP/hay" || true) días de datos, $(grep -c '/contribuciones ' "$TMP/hay" || true) de contribuciones y $(grep -c 'Imagenes en grande' "$TMP/hay" || true) imágenes"
exit $mal
