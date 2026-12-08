#!/usr/bin/env bash
# =============================================================================
# Instala en .claude/ del proyecto:
#   - la skill "autocommit" y los agentes de UniHelp (copia de herramientas-claude/);
#   - la skill oficial "frontend-design" de Anthropic, descargada de
#     https://github.com/anthropics/skills (solo si no está ya instalada).
# Uso (desde la raíz del repositorio):  bash herramientas-claude/instalar.sh
# =============================================================================
set -euo pipefail

origen="$(cd "$(dirname "$0")" && pwd)"
raiz="$(cd "$origen/.." && pwd)"
destino="$raiz/.claude"

URL_FRONTEND_DESIGN="https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design"

mkdir -p "$destino/skills" "$destino/agents"
cp -r "$origen/skills/autocommit" "$destino/skills/"
cp "$origen/agents/"*.md "$destino/agents/"
chmod +x "$destino/skills/autocommit/scripts/autocommit.sh" 2>/dev/null || true

echo "Instalado en $destino:"
echo "  - skills/autocommit"
for agente in "$origen/agents/"*.md; do
  echo "  - agents/$(basename "$agente")"
done

# --- Skill frontend-design (Anthropic) ---------------------------------------
# Se respeta una copia ya instalada (como plugin o en .claude/skills).
skill_fd="$destino/skills/frontend-design"
if [[ -f "$skill_fd/SKILL.md" ]]; then
  echo "  - skills/frontend-design (ya instalada, no se descarga)"
elif command -v curl >/dev/null 2>&1; then
  tmp="$(mktemp -d)"
  if curl -fsSL -o "$tmp/SKILL.md" "$URL_FRONTEND_DESIGN/SKILL.md"; then
    curl -fsSL -o "$tmp/LICENSE.txt" "$URL_FRONTEND_DESIGN/LICENSE.txt" || true
    # Comprobación mínima: debe ser una skill con frontmatter y name: frontend-design.
    if head -n 5 "$tmp/SKILL.md" | grep -q '^name: *frontend-design'; then
      mkdir -p "$skill_fd"
      cp "$tmp/"* "$skill_fd/"
      echo "  - skills/frontend-design (descargada de github.com/anthropics/skills)"
    else
      echo "AVISO: el archivo descargado no parece la skill frontend-design; no se instala." >&2
    fi
  else
    echo "AVISO: no se pudo descargar frontend-design. Instálala con:" >&2
    echo "  /plugin install frontend-design@claude-plugins-official   (dentro de Claude Code)" >&2
  fi
  rm -rf "$tmp"
else
  echo "AVISO: curl no está disponible; frontend-design no se instaló." >&2
fi

echo "Reinicia la sesión de Claude Code para que se carguen."
