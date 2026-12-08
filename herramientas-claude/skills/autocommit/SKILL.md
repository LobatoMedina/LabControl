---
name: autocommit
description: Crea un commit automático en UniHelp después de cada cambio funcional (un endpoint con sus tests, una pantalla, un servicio configurado, un informe de parte). Úsala SIEMPRE que termines y verifiques una unidad de trabajo del plan por partes, sin esperar a que el usuario lo pida. También se activa con "autocommit", "commitea esto" o "guarda el avance".
---

# Autocommit — un commit por cada cambio funcional

En UniHelp cada cambio funcional termina en un commit. Así el historial refleja el avance tarea por tarea y el siguiente agente puede ver qué se hizo con `git log`.

> Ubicación instalada: `.claude/skills/autocommit/`. Copia fuente versionada: `herramientas-claude/skills/autocommit/` (se instala con `bash herramientas-claude/instalar.sh`). Si la skill aún no está instalada, usa el script desde la copia fuente: la ruta es la misma cambiando `.claude/` por `herramientas-claude/`.

## Cuándo hacer commit

Haz un commit en cuanto completes **una** de estas unidades:

- Un endpoint o grupo de endpoints de una tarea, junto con sus tests.
- Una pantalla o componente funcional del frontend.
- Configuración que ya funciona: Docker, Prisma, tooling, etc.
- El informe de una parte junto con la actualización de `docs/HANDOFF.md` (tipo `docs`).

**No** hagas commit de trabajo a medias que rompa la compilación o los tests. Si los tests no se pueden ejecutar en el entorno, se permite el commit, pero el informe debe decirlo.

## Cómo hacer commit

1. Revisa qué cambió: `git status --short`.
2. Ejecuta el script con **las rutas exactas** de esa unidad (evita `git add -A`, que mezcla cambios de distintas tareas):

```bash
bash .claude/skills/autocommit/scripts/autocommit.sh <tipo> <ID-tarea> "<descripción>" <ruta> [<ruta> ...]
```

Ejemplo:

```bash
bash .claude/skills/autocommit/scripts/autocommit.sh feat C3.01 "agregar registro e inicio de sesión con JWT" \
  backend/src/controllers/auth.controller.ts backend/src/services/auth.service.ts \
  backend/src/routes/auth.routes.ts backend/tests/auth.test.ts
```

### Tipos permitidos (Conventional Commits)

| Tipo | Uso |
|---|---|
| `feat` | Funcionalidad nueva (endpoint, pantalla, servicio) |
| `fix` | Corrección de un defecto |
| `test` | Solo tests |
| `docs` | Informes, HANDOFF, README, manuales |
| `build` | Dependencias, Docker, scripts de build |
| `chore` | Configuración y tooling sin efecto funcional |
| `refactor` | Reestructuración sin cambio de comportamiento |
| `style` | Formato |

El ID de tarea es el del plan (`A1.01`, `C3.02`, …). Para trabajo de una parte completa usa `parte-NN`.

## Qué hace el script

- Valida el tipo, el formato del ID y que el título no supere 72 caracteres.
- Añade solo las rutas indicadas (o todo, si no se indican rutas).
- **Bloquea** archivos `.env` reales (permite `.env.example`) y `node_modules/`.
- Si no hay cambios preparados, termina sin error.
- Crea el commit `<tipo>(<ID>): <descripción>` con la línea de coautoría exigida y muestra el hash.

## Si el commit no se puede hacer

Si el entorno no deja ejecutar `git add` o `git commit` (por ejemplo, una sesión sin permisos), **no lo reintentes**. Añade una fila a la tabla **"Commits pendientes"** de `docs/HANDOFF.md` con el comando exacto que habrías ejecutado y sigue trabajando. El usuario o el siguiente agente con permisos los ejecutará **en orden**.

## Verificación tras el commit

```bash
git log -1 --stat
```

Anota el hash en el informe de la parte (sección "Commits").
