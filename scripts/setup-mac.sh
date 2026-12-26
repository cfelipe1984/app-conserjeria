#!/usr/bin/env bash
# =============================================================================
# setup-mac.sh  ·  Prepara un Mac "desde cero" para trabajar con este proyecto.
#
# Instala (solo si faltan):
#   1. Homebrew  -> el "instalador de programas" de la terminal en Mac.
#   2. git       -> guarda el historial de cambios del código.
#   3. gh        -> GitHub CLI: crea el repositorio y lo publica desde la terminal.
#   4. node      -> solo para correr las pruebas (npm test). La app NO lo necesita.
#
# Es seguro ejecutarlo varias veces: si algo ya está, lo salta.
# Uso:  bash scripts/setup-mac.sh
# =============================================================================
set -euo pipefail

paso() { printf '\n\033[1;34m==> %s\033[0m\n' "$1"; }
ok()   { printf '    \033[32m✔\033[0m %s\n' "$1"; }

paso "1/4  Homebrew"
if command -v brew >/dev/null 2>&1; then
  ok "ya instalado ($(brew --version | head -1))"
else
  echo "    Se instalará Homebrew. Te pedirá la contraseña de tu Mac (no se ve al escribir)."
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  # En Macs con chip Apple, brew queda en /opt/homebrew y hay que agregarlo al PATH:
  if [ -x /opt/homebrew/bin/brew ]; then
    eval "$(/opt/homebrew/bin/brew shellenv)"
    grep -q 'brew shellenv' "$HOME/.zprofile" 2>/dev/null || \
      echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> "$HOME/.zprofile"
  fi
fi

instalar() { # comando  paquete-brew  descripción
  if command -v "$1" >/dev/null 2>&1; then ok "$3 ya instalado"; else
    echo "    Instalando $3…"; brew install "$2"; ok "$3 instalado"; fi
}

paso "2/4  git";  instalar git git "git"
paso "3/4  GitHub CLI (gh)"; instalar gh gh "gh"
paso "4/4  Node.js (solo para las pruebas)"; instalar node node "node"

paso "Listo"
echo "    Siguiente paso:  bash scripts/probar-en-celular.sh   (para ver la app en tu teléfono)"
echo "    Luego:           bash scripts/publicar.sh            (para subirla a GitHub)"
