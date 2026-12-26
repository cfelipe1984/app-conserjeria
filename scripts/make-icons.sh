#!/usr/bin/env bash
# Genera los íconos PNG de la app a partir de los SVG, usando Google Chrome en modo headless.
# Uso: bash scripts/make-icons.sh
set -euo pipefail
cd "$(dirname "$0")/.."

CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
[ -x "$CHROME" ] || { echo "No encuentro Chrome en: $CHROME (define CHROME=/ruta/al/binario)"; exit 1; }

render() { # svg  salida  tamaño
  local tmp; tmp="$(mktemp -t icono).html"
  printf '<style>html,body{margin:0;background:transparent}img{display:block;width:%spx;height:%spx}</style><img src="file://%s/%s">' \
    "$3" "$3" "$PWD" "$1" > "$tmp"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 \
    --window-size="$3,$3" --screenshot="$PWD/$2" "file://$tmp" >/dev/null 2>&1
  rm -f "$tmp"
  echo "  $2"
}

render icons/icon.svg           icons/icon-192.png          192
render icons/icon.svg           icons/icon-512.png          512
render icons/icon-maskable.svg  icons/icon-maskable-512.png 512
render icons/icon-maskable.svg  icons/apple-touch-icon.png  180
cp icons/icon.svg icons/favicon.svg
echo "Listo."
