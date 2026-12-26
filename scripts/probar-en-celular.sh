#!/usr/bin/env bash
# =============================================================================
# probar-en-celular.sh  ·  Muestra la app en tu teléfono, sin subir nada a internet.
#
# Qué hace: levanta un "servidor web" en tu Mac (python3 viene con macOS) que
# reparte los archivos de esta carpeta. Tu celular, conectado a la MISMA WiFi,
# los pide a la IP de tu Mac.
#
# Limitación: es http (no https), así que se puede USAR pero no INSTALAR como app.
# Para instalarla hay que publicarla (scripts/publicar.sh), que da https gratis.
#
# Uso:  bash scripts/probar-en-celular.sh          (Ctrl+C para detener)
#       PUERTO=9000 bash scripts/probar-en-celular.sh
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

PUERTO="${PUERTO:-8080}"

# Busca la IP del Mac en la WiFi (en0 suele ser WiFi; en1 en algunos modelos)
IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
[ -n "$IP" ] || { echo "No encuentro tu IP. ¿Estás conectado a la WiFi?"; exit 1; }

if lsof -iTCP:"$PUERTO" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "El puerto $PUERTO ya está en uso. Prueba con: PUERTO=9000 bash scripts/probar-en-celular.sh"
  exit 1
fi

URL="http://$IP:$PUERTO"
echo
echo "  Abre esto en el navegador de tu celular (misma WiFi):"
echo
echo "      $URL"
echo
echo "  PIN de prueba: 1234.   Para detener: Ctrl+C"
echo
# Si tienes qrencode (brew install qrencode) muestra un código QR para escanear.
if command -v qrencode >/dev/null 2>&1; then qrencode -t ANSIUTF8 "$URL"; echo; fi

exec python3 -m http.server "$PUERTO" --bind 0.0.0.0
