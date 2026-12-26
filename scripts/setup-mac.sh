#!/usr/bin/env bash
# =============================================================================
# setup-mac.sh  ·  Prepara un Mac "desde cero" para publicar este proyecto.
#
# Funciona en Macs con chip Apple (M1, M2…) y en Macs Intel (los más antiguos).
#
#   1. git  -> guarda el historial de cambios. En un Mac sin git, macOS ofrece
#              instalar las "Herramientas de línea de comandos" (gratis, de Apple).
#   2. gh   -> GitHub CLI: crea el repositorio y lo publica desde la terminal.
#              Se descarga directo de GitHub a ~/.local/bin (no pide contraseña
#              de administrador ni usa Homebrew, que ya no soporta Macs Intel).
#   3. node -> OPCIONAL, solo para correr las pruebas (npm test). La app no lo necesita.
#
# Es seguro ejecutarlo varias veces: si algo ya está, lo salta.
# Uso:  bash scripts/setup-mac.sh
# =============================================================================
set -euo pipefail

paso()  { printf '\n\033[1;34m==> %s\033[0m\n' "$1"; }
ok()    { printf '    \033[32m✔\033[0m %s\n' "$1"; }
aviso() { printf '    \033[33m!\033[0m %s\n' "$1"; }

BIN="$HOME/.local/bin"
mkdir -p "$BIN"
export PATH="$BIN:/opt/homebrew/bin:/usr/local/bin:$PATH"

ARQ="${ARQ:-$(uname -m)}"            # arm64 = chip Apple, x86_64 = Intel
case "$ARQ" in
  arm64)  GH_ARQ="arm64" ;;
  x86_64) GH_ARQ="amd64" ;;
  *) echo "Arquitectura no reconocida: $ARQ"; exit 1 ;;
esac

paso "Tu Mac"
echo "    macOS $(sw_vers -productVersion) · procesador: ${ARQ}"

# ---------------------------------------------------------------- 1. git
paso "1/3  git"
if xcode-select -p >/dev/null 2>&1 && command -v git >/dev/null 2>&1; then
  ok "ya instalado ($(git --version))"
else
  aviso "macOS va a abrir una ventana para instalar las 'Herramientas de línea de comandos'."
  aviso "Pulsa 'Instalar', acepta, espera a que termine (puede tardar varios minutos)."
  aviso "Cuando termine, vuelve a ejecutar:  bash scripts/setup-mac.sh"
  xcode-select --install 2>/dev/null || true
  exit 0
fi

# ---------------------------------------------------------------- 2. gh
paso "2/3  GitHub CLI (gh)"
MAC_MAJOR="$(sw_vers -productVersion | cut -d. -f1)"
if [ "${MAC_MAJOR}" -lt 11 ]; then
  # gh actual necesita macOS 11 o más nuevo; en uno anterior aborta apenas arranca.
  rm -rf "$HOME/.local/gh" "$BIN/gh"     # limpia una descarga anterior que no funcionaba
  aviso "Tu macOS ($(sw_vers -productVersion)) es anterior a macOS 11: 'gh' no funciona aquí."
  ok "no hay problema: publicar.sh usará un método alternativo con un token de GitHub."
elif command -v gh >/dev/null 2>&1 && gh --version >/dev/null 2>&1; then
  ok "ya instalado ($(gh --version | head -1))"
else
  echo "    Buscando la última versión para Mac ${GH_ARQ}…"
  API="https://api.github.com/repos/cli/cli/releases/latest"
  URL="$(curl -fsSL "$API" | grep -o "https://[^\"]*gh_[0-9.]*_macOS_${GH_ARQ}\.zip" | head -1 || true)"
  [ -n "$URL" ] || { aviso "No pude encontrar la descarga de gh. No es grave: publicar.sh usará un token."; exit 0; }
  TMP="$(mktemp -d)"
  echo "    Descargando $(basename "$URL")…"
  curl -fsSL "$URL" -o "$TMP/gh.zip"
  unzip -q "$TMP/gh.zip" -d "$TMP"
  rm -rf "$HOME/.local/gh"
  mv "$TMP"/gh_*_macOS_* "$HOME/.local/gh"
  ln -sf "$HOME/.local/gh/bin/gh" "$BIN/gh"
  rm -rf "$TMP"
  if gh --version >/dev/null 2>&1; then ok "instalado: $(gh --version | head -1)"; else
    rm -rf "$HOME/.local/gh" "$BIN/gh"
    aviso "gh se descargó pero no se puede ejecutar en este macOS."
    ok "no hay problema: publicar.sh usará un método alternativo con un token de GitHub."; fi
fi
# Para que 'gh' funcione en cualquier Terminal nueva:
if ! grep -qs '.local/bin' "$HOME/.zprofile"; then
  echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$HOME/.zprofile"
  ok "agregado ~/.local/bin al PATH (en ~/.zprofile)"
fi

# ---------------------------------------------------------------- 3. node (opcional)
paso "3/3  Node.js (opcional, solo para las pruebas)"
if command -v node >/dev/null 2>&1; then ok "ya instalado ($(node -v))"; else
  aviso "no instalado. No hace falta para publicar. Las pruebas (npm test) se omitirán."
fi

paso "Listo"
echo "    Siguiente:  bash scripts/probar-en-celular.sh   (ver la app en tu teléfono)"
echo "    Después:    bash scripts/publicar.sh            (subirla a GitHub)"
