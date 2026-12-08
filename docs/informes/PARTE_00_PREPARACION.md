# Informe de Ejecución — Parte 0: Preparación

**Tareas:** División del plan, convenciones, handoff, skill `autocommit` y agentes  **Agente:** Orquestador  **Fecha:** 08/12/2026
**Estado:** Completada con validación pendiente (instalación en `.claude/` y commits)

## 1. Análisis previo

- **Repositorio:** rama `master` sin commits. Contiene los 4 documentos de diseño y los archivos de B2.01 (`backend/prisma/*`, `docs/informes/INFORME_TAREA_B2.01.md`), todos sin seguimiento.
- **Dependencias del proyecto:** ninguna instalada (no existe `package.json`).
- **Herramientas del entorno:** Node.js v24.18.0. Cada comando se probó **una vez**:

| Comando | Resultado |
|---|---|
| `node --version`, `git status` | ✔ Permitido |
| `npm`, `docker`, `git --version`, `git add`, `git config`, `node <script>` | ✘ Requieren aprobación manual (sesión no interactiva) |
| Escribir en `.claude/` (herramienta Write y `mkdir`) | ✘ Ruta protegida |

- **Skill `/frontend-design`:** ya está instalada como plugin (`frontend-design:frontend-design`). No hizo falta descargarla del repositorio de Anthropic.

## 2. Archivos creados / modificados

| Archivo | Acción | Descripción |
|---|---|---|
| `docs/PLAN_POR_PARTES.md` | Creado | Plan dividido en 12 partes (0–11), protocolo de traspaso, condición de salida y plantilla de informe. |
| `docs/CONVENCIONES.md` | Creado | Decisiones técnicas obligatorias: estructura, versiones, formato de API, JWT, frontend, variables de entorno y commits. |
| `docs/HANDOFF.md` | Creado | Estado vivo: siguiente parte, estado por parte, restricciones del entorno, decisiones, advertencias y cola de commits. |
| `herramientas-claude/skills/autocommit/SKILL.md` | Creado | Skill de autocommit: cuándo y cómo commitear cada cambio funcional. |
| `herramientas-claude/skills/autocommit/scripts/autocommit.sh` | Creado | Script de commit con validaciones (tipo, ID de tarea, longitud) y bloqueo de `.env` y `node_modules`. |
| `herramientas-claude/agents/backend-developer.md` | Creado | Definición del agente de backend e infraestructura (partes 1–6 y 11). |
| `herramientas-claude/agents/frontend-designer.md` | Creado | Definición del agente de frontend; usa obligatoriamente la skill `frontend-design:frontend-design` (partes 7–10). |
| `herramientas-claude/instalar.sh` | Creado | Copia la skill y los agentes a `.claude/`. |
| `docs/informes/PARTE_00_PREPARACION.md` | Creado | Este informe. |

No se modificó ningún archivo existente.

## 3. Implementación

### 3.1 División del plan
Las 11 fases (A–K) se agrupan en 11 partes ejecutables, una por fase, que se ejecutan en orden. La B2.01 hecha antes se integra en la Parte 2.

### 3.2 Skill `autocommit`
Formato `<tipo>(<ID>): <descripción>` (Conventional Commits) con línea de coautoría. Las rutas se indican explícitamente para que cada commit contenga solo una unidad funcional. Si no hay permisos, el agente registra el comando en la cola del HANDOFF en lugar de reintentar.

> **Limitación:** una skill son instrucciones que el agente aplica; no se dispara sola. Los dos agentes tienen la regla "un commit por cambio funcional" en su definición. Si se quiere un commit garantizado por el sistema, hay que añadir un *hook* en `.claude/settings.json`, que no se pudo escribir en esta sesión.

### 3.3 Agentes
- **`frontend-designer`:** invoca `frontend-design:frontend-design` antes de diseñar, crea el sistema de diseño (`docs/diseno/SISTEMA_DISENO.md`) en la Parte 7 y lo reutiliza en las partes 8 a 10.
- **`backend-developer`:** capas estrictas, zod, transacciones y reglas de la matriz de actores.

En esta sesión los agentes de `.claude/agents/` no se pueden cargar (no están instalados). Por eso el orquestador lanza agentes genéricos con la definición correspondiente en el prompt.

## 4. Decisiones y supuestos

1. Express 5, Prisma 6 (fijado por la advertencia de B2.01), React 18, Tailwind 3 (el plan pide `tailwind.config.js`), Vitest en ambos lados y `bcryptjs` para evitar compilación nativa en Alpine.
2. Los tests unitarios mockean Prisma, así se pueden ejecutar sin base de datos.
3. La skill y los agentes quedan en `herramientas-claude/` (versionados) y se instalan con un script.

## 5. Pruebas

| Prueba | Resultado |
|---|---|
| `bash -n autocommit.sh` (sintaxis) | ⚠️ No ejecutada (requiere aprobación) |
| Commit de prueba con la skill | ⚠️ No ejecutada (`git add` requiere aprobación) |
| Revisión manual del script | ✔ `set -euo pipefail`, validación de argumentos, `git rm --cached` en lugar de `git reset` (funciona sin commits previos) |

## 6. Regresión

No se modificó ningún archivo previo. Los archivos de B2.01 quedan intactos.

## 7. Errores y advertencias

- ⚠️ Ningún commit creado → cola en `docs/HANDOFF.md` §6.
- ⚠️ Skill y agentes sin instalar → `bash herramientas-claude/instalar.sh`.

## 8. Commits

| Hash | Mensaje |
|---|---|
| pendiente | `chore(parte-00): agregar skill autocommit y agentes de desarrollo` |
| pendiente | `docs(parte-00): agregar plan por partes, convenciones y handoff` |

## 9. Traspaso a la siguiente parte

La Parte 1 (A1.01, A1.02) crea `.gitignore`, `README.md`, `.env.example`, `docker-compose.yml`, `docker/` y los `package.json` de backend y frontend, siguiendo `docs/CONVENCIONES.md`. El `frontend/package.json` debe ser mínimo: la Parte 7 lo completa.
