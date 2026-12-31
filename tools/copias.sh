#!/usr/bin/env bash
# Copia en MEGA de la web y de los datos del clan (repositorios públicos, solo se leen).
# Uso: tools/copias.sh LISTA CARPETA    LISTA: lo que ya hay en MEGA, un archivo por línea.
# - «REPO ID.zip»: cómo está el repositorio ahora, uno por edición semanal.
# - «Historial/REPO historial hasta FECHA.bundle»: los cambios de cada semana, de sábado a sábado. El primero los lleva todos.
#   Son trozos seguidos: juntos dan el historial entero sin repetirlo cada semana. Sube los que falten y no borra nada.
set -euo pipefail
LISTA=$1; COP=$2; PRIMERO=2026-12-26
cd "$(dirname "$0")/.."
ID=$(node -p "(JSON.parse(fs.readFileSync('ediciones/indice.json','utf8')).filter(x=>x.tipo=='S').at(-1)||{id:'inicial'}).id")
HOY=$(date -u +%F); TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
hay(){ grep -qF "/$1" "$LISTA"; }
sube(){ timeout 600 mega-put -c "$TMP/$1" "$2/" >/dev/null 2>&1 || { echo "::error::No se ha podido subir $1"; exit 1; }; echo "Subido: $1, $(du -h "$TMP/$1" | cut -f1)"; rm "$TMP/$1"; }
for r in cdsn-web cdsn-datos; do
  faltan=()
  for ((s=0;;s++)); do d=$(date -u -d "$PRIMERO + $((s*7)) days" +%F); [[ $d > $HOY ]] && break; hay "$r historial hasta $d.bundle" || faltan+=("$d"); done
  if hay "$r $ID.zip" && [ ${#faltan[@]} -eq 0 ]; then echo "Al día: $r"; continue; fi
  g="$TMP/$r.git"; git clone -q --bare --single-branch --branch main "https://github.com/ortemedder/$r" "$g"
  if ! hay "$r $ID.zip"; then git -C "$g" archive --format=zip -o "$TMP/$r $ID.zip" main; sube "$r $ID.zip" "$COP"; fi
  punta=$(git -C "$g" rev-parse main)
  corte(){ git -C "$g" rev-list -1 --first-parent --before="$1T00:00:00Z" "$punta"; }
  for d in ${faltan[@]+"${faltan[@]}"}; do
    a=$(corte "$d"); b=""; [ "$d" = "$PRIMERO" ] || b=$(corte "$(date -u -d "$d - 7 days" +%F)")
    if [ "$a" = "$b" ]; then echo "Sin cambios: $r, semana hasta $d"; continue; fi
    git -C "$g" update-ref refs/heads/main "$a"
    f="$r historial hasta $d.bundle"; git -C "$g" bundle create -q "$TMP/$f" main ${b:+"^$b"}; sube "$f" "$COP/Historial"
  done
done
