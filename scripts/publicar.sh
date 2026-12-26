#!/usr/bin/env bash
# =============================================================================
# publicar.sh  ·  Sube el proyecto a GitHub y lo publica con GitHub Pages (gratis).
#
# Qué hace, en orden:
#   1. Configura tu identidad de git SOLO para este repositorio.
#   2. Revisa que no se vaya a subir ningún dato real (Excel, data/real, etc.).
#   3. Corre las pruebas (si tu Node es 20 o más nuevo; si no, las omite).
#   4. Crea el commit (una "foto" del código con un mensaje).
#   5. Inicia sesión en GitHub. Dos formas, el script elige solo:
#        - con "gh" (GitHub CLI), si está instalado y tu macOS lo soporta;
#        - con un TOKEN que pegas una vez (Macs antiguos, como macOS 10.15).
#   6. Crea el repositorio público y sube el código.
#   7. Activa GitHub Pages y te muestra la dirección final.
#
# Uso:  bash scripts/publicar.sh
#       MENSAJE="texto del cambio" bash scripts/publicar.sh
#       USUARIO=otro REPO=otro-nombre bash scripts/publicar.sh
#       SALTAR_PRUEBAS=1 bash scripts/publicar.sh
# Seguro de repetir: si el repo ya existe, solo sube los cambios nuevos.
# Compatible con el bash 3.2 que trae macOS.
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

# gh se instala en ~/.local/bin (ver setup-mac.sh); así se encuentra aunque la Terminal sea nueva
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

USUARIO="${USUARIO:-cfelipe1984}"
REPO="${REPO:-app-conserjeria}"
# GitHub ofrece un correo "noreply" para no exponer tu correo real en repos públicos:
CORREO="${CORREO:-100006115+cfelipe1984@users.noreply.github.com}"
# Estas dos solo se cambian para pruebas del propio script:
API_URL="${API_URL:-https://api.github.com}"
GIT_BASE="${GIT_BASE:-https://github.com}"

paso()  { printf '\n\033[1;34m==> %s\033[0m\n' "$1"; }
aviso() { printf '    \033[33m!\033[0m %s\n' "$1"; }
falla() { printf '\033[1;31mERROR:\033[0m %s\n' "$1"; exit 1; }

command -v git >/dev/null || falla "falta git. Ejecuta primero: bash scripts/setup-mac.sh"

# ¿Se puede usar gh? Solo si existe y el macOS es 11 o más nuevo (en 10.15 aborta).
MAC_MAJOR="$(sw_vers -productVersion 2>/dev/null | cut -d. -f1 || echo 0)"
USAR_GH=0
if command -v gh >/dev/null 2>&1 && [ "${MAC_MAJOR:-0}" -ge 11 ] && gh --version >/dev/null 2>&1; then USAR_GH=1; fi

# ---------------------------------------------------------------- 1
paso "1/7  Identidad de git (solo este repositorio)"
if [ ! -d .git ]; then git init -q; git symbolic-ref HEAD refs/heads/main; fi
git config user.name  "$USUARIO"
git config user.email "$CORREO"
echo "    $(git config user.name) <$(git config user.email)>"

# ---------------------------------------------------------------- 2
paso "2/7  Revisión de seguridad (¿hay datos reales?)"
# Estos patrones nunca deben subirse: el repo es público.
PROHIBIDOS='(^|/)data/real/|\.xlsx?$|\.local\.|(^|/)\.env'
if git ls-files --cached --others --exclude-standard | grep -Eq "$PROHIBIDOS"; then
  git ls-files --cached --others --exclude-standard | grep -E "$PROHIBIDOS"
  falla "hay archivos que parecen datos reales. Muévelos a data/real/ (ignorada por git) y repite."
fi
echo "    OK: no hay planillas ni datos reales en lo que se va a subir."

# ---------------------------------------------------------------- 3
paso "3/7  Pruebas"
NODE_MAJOR=0
if command -v node >/dev/null 2>&1; then NODE_MAJOR="$(node -v | sed 's/^v//' | cut -d. -f1)"; fi
if [ -n "${SALTAR_PRUEBAS:-}" ]; then
  aviso "omitidas (SALTAR_PRUEBAS)."
elif [ "$NODE_MAJOR" -lt 20 ]; then
  aviso "se omiten: necesitan Node 20 o más nuevo (tu versión: $(node -v 2>/dev/null || echo 'no instalado'))."
  aviso "No afecta a la app. Las pruebas ya pasaron antes de entregarte este proyecto."
else
  RESULTADO="$(npm test --silent 2>&1)" && PRUEBAS_OK=1 || PRUEBAS_OK=0
  printf '%s\n' "$RESULTADO" | grep -E '^# (tests|pass|fail)' || true
  [ "$PRUEBAS_OK" = "1" ] || falla "las pruebas fallan. Revisa con: npm test"
fi

# ---------------------------------------------------------------- 4
paso "4/7  Commit"
git add -A
if git diff --cached --quiet; then echo "    No hay cambios nuevos."; else
  git commit -q -m "${MENSAJE:-Actualiza la app de conserjería}"; echo "    Commit creado."; fi

# ---------------------------------------------------------------- 5-7 con gh
publicar_con_gh() {
  paso "5/7  Sesión en GitHub (gh)"
  if gh auth status >/dev/null 2>&1; then echo "    Ya hay sesión iniciada."; else
    echo "    Se abrirá el navegador. Copia el código que aparece, inicia sesión como $USUARIO y autoriza."
    gh auth login --hostname github.com --git-protocol https --web
  fi
  gh auth setup-git >/dev/null 2>&1 || true   # deja a git usar la sesión de gh para subir
  local cuenta; cuenta="$(gh api user --jq .login)"
  [ "$cuenta" = "$USUARIO" ] || falla "la sesión es de '$cuenta' pero se esperaba '$USUARIO'. Ejecuta 'gh auth logout' y repite."

  paso "6/7  Repositorio en GitHub"
  if gh repo view "$USUARIO/$REPO" >/dev/null 2>&1; then
    echo "    $USUARIO/$REPO ya existe: se suben solo los cambios."
    git remote get-url origin >/dev/null 2>&1 || git remote add origin "$GIT_BASE/$USUARIO/$REPO.git"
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
}

# ---------------------------------------------------------------- 5-7 con token
publicar_con_token() {
  paso "5/7  Sesión en GitHub (token)"
  cat <<EOF
    Tu Mac (macOS $(sw_vers -productVersion 2>/dev/null)) no puede usar 'gh', así que se usa un TOKEN:
    una contraseña temporal, creada por ti, que solo sirve para este trabajo.

    Créalo así (1 minuto):
      1. En el navegador, con la cuenta $USUARIO, abre:  https://github.com/settings/tokens/new
      2. Note:        publicar app-conserjeria
         Expiration:  7 days            (se desactiva solo)
         Marca SOLO la casilla:  repo
      3. Pulsa "Generate token" y copia el que empieza con  ghp_
    El token no se guarda en ningún archivo. Cuando termines puedes borrarlo en esa misma página.

EOF
  local TOKEN=""
  read -r -s -p "    Pega el token aquí (no se ve al pegar) y pulsa Enter: " TOKEN; echo
  [ -n "$TOKEN" ] || falla "no pegaste ningún token."

  # api MÉTODO RUTA [JSON]  ->  deja el cuerpo en $CUERPO y el código HTTP en $CODIGO.
  # (No se usa dentro de $(...) para que las variables sobrevivan.)
  CUERPO=""; CODIGO=""
  api() {
    local out
    if [ -n "${3:-}" ]; then
      out="$(curl -sS -w '\n%{http_code}' -X "$1" "$API_URL$2" -H "Authorization: Bearer $TOKEN" \
        -H "Accept: application/vnd.github+json" -d "$3")" || falla "no pude conectar con GitHub. ¿Tienes internet?"
    else
      out="$(curl -sS -w '\n%{http_code}' -X "$1" "$API_URL$2" -H "Authorization: Bearer $TOKEN" \
        -H "Accept: application/vnd.github+json")" || falla "no pude conectar con GitHub. ¿Tienes internet?"
    fi
    CODIGO="$(printf '%s\n' "$out" | tail -n1)"
    CUERPO="$(printf '%s\n' "$out" | sed '$d')"
  }

  local cuenta
  api GET /user
  [ "$CODIGO" = "200" ] || falla "GitHub rechazó el token (código $CODIGO). Revisa que lo copiaste completo y que no venció."
  cuenta="$(printf '%s' "$CUERPO" | sed -n 's/.*"login": *"\([^"]*\)".*/\1/p' | head -1)"
  [ "$cuenta" = "$USUARIO" ] || falla "el token es de '$cuenta' pero se esperaba '$USUARIO'."
  echo "    Sesión correcta como $cuenta."

  paso "6/7  Repositorio en GitHub"
  api GET "/repos/$USUARIO/$REPO"
  if [ "$CODIGO" = "200" ]; then
    echo "    $USUARIO/$REPO ya existe: se suben solo los cambios."
  elif [ "$CODIGO" = "404" ]; then
    api POST /user/repos "{\"name\":\"$REPO\",\"description\":\"App web (PWA) para registrar paquetes en la conserjería de un condominio\",\"private\":false}"
    [ "$CODIGO" = "201" ] || falla "no se pudo crear el repositorio (código $CODIGO)."
    echo "    Repositorio creado."
  else
    falla "respuesta inesperada de GitHub (código $CODIGO)."
  fi
  git remote get-url origin >/dev/null 2>&1 && git remote set-url origin "$GIT_BASE/$USUARIO/$REPO.git" \
    || git remote add origin "$GIT_BASE/$USUARIO/$REPO.git"
  # El token viaja solo en este comando (cabecera temporal); no queda en la URL ni en la configuración de git.
  local AUTH; AUTH="$(printf '%s:%s' "$USUARIO" "$TOKEN" | base64 | tr -d '\n')"
  git -c "http.extraheader=Authorization: Basic $AUTH" push -u origin main

  paso "7/7  GitHub Pages"
  api POST "/repos/$USUARIO/$REPO/pages" '{"source":{"branch":"main","path":"/"}}'
  case "$CODIGO" in
    201) echo "    Pages activado." ;;
    409) echo "    Pages ya estaba activado." ;;
    *)   aviso "no pude activar Pages automáticamente (código $CODIGO)."
         aviso "Hazlo a mano: https://github.com/$USUARIO/$REPO/settings/pages → Source: 'Deploy from a branch' → main → / (root) → Save." ;;
  esac
  TOKEN=""
  echo
  echo "    Recomendado: borra el token en https://github.com/settings/tokens (ya no lo necesitas)."
}

if [ "$USAR_GH" = "1" ]; then publicar_con_gh; else publicar_con_token; fi

URL="https://$USUARIO.github.io/$REPO/"
echo
echo "  Repositorio:  https://github.com/$USUARIO/$REPO"
echo "  App (tarda 1-2 min la primera vez):"
echo
echo "      $URL"
echo
echo "  En el celular: ábrela y usa 'Agregar a pantalla de inicio'."
