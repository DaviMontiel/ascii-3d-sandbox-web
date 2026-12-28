#!/usr/bin/env bash
#
# Publica SINGULARITY como web estática en GitHub Pages.
#
# Uso (desde Git Bash en Windows, o cualquier bash), en la carpeta del juego:
#   ./deploy-gh-pages.sh             Compila, valida y publica directamente.
#   ./deploy-gh-pages.sh --dry-run   Compila y valida. No publica ni contacta con el repositorio.
#   ./deploy-gh-pages.sh --yes       Aceptado por compatibilidad: publicar ya no pide
#                                    confirmación interactiva.
#   ./deploy-gh-pages.sh --help      Muestra esta ayuda.
#
# Configuración (variables de entorno; valor por defecto entre paréntesis):
#   SINGULARITY_PAGES_REPO_URL    Repositorio de publicación (https://github.com/DaviMontiel/singularity-web-dist.git)
#   SINGULARITY_PAGES_REPO_NAME   Nombre del repositorio (se deduce de la URL; si se indica,
#                                  debe coincidir con ella)
#   SINGULARITY_PAGES_BRANCH      Rama de publicación (master)
#   SINGULARITY_PAGES_BASE_HREF   base-href: "auto" para /<nombre-del-repositorio>/ o
#                                  /<identificador>/ sin repositorio, "/" para dominio propio o
#                                  repositorio <usuario>.github.io, y "relative" para una salida
#                                  con rutas relativas ("auto")
#   SINGULARITY_PAGES_EXTRA_EXTENSIONS
#                                  Extensiones adicionales permitidas en la salida, separadas
#                                  por espacios (por ejemplo: "glb ktx2")
#   SINGULARITY_PAGES_ALLOW_FOREIGN_BRANCH
#                                  Con valor 1, permite sobrescribir una rama cuyo último commit
#                                  no es un despliegue anterior de este juego.
#
# Las variables GH_PAGES_* de otros proyectos se ignoran a propósito.
#
# ATENCIÓN: publicar sustituye TODO el contenido de la rama de destino (git push --force).
# El script no guarda ni necesita credenciales: usa las que tenga configuradas git.
#

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SCRIPT_PATH="$SCRIPT_DIR/$(basename "$0")"

cd "$SCRIPT_DIR"

# ---------------------------------------------------------------------------
# Configuración
# ---------------------------------------------------------------------------

GAME_ID="ascii-3d-sandbox"
GAME_NAME="ASCII 3D SANDBOX"
ENV_PREFIX="ASCII_3D_SANDBOX"
BUILD_TOOL="angular"
DEFAULT_REPO_URL="https://github.com/DaviMontiel/ascii-3d-sandbox-web-dist.git"
DEFAULT_BRANCH="master"
DEFAULT_BASE_HREF="auto"
DEFAULT_EXTRA_EXTENSIONS=""
NOTICE="Web estática de Angular + Three.js + WebGL. El repositorio ascii-3d-sandbox-web-dist debe existir y GitHub Pages estar activado en master; publicar lo sobrescribe con push --force."

# Carpeta de salida de este script. No es la de "npm run build": se compila aparte para no
# mezclar la salida normal de producción con la que se publica.
OUT_DIR="dist/gh-pages"

# Todo commit de despliegue empieza así. Sirve para reconocer un despliegue anterior
# de este juego en la rama de destino antes de sobrescribirla.
DEPLOY_SUBJECT_PREFIX="Deploy $GAME_NAME "

# Nombres de las variables de entorno de este juego, para no compartirlas con otro juego.
REPO_URL_VAR="${ENV_PREFIX}_PAGES_REPO_URL"
REPO_NAME_VAR="${ENV_PREFIX}_PAGES_REPO_NAME"
BRANCH_VAR="${ENV_PREFIX}_PAGES_BRANCH"
BASE_HREF_VAR="${ENV_PREFIX}_PAGES_BASE_HREF"
EXTRA_EXTENSIONS_VAR="${ENV_PREFIX}_PAGES_EXTRA_EXTENSIONS"
ALLOW_FOREIGN_BRANCH_VAR="${ENV_PREFIX}_PAGES_ALLOW_FOREIGN_BRANCH"

# Valores por defecto y variables de entorno (indirección: "$REPO_URL_VAR" → valor).
REPO_URL="${!REPO_URL_VAR:-$DEFAULT_REPO_URL}"
BRANCH="${!BRANCH_VAR:-$DEFAULT_BRANCH}"
BASE_HREF="${!BASE_HREF_VAR:-$DEFAULT_BASE_HREF}"
EXTRA_EXTENSIONS="${!EXTRA_EXTENSIONS_VAR:-$DEFAULT_EXTRA_EXTENSIONS}"
ALLOW_FOREIGN_BRANCH="${!ALLOW_FOREIGN_BRANCH_VAR:-}"

# Extensiones de archivo que se esperan en una web estática del juego.
ALLOWED_EXTENSIONS=(html js mjs css json webmanifest txt svg png jpg jpeg webp avif gif ico
  woff woff2 ttf otf mp3 ogg wav m4a webm mp4 wasm)

# Archivos sin extensión que GitHub Pages utiliza.
ALLOWED_NAMES=(.nojekyll CNAME)

# ---------------------------------------------------------------------------
# Utilidades
# ---------------------------------------------------------------------------

fail() {
  echo "✗ $*" >&2
  exit 1
}

step() {
  echo "→ $*"
}

ok() {
  echo "  ✓ $*"
}

warn() {
  echo "! $*" >&2
}

usage() {
  sed -n '2,/^$/p' "$SCRIPT_PATH" | sed -E 's/^# ?//'
}

# Deja una URL de repositorio en una forma comparable (sin protocolo, credenciales, .git ni mayúsculas).
normalize_repo_url() {
  printf '%s' "$1" \
    | sed -E 's#^git@([^:]+):#\1/#; s#^[a-zA-Z]+://##; s#^[^@/]+@##; s#/+$##; s#\.git$##; s#/+$##' \
    | tr '[:upper:]' '[:lower:]'
}

# Oculta credenciales incrustadas en una URL antes de mostrarla.
mask_url() {
  printf '%s' "$1" | sed -E 's#://[^@/]+@#://***@#'
}

# ---------------------------------------------------------------------------
# Argumentos
# ---------------------------------------------------------------------------

ASSUME_YES="no"
DRY_RUN="no"

for arg in "$@"; do
  case "$arg" in
    --yes) ASSUME_YES="yes" ;;
    --dry-run) DRY_RUN="yes" ;;
    -h | --help)
      usage
      exit 0
      ;;
    *) fail "Argumento no reconocido: $arg (usa --help)." ;;
  esac
done

# ---------------------------------------------------------------------------
# Comprobaciones previas
# ---------------------------------------------------------------------------

command -v node >/dev/null || fail "No se encuentra node."
command -v npm >/dev/null || fail "No se encuentra npm."
command -v git >/dev/null || fail "No se encuentra git."

# Un GIT_DIR o GIT_WORK_TREE heredado del entorno haría que git trabajase sobre otro repositorio.
# shellcheck disable=SC2046
unset $(git rev-parse --local-env-vars)

[ -f package.json ] || fail "No se encuentra package.json junto al script."

case "$BUILD_TOOL" in
  angular) [ -f angular.json ] || fail "No se encuentra angular.json junto al script." ;;
  vite) ;;
  *) fail "BUILD_TOOL no válido en este script: $BUILD_TOOL (debe ser angular o vite)." ;;
esac

# Nombre del repositorio, deducido de la URL de publicación.
REPO_NAME=""
if [ -n "$REPO_URL" ]; then
  URL_REPO_NAME="$(basename "${REPO_URL%/}")"
  REPO_NAME="${URL_REPO_NAME%.git}"
  [ -n "$REPO_NAME" ] || fail "No se puede deducir el nombre del repositorio de $(mask_url "$REPO_URL")."
  CONFIGURED_REPO_NAME="${!REPO_NAME_VAR:-}"
  if [ -n "$CONFIGURED_REPO_NAME" ] && [ "$CONFIGURED_REPO_NAME" != "$REPO_NAME" ]; then
    fail "Se ha indicado $REPO_NAME_VAR=$CONFIGURED_REPO_NAME, pero la URL apunta a '$REPO_NAME'. Corrige uno de los dos."
  fi
fi

if [ "$BASE_HREF" = "auto" ]; then
  if [ -n "$REPO_NAME" ]; then
    BASE_HREF="/$REPO_NAME/"
  else
    BASE_HREF="/$GAME_ID/"
  fi
fi

case "$BASE_HREF" in
  "/" | relative) ;;
  *)
    if [ -n "$REPO_NAME" ] && [ "$BASE_HREF" = "/$REPO_NAME/" ]; then
      :
    elif [ -z "$REPO_NAME" ] && [ "$BASE_HREF" = "/$GAME_ID/" ]; then
      :
    else
      fail "El base-href ($BASE_HREF) debe ser auto, /, relative o /<nombre-del-repositorio>/."
    fi
    ;;
esac

if [ "$BUILD_TOOL" = "angular" ] && [ "$BASE_HREF" = "relative" ]; then
  fail "Un proyecto Angular no admite base-href relativo: usa auto, / o /<repositorio>/."
fi

git check-ref-format --branch "$BRANCH" >/dev/null 2>&1 \
  || fail "Nombre de rama no válido: $BRANCH"

# Extensiones adicionales: sin punto inicial y en minúsculas.
set -f
for extension in $EXTRA_EXTENSIONS; do
  extension="$(printf '%s' "${extension#.}" | tr '[:upper:]' '[:lower:]')"
  case "$extension" in
    '' | *[!a-z0-9]*) fail "Extensión adicional no válida en $EXTRA_EXTENSIONS_VAR: $extension" ;;
  esac
  ALLOWED_EXTENSIONS+=("$extension")
done
set +f

# Nunca publicar sobre el repositorio del código fuente: el push --force lo borraría.
if [ -n "$REPO_URL" ]; then
  NORMALIZED_REPO_URL="$(normalize_repo_url "$REPO_URL")"
  SOURCE_REMOTES="$(git config --get-regexp '^remote\..*\.(url|pushurl)$' 2>/dev/null | sed -E 's/^[^ ]+ //' || true)"

  while IFS= read -r source_remote; do
    [ -n "$source_remote" ] || continue
    if [ "$(normalize_repo_url "$source_remote")" = "$NORMALIZED_REPO_URL" ]; then
      fail "El repositorio de publicación es un remoto del código fuente ($(mask_url "$source_remote")). No se publica."
    fi
  done <<<"$SOURCE_REMOTES"
fi

SOURCE_REVISION="$(git rev-parse --short HEAD 2>/dev/null || echo 'sin-git')"

# URL final.
OWNER=""
if [ -n "$REPO_URL" ]; then
  OWNER="$(printf '%s' "$REPO_URL" \
    | sed -E 's#^([a-zA-Z]+://)?([^@/]+@)?[Gg][Ii][Tt][Hh][Uu][Bb]\.[Cc][Oo][Mm][:/]([^/]+)/.*$#\3#')"
  [ "$OWNER" != "$REPO_URL" ] || OWNER=""
fi

if [ -z "$OWNER" ]; then
  FINAL_URL="(sin repositorio de publicación configurado)"
elif [ "$BASE_HREF" = "/" ]; then
  FINAL_URL="https://${OWNER}.github.io/ (solo si el repositorio es ${OWNER}.github.io o usa dominio propio)"
elif [ "$BASE_HREF" = "relative" ]; then
  FINAL_URL="https://${OWNER}.github.io/${REPO_NAME}/ (rutas relativas)"
else
  FINAL_URL="https://${OWNER}.github.io${BASE_HREF}"
fi

echo
echo "=========================================="
if [ "$DRY_RUN" = "yes" ]; then
  echo "  $GAME_NAME · VALIDACIÓN (no se publica)"
else
  echo "  $GAME_NAME · DESPLIEGUE EN GITHUB PAGES"
fi
echo "=========================================="
echo
echo "Repositorio: $(mask_url "${REPO_URL:-no configurado}")"
echo "Rama:        $BRANCH"
echo "Base-href:   $BASE_HREF"
echo "URL final:   $FINAL_URL"
echo "Fuente:      $SOURCE_REVISION"
echo

if [ -n "$NOTICE" ]; then
  echo "AVISO: $NOTICE"
  echo
fi

if [ -n "${GH_PAGES_REPO_URL:-}${GH_PAGES_REPO_NAME:-}${GH_PAGES_BRANCH:-}${GH_PAGES_BASE_HREF:-}" ]; then
  echo "Nota: hay variables GH_PAGES_* definidas en el entorno. Son de otro proyecto y se ignoran."
  echo
fi

if [ "$DRY_RUN" != "yes" ] && [ -z "$REPO_URL" ]; then
  fail "No hay repositorio de publicación configurado. Define $REPO_URL_VAR=https://github.com/<usuario>/<repositorio>.git (o edita DEFAULT_REPO_URL en este script). No se ha publicado nada."
fi

WORK_DIR=""
cleanup() {
  if [ -n "$WORK_DIR" ]; then
    rm -rf "$WORK_DIR"
  fi
}
trap cleanup EXIT

if [ "$DRY_RUN" != "yes" ]; then
  echo "ATENCIÓN: se sustituirá TODO el contenido de la rama"
  echo "'$BRANCH' de ese repositorio mediante push --force."
  echo

  # Publicar es la acción que se pide al ejecutar el script sin --dry-run, así que no hay
  # confirmación interactiva: en Windows, teclear el nombre podía llegar con un \r y cancelar
  # el despliegue. Las guardas siguientes se mantienen: el repositorio debe existir y la rama
  # solo se sobrescribe si su último commit es un despliegue anterior de este juego.
  echo "Se publica en el destino mostrado (sin confirmación interactiva)."

  WORK_DIR="$(mktemp -d)"

  # Fallar pronto, antes de compilar, si el repositorio no existe o no hay acceso.
  step "Comprobando el repositorio de publicación..."
  REMOTE_BRANCH="$(git ls-remote --heads "$REPO_URL" "refs/heads/$BRANCH")" \
    || fail "No se puede acceder a $(mask_url "$REPO_URL"). Comprueba que existe y que tienes permisos."

  if [ -z "$REMOTE_BRANCH" ]; then
    echo "  La rama '$BRANCH' todavía no existe: será la primera publicación."
  else
    # La rama existe: solo se sobrescribe si su contenido es un despliegue anterior de este juego.
    git init -q "$WORK_DIR/check"
    git -C "$WORK_DIR/check" fetch -q --depth=1 "$REPO_URL" "refs/heads/$BRANCH" \
      || fail "No se puede leer la rama '$BRANCH' de $(mask_url "$REPO_URL")."
    REMOTE_SUBJECT="$(git -C "$WORK_DIR/check" log -1 --format=%s FETCH_HEAD)"

    case "$REMOTE_SUBJECT" in
      "$DEPLOY_SUBJECT_PREFIX"*)
        echo "  Último contenido publicado: $REMOTE_SUBJECT"
        ;;
      *)
        echo "  Último commit de la rama: $REMOTE_SUBJECT" >&2
        if [ "$ALLOW_FOREIGN_BRANCH" = "1" ]; then
          echo "  AVISO: no es un despliegue de $GAME_NAME. Se continúa por $ALLOW_FOREIGN_BRANCH_VAR=1." >&2
        else
          fail "La rama '$BRANCH' contiene algo que no es un despliegue anterior de $GAME_NAME. No se sobrescribe. Si es correcto, repite con $ALLOW_FOREIGN_BRANCH_VAR=1."
        fi
        ;;
    esac
  fi
fi

# ---------------------------------------------------------------------------
# Compilación
# ---------------------------------------------------------------------------

echo
step "Limpiando $OUT_DIR..."
rm -rf "$OUT_DIR"

if [ ! -d node_modules ]; then
  step "Instalando dependencias (npm ci)..."
  npm ci
fi

case "$BUILD_TOOL" in
  angular)
    NG_CLI="node_modules/@angular/cli/bin/ng.js"
    [ -f "$NG_CLI" ] || fail "No se encuentra Angular CLI en node_modules. Ejecuta 'npm ci'."

    step "Compilando en producción..."
    # MSYS_NO_PATHCONV / MSYS2_ARG_CONV_EXCL: evitan que Git Bash convierta el base-href
    # en una ruta de Windows.
    MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*' node "$NG_CLI" build \
      --configuration production \
      --base-href="$BASE_HREF" \
      --output-path="$OUT_DIR"
    ;;
  vite)
    VITE_BIN="node_modules/vite/bin/vite.js"
    [ -f "$VITE_BIN" ] || fail "No se encuentra Vite en node_modules. Ejecuta 'npm ci'."

    VITE_BASE="$BASE_HREF"
    [ "$VITE_BASE" = "relative" ] && VITE_BASE="./"

    step "Compilando en producción (base $VITE_BASE)..."
    node "$VITE_BIN" build --base="$VITE_BASE" --outDir "$OUT_DIR" --emptyOutDir
    ;;
esac

# Detectar la carpeta de salida real (cambia según la versión y la configuración del proyecto).
OUT=""

for candidate_dir in "$OUT_DIR/browser" "$OUT_DIR"; do
  if [ -f "$candidate_dir/index.html" ]; then
    OUT="$candidate_dir"
    break
  fi
done

[ -n "$OUT" ] || fail "No se encuentra index.html en la salida de la compilación ($OUT_DIR)."

step "Salida detectada: $OUT"

# ---------------------------------------------------------------------------
# Preparación para GitHub Pages
# ---------------------------------------------------------------------------

step "Preparando archivos para GitHub Pages..."

# Fallback para rutas internas de la aplicación.
cp "$OUT/index.html" "$OUT/404.html"

# Evitar el procesamiento con Jekyll.
touch "$OUT/.nojekyll"

# Avisos de licencia de las dependencias (Angular los genera fuera de la carpeta publicada).
if [ "$OUT" != "$OUT_DIR" ] && [ -f "$OUT_DIR/3rdpartylicenses.txt" ]; then
  cp "$OUT_DIR/3rdpartylicenses.txt" "$OUT/3rdpartylicenses.txt"
fi

# ---------------------------------------------------------------------------
# Validación de la salida
# ---------------------------------------------------------------------------

step "Validando la salida..."

if [ "$BUILD_TOOL" = "angular" ]; then
  grep -qF "<base href=\"$BASE_HREF\"" "$OUT/index.html" \
    || fail "El index.html no tiene el base-href esperado ($BASE_HREF)."
else
  if grep -qE '(src|href)="/' "$OUT/index.html"; then
    fail "El index.html usa rutas absolutas y no funcionará bajo un subdirectorio."
  fi
fi

[ -n "$(find "$OUT" -type f -name '*.js' -print -quit)" ] \
  || fail "La salida no contiene ningún archivo JavaScript."

# Recursos referenciados desde index.html: deben existir y ser relativos al base-href.
REFERENCES="$(grep -oE "(src|href)=(\"[^\"]+\"|'[^']+')" "$OUT/index.html" \
  | sed -E "s/^(src|href)=[\"']//; s/[\"']\$//" || true)"

while IFS= read -r reference; do
  [ -n "$reference" ] || continue
  case "$reference" in
    "$BASE_HREF" | http://* | https://* | //* | data:* | mailto:* | tel:* | \#*) continue ;;
  esac
  if [ "$BASE_HREF" != "relative" ] && [ "${reference#/}" != "$reference" ] && [ "$reference" != "$BASE_HREF" ]; then
    fail "index.html referencia una ruta absoluta ($reference) que no funcionará bajo $BASE_HREF."
  fi
  [ -e "$OUT/${reference%%[?#]*}" ] || fail "index.html referencia un archivo que no existe en la salida: $reference"
done <<<"$REFERENCES"

# Enlaces simbólicos y archivos especiales: git los publicaría sin que nada los haya validado.
SPECIAL="$(find "$OUT" ! -type f ! -type d)"

if [ -n "$SPECIAL" ]; then
  echo "$SPECIAL" >&2
  fail "La salida contiene enlaces simbólicos o archivos especiales. No se publica."
fi

# Archivos que nunca deben publicarse.
FORBIDDEN="$(find "$OUT" \( \
  -name '.git' -o -name 'node_modules' -o -name '.env' -o -name '.env.*' -o -name '.npmrc' \
  -o -iname '*.pem' -o -iname '*.key' -o -iname '*.p12' -o -iname '*.pfx' \
  -o -iname 'id_rsa*' -o -iname 'id_ed25519*' \
  -o -iname '*.map' -o -iname '*.log' \
  -o -name 'package.json' -o -name 'package-lock.json' -o -name 'angular.json' -o -name 'tsconfig*.json' \
  \) -print)"

if [ -n "$FORBIDDEN" ]; then
  echo "$FORBIDDEN" >&2
  fail "La salida contiene archivos privados o no destinados a distribución. No se publica."
fi

# Archivos inesperados: cualquiera cuya extensión o nombre no esté en las listas permitidas.
EXPECTED_FILTER=()

for extension in "${ALLOWED_EXTENSIONS[@]}"; do
  EXPECTED_FILTER+=(! -iname "*.$extension")
done

for name in "${ALLOWED_NAMES[@]}"; do
  EXPECTED_FILTER+=(! -name "$name")
done

UNEXPECTED="$(find "$OUT" -type f "${EXPECTED_FILTER[@]}")"

if [ -n "$UNEXPECTED" ]; then
  echo "$UNEXPECTED" >&2
  fail "La salida contiene archivos de tipos inesperados. Revisa su origen o añade la extensión a $EXTRA_EXTENSIONS_VAR. No se publica."
fi

# Credenciales incrustadas en el contenido (también en archivos binarios).
SECRET_PATTERN='-----BEGIN [A-Z ]*PRIVATE KEY( BLOCK)?-----|gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{50,}|A[KS]IA[0-9A-Z]{16}|xox[abprs]-[A-Za-z0-9-]{10,}|sk_live_[A-Za-z0-9]{16,}|npm_[A-Za-z0-9]{36}'

set +e
LEAKS="$(LC_ALL=C grep -rlaE -e "$SECRET_PATTERN" "$OUT")"
LEAKS_STATUS=$?
set -e

[ "$LEAKS_STATUS" -le 1 ] || fail "No se ha podido revisar la salida en busca de credenciales. No se publica."

if [ -n "$LEAKS" ]; then
  echo "$LEAKS" >&2
  fail "La salida contiene lo que parecen credenciales. No se publica."
fi

FILE_COUNT="$(find "$OUT" -type f | wc -l | tr -d ' ')"
TOTAL_SIZE="$(du -sh "$OUT" | cut -f1)"

ok "Salida válida: $FILE_COUNT archivos, $TOTAL_SIZE."
echo "  La validación no distingue un archivo privado con extensión permitida (.json, .txt...):"
echo "  revisa la lista si has añadido recursos nuevos."
find "$OUT" -type f | sed -E "s#^$OUT/#    #" | sort

if [ "$DRY_RUN" = "yes" ]; then
  echo
  echo "=========================================="
  echo "  VALIDACIÓN COMPLETADA · NADA PUBLICADO"
  echo "=========================================="
  echo
  echo "Contenido listo en: $OUT"
  echo
  exit 0
fi

# ---------------------------------------------------------------------------
# Publicación
# ---------------------------------------------------------------------------

echo
step "Publicando en $(mask_url "$REPO_URL") ($BRANCH)..."

# Se publica desde una copia temporal para no dejar un repositorio git dentro de dist.
PUBLISH_DIR="$WORK_DIR/publish"
mkdir -p "$PUBLISH_DIR" "$WORK_DIR/no-hooks"

cp -R "$OUT"/. "$PUBLISH_DIR"/

(
  cd "$PUBLISH_DIR"

  git init -q

  # -f: publicar exactamente lo validado aunque haya un .gitignore global.
  git -c core.autocrlf=false add -A -f .

  # core.hooksPath: los hooks globales del usuario no intervienen en el commit de despliegue.
  git -c user.name="${GIT_AUTHOR_NAME:-deploy}" \
      -c user.email="${GIT_AUTHOR_EMAIL:-deploy@localhost}" \
      -c commit.gpgsign=false \
      -c core.hooksPath=../no-hooks \
      commit -q -m "${DEPLOY_SUBJECT_PREFIX}$(date '+%Y-%m-%d %H:%M:%S') (fuente: $SOURCE_REVISION)"

  git branch -M "$BRANCH"

  git remote add origin "$REPO_URL"

  git -c core.hooksPath=../no-hooks push -u origin "$BRANCH" --force
)

echo
echo "=========================================="
echo "          DESPLIEGUE COMPLETADO"
echo "=========================================="
echo
echo "✓ Publicado correctamente:"
echo "$FINAL_URL"
echo
echo "GitHub Pages puede tardar unos minutos en mostrar los cambios."
echo
echo "=========================================="
