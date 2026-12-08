# Informe de Ejecución — Parte 02: Base de datos

**Tareas:** B2.01 (revisión e integración), B2.02  **Agente:** `backend-developer` (orquestador)  **Fecha:** 08/12/2026
**Estado:** Completada con validación pendiente (no se pudieron ejecutar `npm`, Prisma, Docker ni tests)

## 1. Análisis previo

- **Estructura encontrada:** Partes 0 y 1 terminadas (validación pendiente). De B2.01 estaban `schema.prisma`, la migración `20261208000000_init` y `scripts/verificar-esquema.mjs`. De B2.02 ya estaban `prisma/prisma.ts` y `prisma/seed.ts`: la sesión anterior se cortó por límite de uso **antes** de escribir los tests, integrar la conexión en `server.ts`, hacer el informe y actualizar el HANDOFF.
- **Dependencias comprobadas:** `backend/package.json` ya tiene `prisma` y `@prisma/client` `^6.16.0`, `tsx` y el bloque `"prisma": { "seed": "tsx prisma/seed.ts" }` (Parte 1). No hace falta añadir dependencias.
- **Permisos del entorno (probados una vez):** `git status` ✔. `npm`, `docker`, `curl`, `sed` y WebFetch ✘ (requieren aprobación).
- **Estrategia:** revisar `prisma.ts` y `seed.ts` contra el schema y los CHECK de la migración, completar lo que faltaba de B2.02 (arranque con verificación de conexión, script de prueba de conexión) y cubrir los criterios de prueba de B2.01 y B2.02 con tests unitarios (sin BD) y de integración (con PostgreSQL).

## 2. Archivos creados / modificados

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/prisma/prisma.ts` | Revisado (sesión anterior) | Singleton de `PrismaClient` guardado en `globalThis` fuera de producción, `nivelesDeLog(entorno)` y `verificarConexion()` (`SELECT 1`). |
| `backend/prisma/seed.ts` | Revisado y modificado | Seed idempotente de desarrollo. Cambios: `ROLES` pasa a exportarse (lo usan los tests); `// prettier-ignore` en las tablas de datos; una línea de más de 100 caracteres se parte en varias. |
| `backend/prisma/probar-conexion.ts` | Creado | Prueba de conexión desde un script de Node.js: `SELECT 1` y recuento de roles y configuración. |
| `backend/package.json` | Modificado | Nuevo script `prisma:probar` (`tsx prisma/probar-conexion.ts`). |
| `backend/src/server.ts` | Modificado | Ejecuta `verificarConexion()` antes de `listen`; si falla, registra el error y termina con código 1. |
| `backend/tests/prisma.test.ts` | Creado | 7 tests unitarios del singleton (`@prisma/client` mockeado). |
| `backend/tests/seed.test.ts` | Creado | 9 tests unitarios: coherencia de datos e idempotencia con cliente en memoria. |
| `backend/tests/prisma-modelos.test.ts` | Creado | 2 tests: el cliente generado exporta los 13 modelos y los enums. |
| `backend/tests/integracion/base-datos.test.ts` | Creado | 10 tests contra PostgreSQL: conexión, tablas, roles, CHECK, índices parciales, FK y seed. |
| `herramientas-claude/instalar.sh` | Modificado | Ahora también descarga la skill `frontend-design` de `github.com/anthropics/skills` si no está instalada. |
| `herramientas-claude/agents/frontend-designer.md` | Modificado | Nombre de la skill según cómo esté instalada y alternativa si no se puede cargar. |
| `docs/CONVENCIONES.md` | Modificado | §4: referencia a la skill `frontend-design` y a su instalación. |
| `docs/informes/PARTE_02_BASE_DATOS.md` | Creado | Este informe. |
| `docs/HANDOFF.md` | Modificado | Estado, decisiones, advertencias, cola de commits y validación. |

`schema.prisma` y la migración inicial **no se modificaron** (decisión 2 del HANDOFF).

## 3. Implementación

### B2.01 — Revisión e integración
- Se comprobó que el seed respeta las restricciones de la migración. No crea préstamos, no usa `DADO_DE_BAJA` (`recursos_baja_chk`) y crea una sola asignación vigente por laboratorio y encargado (`laboratorios_encargados_vigente_key`).
- Las pruebas del plan para B2.01 ("tablas creadas" y "FK y restricciones activas") quedan automatizadas en `tests/integracion/base-datos.test.ts`.

### B2.02 — Prisma Client y conexión
- **Cliente reutilizable:** `backend/prisma/prisma.ts` (`import { prisma } from '../prisma/prisma'` desde `src/`).
- **Consulta de prueba:** `verificarConexion()` ejecuta ``prisma.$queryRaw`SELECT 1` ``. La usan `server.ts` al arrancar, `prisma/probar-conexion.ts` y el test de integración.
- **Seed de desarrollo** (`npm run prisma:seed`). Contraseña común: `UniHelp2026!`. Crea:
  - 8 usuarios: uno por cada rol, un segundo encargado y `doble.rol@unihelp.edu`, que es Estudiante y Docente.
  - 2 laboratorios, cada uno con su encargado vigente: `LAB-COMP` y `LAB-ELEC`.
  - 4 categorías.
  - 10 recursos, uno de ellos `EN_REPARACION`.
  
  No se ejecuta con `NODE_ENV=production`.

| Usuario | Rol(es) |
|---|---|
| `estudiante@unihelp.edu` | ESTUDIANTE |
| `docente@unihelp.edu` | DOCENTE |
| `encargado.computacion@unihelp.edu` | ENCARGADO_LAB (LAB-COMP) |
| `encargado.electronica@unihelp.edu` | ENCARGADO_LAB (LAB-ELEC) |
| `admin@unihelp.edu` | ADMINISTRADOR |
| `auditor@unihelp.edu` | AUDITOR |
| `soporte@unihelp.edu` | SOPORTE_TECNICO |
| `doble.rol@unihelp.edu` | ESTUDIANTE + DOCENTE |

## 4. Decisiones y supuestos

1. **El servidor no arranca sin base de datos.** En Docker el backend ya espera a `db` *healthy* y aplica migraciones antes, así que solo falla ante un error real de configuración. Así se evita una API "Up" que responde 500 en todas las rutas.
2. **`GET /api/salud` no consulta la BD.** Sigue siendo un *liveness check*, y por eso los tests de la Parte 1 no necesitan PostgreSQL ni cambian.
3. **`prisma.ts` no importa `src/config/env.ts`**, para que el seed y los tests no tengan que definir JWT o SMTP. La Parte 3 creará `env.ts` sin afectar a este módulo.
4. **Los tests de restricciones usan los mensajes de PostgreSQL.** Los CHECK se comprueban con el nombre de la restricción, que aparece en el error de Prisma; las FK, con el código `P2003`, y los índices únicos, con `P2002`.
5. **El test de integración comparte la BD de desarrollo.** Usa los datos del seed, que es idempotente, y borra los préstamos que crea en `afterAll`.

## 5. Pruebas

| Prueba del plan | Test automatizado | Resultado |
|---|---|---|
| B2.01 — `prisma migrate deploy` crea las tablas | `integracion/base-datos.test.ts` → "crea las 13 tablas", "inserta los 6 roles" | ⚠️ no ejecutada |
| B2.01 — FK y restricciones activas | `integracion/base-datos.test.ts` → FK (P2003), rol solicitante, Conflicto 1, motivo de rechazo, préstamo activo único, recuento de CHECK e índices parciales | ⚠️ no ejecutada |
| B2.02 — `prisma generate` sin errores | `npx prisma generate` + `tests/prisma-modelos.test.ts` | ⚠️ no ejecutada |
| B2.02 — Existe un archivo de conexión reutilizable | `tests/prisma.test.ts` (singleton, logs, producción) | ⚠️ no ejecutada |
| B2.02 — `SELECT 1` exitoso | `tests/prisma.test.ts` (unitario) + `integracion/base-datos.test.ts` + `npm run prisma:probar` | ⚠️ no ejecutada |
| B2.02 — El cliente exporta los modelos correctos | `tests/prisma-modelos.test.ts` (13 modelos + enums) | ⚠️ no ejecutada |
| Seed idempotente y coherente | `tests/seed.test.ts` (9) + integración | ⚠️ no ejecutada |

**Comandos de validación** (desde la raíz del repo):

```bash
cp .env.example .env && cp .env backend/.env
docker compose up -d db
cd backend
npm install                       # también ejecuta prisma generate (postinstall de @prisma/client)
npx prisma generate
npx prisma validate
npx prisma migrate deploy
npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma \
  --shadow-database-url "$SHADOW_DATABASE_URL" --exit-code     # 0 = migración y schema coinciden (cierra W1)
node prisma/scripts/verificar-esquema.mjs
npm run prisma:probar             # "SELECT 1 correcto" · Roles: 6
npm run prisma:seed
npm run typecheck && npm run lint && npm test
npm run test:integracion
```

**Revisión estática realizada:**
- Imports relativos: `src/server.ts` → `../prisma/prisma`; `tests/*` → `../prisma/*`; `tests/integracion/*` → `../../prisma/*`.
- `tsconfig` incluye `prisma/*.ts` y `tests`. `vitest.config.ts` excluye `tests/integracion/**`.
- Los mocks resuelven la misma ruta que importa `seed.ts` (`./prisma` ≡ `../prisma/prisma`).
- Los nombres de restricción y los recuentos del test de integración (10 CHECK, 2 índices parciales) se comprobaron contra `migration.sql`.
- Los campos usados en seed y tests coinciden con `schema.prisma`.

## 6. Regresión

- `tests/salud.test.ts` (Parte 1) importa `src/app.ts`, que **no** cambió: `server.ts` sigue fuera de los tests. `GET /api/salud` no depende de la BD.
- `schema.prisma`, `migrations/` y `scripts/verificar-esquema.mjs` sin cambios.
- `docker-compose.yml`: el backend ejecuta `prisma migrate deploy && prisma generate && npm run dev`. `server.ts` ahora verifica la conexión, que en ese punto ya está garantizada.
- La cola de commits del HANDOFF se conserva y solo se añaden filas.

## 7. Errores y advertencias

- ⚠️ **No se ejecutó nada** (`npm`, Prisma, Docker, tests): la validación es solo estática.
- ⚠️ **W1 sigue abierta:** la migración escrita a mano debe validarse con `prisma migrate diff ... --exit-code`. Si hay diferencias, **no se edita la migración inicial**; se crea una migración correctiva.
- ⚠️ `tests/prisma-modelos.test.ts` y `npm run typecheck` necesitan el cliente generado (`npx prisma generate`); sin él fallan con "`@prisma/client` did not initialize yet".
- ⚠️ La salida exacta del error de Prisma ante una violación de CHECK puede variar entre versiones menores; si un test de CHECK falla solo por el texto, relajar la expresión regular manteniendo el nombre de la restricción.
- ⚠️ **Skill `frontend-design`:** no aparece entre las skills de esta sesión y no se pudo descargar (WebFetch y `curl` requieren aprobación). `instalar.sh` ya la descarga; hay que ejecutarlo antes de la Parte 7 (ver HANDOFF W9).

## 8. Commits

| Hash o "pendiente" | Mensaje |
|---|---|
| pendiente | `feat(B2.02): agregar cliente Prisma singleton, seed y prueba de conexión` |
| pendiente | `test(B2.02): agregar tests del cliente Prisma, seed e integración con BD` |
| pendiente | `chore(parte-02): descargar frontend-design en el instalador de skills` |
| pendiente | `docs(parte-02): agregar informe de la parte 2 y actualizar handoff` |

Comandos exactos en `docs/HANDOFF.md` §6 (filas 11–14).

## 9. Traspaso a la siguiente parte

Para la **Parte 3 (C3.01 auth/JWT, C3.02 RBAC, C3.03 usuarios)**:

- **Prisma:** `import { prisma } from '../../prisma/prisma'` desde `src/services/`. En los tests unitarios, `vi.mock('../prisma/prisma', () => ({ prisma: { usuario: { findUnique: vi.fn(), ... } } }))`. Ver `tests/seed.test.ts` como ejemplo de cliente falso.
- **Roles:** se leen de `usuarios_roles` → `rol.codigo`. Las asignaciones vigentes de Encargado (`laboratorios_encargados.fecha_fin IS NULL`) dan el `laboratorios[]` del JWT (CONVENCIONES §3.2).
- **Correo normalizado en minúsculas** desde el servicio (comentario del schema).
- **Usuarios de prueba:** los de la tabla de §3, con la contraseña `UniHelp2026!`. Sirven para probar login, RBAC y el doble rol.
- **Falta crear:** `src/config/env.ts` (zod; `JWT_SECRET` obligatorio), `src/errors/` (`AppError`) y el middleware de errores en `app.ts` después de `app.use('/api', apiRouter)`.
- **Bloqueo por mora:** `Usuario.estado = BLOQUEADO`. El login debe decidir qué hacer con `BLOQUEADO` e `INACTIVO` según `matriz_actores.md` (Conflicto 6).
