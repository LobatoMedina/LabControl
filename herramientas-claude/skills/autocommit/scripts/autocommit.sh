#!/usr/bin/env bash
# =============================================================================
# autocommit.sh — Commit de un cambio funcional de UniHelp (Conventional Commits)
#
# Uso:
#   bash .claude/skills/autocommit/scripts/autocommit.sh <tipo> <ID-tarea> "<descripción>" [ruta ...]
#
# Ejemplo:
#   bash .claude/skills/autocommit/scripts/autocommit.sh feat C3.01 "agregar login con JWT" backend/src
# =============================================================================
set -euo pipefail

COAUTOR="Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
TIPOS_VALIDOS="feat fix test docs build chore refactor style perf ci"

uso() {
  echo "Uso: $0 <tipo> <ID-tarea> \"<descripción>\" [ruta ...]" >&2
  echo "Tipos: $TIPOS_VALIDOS" >&2
  exit 2
}

[ "$#" -lt 3 ] && uso

tipo="$1"
tarea="$2"
descripcion="$3"
shift 3

# --- Validaciones del mensaje -------------------------------------------------
if ! printf '%s\n' $TIPOS_VALIDOS | grep -qx -- "$tipo"; then
  echo "ERROR: tipo '$tipo' no válido. Usa uno de: $TIPOS_VALIDOS" >&2
  exit 2
fi

if ! printf '%s' "$tarea" | grep -Eq '^([A-K][0-9]{1,2}\.[0-9]{2}|parte-([0-9]{2}|R))$'; then
  echo "ERROR: ID de tarea '$tarea' no válido. Ejemplos: A1.01, C3.02, parte-03" >&2
  exit 2
fi

titulo="${tipo}(${tarea}): ${descripcion}"
if [ "${#titulo}" -gt 72 ]; then
  echo "ERROR: el título tiene ${#titulo} caracteres (máximo 72): $titulo" >&2
  exit 2
fi

# --- Ir a la raíz del repositorio ----------------------------------------------
raiz="$(git rev-parse --show-toplevel)"
cd "$raiz"

# --- Preparar archivos ---------------------------------------------------------
if [ "$#" -gt 0 ]; then
  git add -- "$@"
else
  git add -A
fi

# --- Bloquear secretos y dependencias ------------------------------------------
prohibidos="$(git diff --cached --name-only \
  | grep -E '(^|/)\.env(\..+)?$|(^|/)node_modules/' \
  | grep -Ev '(^|/)\.env\.example$' || true)"

if [ -n "$prohibidos" ]; then
  echo "ERROR: se intentó commitear archivos prohibidos; se retiran del área de preparación:" >&2
  echo "$prohibidos" >&2
  while IFS= read -r archivo; do
    git rm --cached -q --ignore-unmatch -- "$archivo"
  done <<< "$prohibidos"
  exit 1
fi

# --- Nada que commitear --------------------------------------------------------
if git diff --cached --quiet; then
  echo "No hay cambios preparados para '$titulo'. No se creó commit."
  exit 0
fi

# --- Commit --------------------------------------------------------------------
git commit -q -m "$titulo" -m "$COAUTOR"
echo "Commit creado:"
git log -1 --oneline
