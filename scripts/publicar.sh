#!/usr/bin/env bash
# =============================================================================
# publicar.sh  ·  Sube el proyecto a GitHub y lo publica con GitHub Pages (gratis).
#
# Qué hace, en orden:
#   1. Configura tu identidad de git SOLO para este repositorio.
#   2. Revisa que no se vaya a subir ningún dato real (Excel, data/real, etc.).
#   3. Corre las pruebas (si tienes node).
#   4. Crea el commit (una "foto" del código con un mensaje).
#   5. Inicia sesión en GitHub si hace falta (se abre el navegador).
#   6. Crea el repositorio público en GitHub y sube el código.
#   7. Activa GitHub Pages y te muestra la dirección final.
#
# Uso:  bash scripts/publicar.sh
#       USUARIO=otro REPO=otro-nombre bash scripts/publicar.sh
# Seguro de repetir: si ya existe el repo, solo sube los cambios nuevos.
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

# gh se instala en ~/.local/bin (ver setup-mac.sh); así se encuentra aunque la Terminal sea nueva
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

USUARIO="${USUARIO:-cfelipe1984}"
REPO="${REPO:-app-conserjeria}"
# GitHub ofrece un correo "noreply" para no exponer tu correo real en repos públicos:
CORREO="${CORREO:-100006115+cfelipe1984@users.noreply.github.com}"

paso() { printf '\n\033[1;34m==> %s\033[0m\n' "$1"; }
falla() { printf '\033[1;31mERROR:\033[0m %s\n' "$1"; exit 1; }

command -v git >/dev/null || falla "falta git. Ejecuta primero: bash scripts/setup-mac.sh"
command -v gh  >/dev/null || falla "falta gh. Ejecuta primero: bash scripts/setup-mac.sh"

paso "1/7  Identidad de git (solo este repositorio)"
[ -d .git ] || git init -b main >/dev/null
git config user.name  "$USUARIO"
git config user.email "$CORREO"
echo "    $(git config user.name) <$(git config user.email)>"

paso "2/7  Revisión de seguridad (¿hay datos reales?)"
# Estos patrones nunca deben subirse: el repo es público.
PROHIBIDOS='(^|/)data/real/|\.xlsx?$|\.local\.|(^|/)\.env'
if git ls-files --cached --others --exclude-standard | grep -Eq "$PROHIBIDOS"; then
  git ls-files --cached --others --exclude-standard | grep -E "$PROHIBIDOS"
  falla "hay archivos que parecen datos reales. Muévelos a data/real/ (ignorada por git) y repite."
fi
echo "    OK: no hay planillas ni datos reales en lo que se va a subir."

paso "3/7  Pruebas"
if command -v node >/dev/null; then npm test --silent 2>&1 | grep -E '^# (tests|pass|fail)'; else echo "    (node no instalado: se omiten)"; fi

paso "4/7  Commit"
git add -A
if git diff --cached --quiet; then echo "    No hay cambios nuevos."; else
  git commit -q -m "${MENSAJE:-Actualiza la app de conserjería}"; echo "    Commit creado."; fi

paso "5/7  Sesión en GitHub"
if gh auth status >/dev/null 2>&1; then echo "    Ya hay sesión iniciada."; else
  echo "    Se abrirá el navegador. Copia el código que aparece, inicia sesión como $USUARIO y autoriza."
  gh auth login --hostname github.com --git-protocol https --web
fi
gh auth setup-git >/dev/null 2>&1 || true   # deja a git usar la sesión de gh para subir
CUENTA="$(gh api user --jq .login)"
[ "$CUENTA" = "$USUARIO" ] || falla "la sesión es de '$CUENTA' pero se esperaba '$USUARIO'. Ejecuta 'gh auth logout' y repite."

paso "6/7  Repositorio en GitHub"
if gh repo view "$USUARIO/$REPO" >/dev/null 2>&1; then
  echo "    $USUARIO/$REPO ya existe: se suben solo los cambios."
  git remote get-url origin >/dev/null 2>&1 || git remote add origin "https://github.com/$USUARIO/$REPO.git"
  git push -u origin main
else
  gh repo create "$USUARIO/$REPO" --public --source=. --remote=origin --push \
     --description "App web (PWA) para registrar paquetes en la conserjería de un condominio"
fi

paso "7/7  GitHub Pages"
if gh api "repos/$USUARIO/$REPO/pages" >/dev/null 2>&1; then echo "    Pages ya estaba activado."; else
  gh api -X POST "repos/$USUARIO/$REPO/pages" -f 'source[branch]=main' -f 'source[path]=/' >/dev/null
  echo "    Pages activado."
fi

URL="https://$USUARIO.github.io/$REPO/"
echo
echo "  Repositorio:  https://github.com/$USUARIO/$REPO"
echo "  App (tarda 1-2 min la primera vez):"
echo
echo "      $URL"
echo
echo "  En el celular: ábrela y usa 'Agregar a pantalla de inicio'."
