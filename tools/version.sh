#!/bin/bash
# Pone el número de versión en la web. Sube solo: cuenta los cambios de las páginas, los estilos y los programas; las ediciones no cuentan.
# El número va también en la dirección de cada archivo, para que el navegador no mezcle uno viejo con uno nuevo.
set -euo pipefail
n=$(git rev-list --count HEAD -- index.html creditos.html papel.css papel.js semanal.css semanal.js qr.js app.js)
sed -i -E "s#(<span id=\"ver\"[^>]*>)#\1v1.$n#; s#(href|src)=\"([a-z]+\.(css|js))\"#\1=\"\2?v=$n\"#g" "$1"
grep -q ">v1.$n<" "$1" || { echo "::error::No se ha puesto la versión"; exit 1; }
echo "Versión v1.$n"
